import { prisma } from "../config/db";
import { getCurrentQuotaMonth } from "../utils/hash";
import { broadcastEvent } from "./event.service";

export async function ensureCurrentQuotaMonth() {
  const currentMonth = getCurrentQuotaMonth();
  await prisma.provider.updateMany({
    where: { quotaMonth: { not: currentMonth } },
    data: {
      quotaMonth: currentMonth,
      leadsReceivedThisMonth: 0,
    },
  });
}

export async function getAllProvidersSummary() {
  await ensureCurrentQuotaMonth();

  const providers = await prisma.provider.findMany({
    orderBy: { code: "asc" },
    include: {
      providerServices: {
        include: {
          service: {
            select: { id: true, code: true, name: true },
          },
        },
        orderBy: { serviceId: "asc" },
      },
      _count: {
        select: { assignments: true },
      },
    },
  });

  const [totalLeads, assignedLeads, pendingLeads, failedNotifications] =
    await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { status: "ASSIGNED" } }),
      prisma.lead.count({ where: { status: "PENDING_ALLOCATION" } }),
      prisma.notificationLog.count({ where: { status: "FAILED" } }),
    ]);

  const formattedProviders = providers.map((provider) => ({
    id: provider.id,
    code: provider.code,
    name: provider.name,
    email: provider.email,
    monthlyQuota: provider.monthlyQuota,
    leadsReceivedThisMonth: provider.leadsReceivedThisMonth,
    remainingQuota: Math.max(
      0,
      provider.monthlyQuota - provider.leadsReceivedThisMonth,
    ),
    totalLeadsReceived: provider._count.assignments,
    quotaMonth: provider.quotaMonth,
    isActive: provider.isActive,
    subscriptionStatus: provider.subscriptionStatus,
    services: provider.providerServices.map((ps) => ({
      id: ps.service.id,
      code: ps.service.code,
      name: ps.service.name,
      isMandatory: ps.isMandatory,
    })),
  }));

  const activeProviders = formattedProviders.filter((p) => p.isActive).length;
  const totalRemainingQuota = formattedProviders.reduce(
    (sum, p) => sum + p.remainingQuota,
    0,
  );

  return {
    providers: formattedProviders,
    overview: {
      totalLeads,
      assignedLeads,
      pendingLeads,
      failedNotifications,
      activeProviders,
      totalProviders: formattedProviders.length,
      totalRemainingQuota,
    },
  };
}

export async function getProviderLeads(params: {
  providerId: number;
  page?: number;
  limit?: number;
  search?: string;
  serviceId?: number;
}) {
  const safePage = Math.max(1, params.page || 1);
  const safeLimit = Math.min(50, Math.max(1, params.limit || 5));
  const skip = (safePage - 1) * safeLimit;

  const provider = await prisma.provider.findUnique({
    where: { id: params.providerId },
    select: { id: true, name: true, code: true },
  });

  if (!provider) {
    const error: any = new Error("Provider not found");
    error.statusCode = 404;
    throw error;
  }

  const leadWhere: any = {};

  if (params.serviceId) {
    leadWhere.serviceId = params.serviceId;
  }

  if (params.search && params.search.trim() !== "") {
    const query = params.search.trim();
    leadWhere.OR = [
      { customerName: { contains: query, mode: "insensitive" } },
      { mobileNumber: { contains: query } },
      { city: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
    ];
  }

  const where = {
    providerId: params.providerId,
    lead: leadWhere,
  };

  const [assignments, total] = await Promise.all([
    prisma.leadAssignment.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: { assignedAt: "desc" },
      include: {
        lead: {
          include: {
            service: { select: { id: true, code: true, name: true } },
            notifications: {
              where: { providerId: params.providerId },
              select: {
                id: true,
                status: true,
                attempts: true,
                lastError: true,
                sentAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.leadAssignment.count({ where }),
  ]);

  const leads = assignments.map((item) => ({
    assignmentId: item.id,
    assignedAt: item.assignedAt,
    id: item.lead.id,
    customerName: item.lead.customerName,
    mobileNumber: item.lead.mobileNumber,
    city: item.lead.city,
    description: item.lead.description,
    status: item.lead.status,
    service: item.lead.service,
    notification: item.lead.notifications[0] || null,
  }));

  return {
    provider,
    leads,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function toggleProviderStatus(
  providerId: number,
  isActive: boolean,
) {
  const existing = await prisma.provider.findUnique({
    where: { id: providerId },
    select: { id: true },
  });

  if (!existing) {
    const error: any = new Error("Provider not found");
    error.statusCode = 404;
    throw error;
  }

  const updated = await prisma.provider.update({
    where: { id: providerId },
    data: { isActive },
    select: {
      id: true,
      code: true,
      name: true,
      isActive: true,
      monthlyQuota: true,
      leadsReceivedThisMonth: true,
      subscriptionStatus: true,
    },
  });

  console.log("[ProviderService] Updated provider status:", {
    providerId: updated.id,
    name: updated.name,
    isActive: updated.isActive,
  });
  broadcastEvent("provider:updated", { providerId: updated.id, isActive });

  return updated;
}
