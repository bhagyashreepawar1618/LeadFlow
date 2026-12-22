import crypto from "crypto";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { getCurrentQuotaMonth } from "../utils/hash";
import { verifyWebhookSignature } from "../utils/webhookSignature";
import { webhookPayloadSchema } from "../validators/payment.validator";
import { broadcastEvent } from "./event.service";

export async function createSubscriptionPayment(
  providerId: number,
  amount: number = 999,
) {
  const provider = await prisma.provider.findUnique({
    where: { id: providerId },
    select: { id: true, code: true, name: true },
  });

  if (!provider) {
    const error: any = new Error("Provider not found");
    error.statusCode = 404;
    throw error;
  }

  const orderId = `ORD_${provider.code}_${Date.now()}_${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  // Subscription stays PENDING until a verified payment webhook arrives
  const payment = await prisma.subscriptionPayment.create({
    data: {
      providerId,
      amount,
      orderId,
      status: "PENDING",
    },
    include: {
      provider: { select: { id: true, code: true, name: true } },
    },
  });

  broadcastEvent("payment:updated", {
    paymentId: payment.id,
    providerId: payment.providerId,
    status: payment.status,
  });

  return payment;
}

export async function processPaymentWebhook(params: {
  rawBody: string;
  signature: string | undefined;
  parsedBody: unknown;
}) {
  const isValidSignature = verifyWebhookSignature(
    params.rawBody,
    params.signature,
    env.WEBHOOK_SECRET,
  );

  // Extract eventId safely for audit logging even when signature is invalid
  const rawObj =
    params.parsedBody && typeof params.parsedBody === "object"
      ? (params.parsedBody as Record<string, unknown>)
      : {};
  const fallbackEventId = `invalid_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const incomingEventId =
    typeof rawObj.eventId === "string" && rawObj.eventId.trim()
      ? rawObj.eventId.trim()
      : fallbackEventId;
  const incomingEventType =
    typeof rawObj.eventType === "string" && rawObj.eventType.trim()
      ? rawObj.eventType.trim()
      : "unknown";

  // 1. Reject invalid signature immediately & record audit event
  if (!isValidSignature) {
    console.log("[Webhook] INVALID SIGNATURE rejected for eventId:", incomingEventId);
    await prisma.webhookEvent.create({
      data: {
        eventId: `${incomingEventId}_invalid_${Date.now()}`,
        eventType: incomingEventType,
        signatureValid: false,
        status: "REJECTED_INVALID_SIG",
        payload: rawObj as any,
      },
    });

    broadcastEvent("payment:updated", { status: "REJECTED_INVALID_SIG" });

    const error: any = new Error("Invalid webhook signature");
    error.statusCode = 401;
    throw error;
  }

  // 2. Validate signed webhook payload
  const payload = webhookPayloadSchema.parse(params.parsedBody);

  // 3. Process atomically with idempotency via unique WebhookEvent.eventId
  try {
    const result = await prisma.$transaction(async (tx) => {
      // If eventId already exists, unique constraint throws P2002
      const existingEvent = await tx.webhookEvent.findUnique({
        where: { eventId: payload.eventId },
      });

      if (existingEvent) {
        console.log("[Webhook] Duplicate event ignored:", payload.eventId);
        return {
          duplicate: true,
          status: "IGNORED_DUPLICATE",
          message: `Duplicate webhook event '${payload.eventId}' ignored. Quota was not reset again.`,
        };
      }

      const payment = await tx.subscriptionPayment.findUnique({
        where: { orderId: payload.orderId },
        include: {
          provider: { select: { id: true, code: true, name: true } },
        },
      });

      if (!payment) {
        const notFound: any = new Error(
          `Payment order '${payload.orderId}' not found`,
        );
        notFound.statusCode = 404;
        throw notFound;
      }

      // Record event first inside the transaction (enforces single processing)
      await tx.webhookEvent.create({
        data: {
          eventId: payload.eventId,
          paymentId: payment.id,
          eventType: payload.eventType,
          signatureValid: true,
          status: "PROCESSED",
          payload: payload as any,
        },
      });

      // Handle failed payment callback
      if (payload.eventType === "payment.failed") {
        console.log("[Webhook] Marking payment FAILED:", payment.orderId);
        await tx.subscriptionPayment.update({
          where: { id: payment.id },
          data: { status: "FAILED" },
        });

        return {
          duplicate: false,
          status: "FAILED",
          paymentId: payment.id,
          providerId: payment.providerId,
          providerName: payment.provider.name,
          message: `Payment failed for ${payment.provider.name}. Quota unchanged.`,
        };
      }

      // Handle successful payment callback: activate subscription & reset quota usage to 0
      if (payment.status === "SUCCEEDED") {
        return {
          duplicate: true,
          status: "IGNORED_ALREADY_SUCCEEDED",
          paymentId: payment.id,
          providerId: payment.providerId,
          providerName: payment.provider.name,
          message: `Payment '${payment.orderId}' was already completed. Quota was not reset again.`,
        };
      }

      await tx.subscriptionPayment.update({
        where: { id: payment.id },
        data: { status: "SUCCEEDED" },
      });

      const updatedProvider = await tx.provider.update({
        where: { id: payment.providerId },
        data: {
          subscriptionStatus: "ACTIVE",
          leadsReceivedThisMonth: 0,
          quotaMonth: getCurrentQuotaMonth(),
          isActive: true,
        },
        select: {
          id: true,
          code: true,
          name: true,
          monthlyQuota: true,
          leadsReceivedThisMonth: true,
          subscriptionStatus: true,
        },
      });

      console.log("[Webhook] Payment SUCCEEDED — resetting quota to 0 used:", {
        provider: updatedProvider.name,
        orderId: payment.orderId,
      });

      return {
        duplicate: false,
        status: "SUCCEEDED",
        paymentId: payment.id,
        provider: updatedProvider,
        message: `Payment verified for ${updatedProvider.name}. Subscription active and quota reset to ${updatedProvider.monthlyQuota} remaining (used = 0).`,
      };
    });

    broadcastEvent("payment:updated", {
      eventId: payload.eventId,
      status: result.status,
    });

    if (result.status === "SUCCEEDED") {
      broadcastEvent("provider:updated", {
        providerId: result.provider?.id,
      });
    }

    return result;
  } catch (error: any) {
    if (error?.code === "P2002") {
      return {
        duplicate: true,
        status: "IGNORED_DUPLICATE",
        message: `Duplicate webhook event '${payload.eventId}' ignored safely (concurrent duplicate blocked).`,
      };
    }
    throw error;
  }
}

export async function getPaymentHistory() {
  const [payments, webhookEvents] = await Promise.all([
    prisma.subscriptionPayment.findMany({
      take: 30,
      orderBy: { createdAt: "desc" },
      include: {
        provider: { select: { id: true, code: true, name: true } },
      },
    }),
    prisma.webhookEvent.findMany({
      take: 40,
      orderBy: { receivedAt: "desc" },
      include: {
        payment: {
          select: {
            id: true,
            orderId: true,
            status: true,
            provider: { select: { name: true, code: true } },
          },
        },
      },
    }),
  ]);

  return { payments, webhookEvents };
}
