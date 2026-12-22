import { prisma } from "../config/db";
import { sendLeadNotificationEmail } from "./email.service";
import { broadcastEvent } from "./event.service";

/**
 * Attempts to deliver email notifications for an already-committed lead.
 * Never throws or deletes lead assignments if email delivery fails.
 */
export async function dispatchLeadNotifications(
  leadId: number,
  simulateFailure: boolean = false,
) {
  const logs = await prisma.notificationLog.findMany({
    where: { leadId, status: "PENDING" },
    include: {
      provider: {
        select: { id: true, name: true, email: true },
      },
      lead: {
        include: {
          service: { select: { name: true } },
        },
      },
    },
  });

  const results: Array<{
    notificationId: number;
    providerName: string;
    status: string;
    error?: string;
  }> = [];

  console.log("[NotificationService] Dispatching notifications:", {
    leadId,
    count: logs.length,
    simulateFailure,
  });

  for (const log of logs) {
    try {
      await sendLeadNotificationEmail({
        providerEmail: log.provider.email,
        providerName: log.provider.name,
        customerName: log.lead.customerName,
        mobileNumber: log.lead.mobileNumber,
        city: log.lead.city,
        serviceName: log.lead.service.name,
        description: log.lead.description,
        simulateFailure,
      });

      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: "SENT",
          attempts: { increment: 1 },
          lastError: null,
          sentAt: new Date(),
        },
      });

      console.log("[NotificationService] Notification SENT:", {
        notificationId: log.id,
        provider: log.provider.name,
      });

      results.push({
        notificationId: log.id,
        providerName: log.provider.name,
        status: "SENT",
      });
    } catch (error: any) {
      const errorMessage = error?.message || "Unknown email error";
      console.log("[NotificationService] Notification FAILED:", {
        notificationId: log.id,
        provider: log.provider.name,
        error: errorMessage,
      });

      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: "FAILED",
          attempts: { increment: 1 },
          lastError: errorMessage,
        },
      });

      results.push({
        notificationId: log.id,
        providerName: log.provider.name,
        status: "FAILED",
        error: errorMessage,
      });
    }
  }

  broadcastEvent("notification:updated", { leadId });

  return results;
}

export async function listNotifications(params: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  const safePage = Math.max(1, params.page || 1);
  const safeLimit = Math.min(50, Math.max(1, params.limit || 20));
  const skip = (safePage - 1) * safeLimit;

  const where: any = {};
  if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  const [notifications, total] = await Promise.all([
    prisma.notificationLog.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: { updatedAt: "desc" },
      include: {
        provider: { select: { id: true, code: true, name: true, email: true } },
        lead: {
          select: {
            id: true,
            customerName: true,
            mobileNumber: true,
            city: true,
            service: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.notificationLog.count({ where }),
  ]);

  return {
    notifications,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

/**
 * Retries a single failed notification email without creating duplicate LeadAssignments.
 */
export async function retryNotification(notificationId: number) {
  console.log("[NotificationService] Retrying notification:", notificationId);
  const log = await prisma.notificationLog.findUnique({
    where: { id: notificationId },
    include: {
      provider: { select: { id: true, name: true, email: true } },
      lead: {
        include: {
          service: { select: { name: true } },
        },
      },
    },
  });

  if (!log) {
    const error: any = new Error("Notification record not found");
    error.statusCode = 404;
    throw error;
  }

  if (log.status === "SENT") {
    return {
      notification: log,
      message: "Notification was already sent",
    };
  }

  try {
    await sendLeadNotificationEmail({
      providerEmail: log.provider.email,
      providerName: log.provider.name,
      customerName: log.lead.customerName,
      mobileNumber: log.lead.mobileNumber,
      city: log.lead.city,
      serviceName: log.lead.service.name,
      description: log.lead.description,
      simulateFailure: false,
    });

    const updated = await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: "SENT",
        attempts: { increment: 1 },
        lastError: null,
        sentAt: new Date(),
      },
      include: {
        provider: { select: { id: true, code: true, name: true } },
      },
    });

    broadcastEvent("notification:updated", {
      notificationId: updated.id,
      status: "SENT",
    });

    return {
      notification: updated,
      message: "Notification retried and sent successfully",
    };
  } catch (error: any) {
    const updated = await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: error?.message || "Retry failed",
      },
    });

    broadcastEvent("notification:updated", {
      notificationId: updated.id,
      status: "FAILED",
    });

    const err: any = new Error(
      `Notification retry failed: ${error?.message || "Unknown error"}`,
    );
    err.statusCode = 502;
    throw err;
  }
}
