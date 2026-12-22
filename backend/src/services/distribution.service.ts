import type { Prisma } from "../generated/prisma/client";
import { getCurrentQuotaMonth } from "../utils/hash";

const REQUIRED_PROVIDERS_PER_LEAD = 3;

export interface AllocationResult {
  status: "ASSIGNED" | "PENDING_ALLOCATION";
  pendingReason: string | null;
  assignedProviderIds: number[];
  assignedProviderCodes: string[];
}

/**
 * Selects and assigns exactly 3 providers inside the caller's DB transaction.
 * Uses PostgreSQL row-level locks (FOR UPDATE) so concurrent leads across
 * the same or different services cannot exceed quotas, violate rules, or
 * break fair rotation.
 */
export async function allocateLeadInTransaction(
  tx: Prisma.TransactionClient,
  leadId: number,
  serviceId: number,
): Promise<AllocationResult> {
  const currentMonth = getCurrentQuotaMonth();
  console.log("[Distribution] Start allocation:", {
    leadId,
    serviceId,
    currentMonth,
  });

  // 1. Lock the RotationState row for this service (serializes rotation per service)
  await tx.rotationState.upsert({
    where: { serviceId },
    update: {},
    create: { serviceId, lastProviderId: null },
  });

  const lockedRotationRows = await tx.$queryRaw<
    Array<{ serviceId: number; lastProviderId: number | null }>
  >`
    SELECT "serviceId", "lastProviderId"
    FROM "RotationState"
    WHERE "serviceId" = ${serviceId}
    FOR UPDATE
  `;

  const rotationState = lockedRotationRows[0];
  if (!rotationState) {
    throw new Error(`RotationState missing for serviceId ${serviceId}`);
  }
  console.log("[Distribution] Locked RotationState:", rotationState);

  // 2. Load service rules (mandatory vs rotation pool) ordered consistently by provider code
  const serviceRules = await tx.providerService.findMany({
    where: { serviceId },
    include: {
      provider: {
        select: { id: true, code: true, name: true },
      },
    },
    orderBy: {
      provider: { code: "asc" },
    },
  });

  if (serviceRules.length === 0) {
    return markLeadPending(
      tx,
      leadId,
      "No providers are configured for this service.",
    );
  }

  // 3. Lock all candidate provider rows in ascending ID order (prevents deadlocks
  //    when two different services share overlapping providers like P1 and P4)
  const candidateIds = serviceRules
    .map((rule) => rule.providerId)
    .sort((a, b) => a - b);

  const lockedProviders = await tx.$queryRaw<
    Array<{
      id: number;
      code: string;
      name: string;
      monthlyQuota: number;
      leadsReceivedThisMonth: number;
      quotaMonth: string;
      isActive: boolean;
    }>
  >`
    SELECT "id", "code", "name", "monthlyQuota", "leadsReceivedThisMonth", "quotaMonth", "isActive"
    FROM "Provider"
    WHERE "id" = ANY(${candidateIds})
    ORDER BY "id" ASC
    FOR UPDATE
  `;

  // Normalize quota counter if calendar month has rolled over
  const providerMap = new Map<number, (typeof lockedProviders)[number]>();
  for (const provider of lockedProviders) {
    if (provider.quotaMonth !== currentMonth) {
      await tx.provider.update({
        where: { id: provider.id },
        data: { quotaMonth: currentMonth, leadsReceivedThisMonth: 0 },
      });
      provider.quotaMonth = currentMonth;
      provider.leadsReceivedThisMonth = 0;
    }
    providerMap.set(provider.id, provider);
  }

  // 4. Validate all mandatory providers first (never silently violate mandatory rules)
  const mandatoryRules = serviceRules.filter((r) => r.isMandatory);
  const rotationRules = serviceRules.filter((r) => !r.isMandatory);

  const missingReasons: string[] = [];
  const selectedIds: number[] = [];

  for (const rule of mandatoryRules) {
    const provider = providerMap.get(rule.providerId);
    if (!provider) {
      missingReasons.push(`Mandatory provider ${rule.provider.name} not found`);
      continue;
    }
    if (!provider.isActive) {
      missingReasons.push(`Mandatory provider ${provider.name} is inactive`);
      continue;
    }
    if (provider.leadsReceivedThisMonth >= provider.monthlyQuota) {
      missingReasons.push(
        `Mandatory provider ${provider.name} has exhausted monthly quota (${provider.monthlyQuota}/${provider.monthlyQuota})`,
      );
      continue;
    }
    selectedIds.push(provider.id);
  }

  if (missingReasons.length > 0) {
    console.log("[Distribution] Mandatory provider check failed:", missingReasons);
    return markLeadPending(tx, leadId, missingReasons.join("; "));
  }
  console.log("[Distribution] Mandatory providers selected (ids):", selectedIds);

  // 5. Pick remaining providers from the rotation pool in fair round-robin order
  const remainingNeeded = REQUIRED_PROVIDERS_PER_LEAD - selectedIds.length;
  const selectedRotationIds: number[] = [];

  if (remainingNeeded > 0) {
    const lastIndex = rotationState.lastProviderId
      ? rotationRules.findIndex((r) => r.providerId === rotationState.lastProviderId)
      : -1;

    const poolSize = rotationRules.length;

    for (let offset = 1; offset <= poolSize; offset++) {
      if (selectedRotationIds.length >= remainingNeeded) break;

      const rule = rotationRules[(lastIndex + offset) % poolSize];
      if (!rule) continue;

      const provider = providerMap.get(rule.providerId);
      if (!provider) continue;
      if (!provider.isActive) continue;
      if (provider.leadsReceivedThisMonth >= provider.monthlyQuota) continue;
      if (selectedIds.includes(provider.id)) continue;

      selectedIds.push(provider.id);
      selectedRotationIds.push(provider.id);
    }
  }

  if (selectedIds.length !== REQUIRED_PROVIDERS_PER_LEAD) {
    console.log("[Distribution] Not enough eligible providers:", {
      leadId,
      selectedCount: selectedIds.length,
    });
    return markLeadPending(
      tx,
      leadId,
      `Only ${selectedIds.length} of ${REQUIRED_PROVIDERS_PER_LEAD} eligible providers are available (remaining providers are inactive or have exhausted their monthly quota).`,
    );
  }

  // 6. Atomically increment quotas, create LeadAssignment & NotificationLog rows
  for (const providerId of selectedIds) {
    const updated = await tx.provider.updateMany({
      where: {
        id: providerId,
        isActive: true,
        leadsReceivedThisMonth: { lt: 10 },
      },
      data: {
        leadsReceivedThisMonth: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new Error(
        `Concurrent quota violation detected for providerId ${providerId}`,
      );
    }
  }

  await tx.leadAssignment.createMany({
    data: selectedIds.map((providerId) => ({ leadId, providerId })),
  });

  await tx.notificationLog.createMany({
    data: selectedIds.map((providerId) => ({
      leadId,
      providerId,
      channel: "EMAIL",
      status: "PENDING",
    })),
  });

  // 7. Persist new rotation cursor so order survives server restarts
  if (selectedRotationIds.length > 0) {
    const newLastProviderId =
      selectedRotationIds[selectedRotationIds.length - 1] ?? null;
    await tx.rotationState.update({
      where: { serviceId },
      data: { lastProviderId: newLastProviderId },
    });
  }

  // 8. Mark lead as fully assigned
  await tx.lead.update({
    where: { id: leadId },
    data: {
      status: "ASSIGNED",
      pendingReason: null,
    },
  });

  const assignedProviderCodes = selectedIds
    .map((id) => providerMap.get(id)?.code || "")
    .filter(Boolean);

  console.log("[Distribution] Assigned successfully:", {
    leadId,
    serviceId,
    assignedProviderCodes,
  });

  return {
    status: "ASSIGNED",
    pendingReason: null,
    assignedProviderIds: selectedIds,
    assignedProviderCodes,
  };
}

async function markLeadPending(
  tx: Prisma.TransactionClient,
  leadId: number,
  reason: string,
): Promise<AllocationResult> {
  console.log("[Distribution] Marking lead PENDING_ALLOCATION:", {
    leadId,
    reason,
  });
  await tx.lead.update({
    where: { id: leadId },
    data: {
      status: "PENDING_ALLOCATION",
      pendingReason: reason,
    },
  });

  return {
    status: "PENDING_ALLOCATION",
    pendingReason: reason,
    assignedProviderIds: [],
    assignedProviderCodes: [],
  };
}
