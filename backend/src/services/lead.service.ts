import { prisma } from "../config/db";
import { allocateLeadInTransaction } from "./distribution.service";
import { dispatchLeadNotifications } from "./notification.service";
import { broadcastEvent } from "./event.service";

export interface CreateLeadInput {
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceId: number;
  description: string;
  simulateEmailFailure?: boolean;
}

export async function createLeadAndDistribute(input: CreateLeadInput) {
  const service = await prisma.service.findUnique({
    where: { id: input.serviceId },
    select: { id: true, code: true, name: true },
  });

  if (!service) {
    const error: any = new Error("Selected service does not exist");
    error.statusCode = 400;
    throw error;
  }

  // Transaction ensures lead creation + distribution commit or roll back atomically
  let createdLead: any;
  let allocation: Awaited<ReturnType<typeof allocateLeadInTransaction>>;

  try {
    console.log("[LeadService] Starting transaction for lead:", {
      mobileNumber: input.mobileNumber,
      serviceId: input.serviceId,
    });
    const result = await prisma.$transaction(
      async (tx) => {
        const lead = await tx.lead.create({
          data: {
            customerName: input.customerName,
            mobileNumber: input.mobileNumber,
            city: input.city,
            serviceId: input.serviceId,
            description: input.description,
            status: "PENDING_ALLOCATION",
          },
        });

        const alloc = await allocateLeadInTransaction(
          tx,
          lead.id,
          input.serviceId,
        );

        return { lead, alloc };
      },
      { timeout: 15000 },
    );

    createdLead = result.lead;
    allocation = result.alloc;
  } catch (error: any) {
    // Unique constraint on (mobileNumber, serviceId)
    if (error?.code === "P2002") {
      console.log("[LeadService] Duplicate blocked by DB constraint:", {
        mobileNumber: input.mobileNumber,
        serviceId: input.serviceId,
      });
      const dupError: any = new Error(
        `An enquiry from ${input.mobileNumber} for ${service.name} already exists.`,
      );
      dupError.statusCode = 409;
      throw dupError;
    }
    throw error;
  }

  // Post-commit: email notifications run outside the DB transaction so failures never lose the lead
  console.log("[LeadService] Transaction committed:", {
    leadId: createdLead.id,
    status: allocation.status,
  });
  const notifications =
    allocation.status === "ASSIGNED"
      ? await dispatchLeadNotifications(
          createdLead.id,
          Boolean(input.simulateEmailFailure),
        )
      : [];

  // Re-read full saved lead with assignments
  const savedLead = await prisma.lead.findUnique({
    where: { id: createdLead.id },
    include: {
      service: { select: { id: true, code: true, name: true } },
      assignments: {
        include: {
          provider: { select: { id: true, code: true, name: true } },
        },
        orderBy: { provider: { code: "asc" } },
      },
      notifications: {
        select: {
          id: true,
          providerId: true,
          status: true,
          attempts: true,
          lastError: true,
          sentAt: true,
        },
      },
    },
  });

  // Notify live dashboards immediately
  broadcastEvent("lead:created", {
    leadId: createdLead.id,
    serviceId: service.id,
    serviceName: service.name,
    status: allocation.status,
    assignedProviderIds: allocation.assignedProviderIds,
  });
  broadcastEvent("provider:updated", {
    serviceId: service.id,
    providerIds: allocation.assignedProviderIds,
  });

  return {
    lead: savedLead,
    allocation,
    notifications,
  };
}

export async function listLeads(params: {
  page?: number;
  limit?: number;
  search?: string;
  serviceId?: number;
  status?: string;
}) {
  const safePage = Math.max(1, params.page || 1);
  const safeLimit = Math.min(50, Math.max(1, params.limit || 10));
  const skip = (safePage - 1) * safeLimit;

  const where: any = {};

  if (params.serviceId) {
    where.serviceId = params.serviceId;
  }

  if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  if (params.search && params.search.trim() !== "") {
    const query = params.search.trim();
    where.OR = [
      { customerName: { contains: query, mode: "insensitive" } },
      { mobileNumber: { contains: query } },
      { city: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
    ];
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: { createdAt: "desc" },
      include: {
        service: { select: { id: true, code: true, name: true } },
        assignments: {
          include: {
            provider: { select: { id: true, code: true, name: true } },
          },
          orderBy: { provider: { code: "asc" } },
        },
        notifications: {
          select: {
            id: true,
            providerId: true,
            status: true,
            attempts: true,
            lastError: true,
          },
        },
      },
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    leads,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listPendingLeads() {
  return prisma.lead.findMany({
    where: { status: "PENDING_ALLOCATION" },
    orderBy: { createdAt: "desc" },
    include: {
      service: { select: { id: true, code: true, name: true } },
    },
  });
}

export async function retryPendingLeadAllocation(leadId: number) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    select: { id: true, serviceId: true, status: true },
  });

  if (!lead) {
    const error: any = new Error("Lead not found");
    error.statusCode = 404;
    throw error;
  }

  if (lead.status === "ASSIGNED") {
    const error: any = new Error("Lead is already assigned to 3 providers");
    error.statusCode = 409;
    throw error;
  }

  const allocation = await prisma.$transaction(
    async (tx) => {
      return allocateLeadInTransaction(tx, lead.id, lead.serviceId);
    },
    { timeout: 15000 },
  );

  if (allocation.status === "ASSIGNED") {
    await dispatchLeadNotifications(lead.id, false);
  }

  const updatedLead = await prisma.lead.findUnique({
    where: { id: lead.id },
    include: {
      service: { select: { id: true, code: true, name: true } },
      assignments: {
        include: {
          provider: { select: { id: true, code: true, name: true } },
        },
      },
    },
  });

  broadcastEvent("lead:updated", {
    leadId: lead.id,
    status: allocation.status,
  });
  broadcastEvent("provider:updated", {
    providerIds: allocation.assignedProviderIds,
  });

  return {
    lead: updatedLead,
    allocation,
  };
}
