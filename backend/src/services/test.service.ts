import { prisma } from "../config/db";
import { env } from "../config/env";
import { createWebhookSignature } from "../utils/webhookSignature";
import { createLeadAndDistribute } from "./lead.service";
import {
  createSubscriptionPayment,
  processPaymentWebhook,
} from "./payment.service";

const SAMPLE_NAMES = [
  "Aarav Sharma",
  "Priya Deshmukh",
  "Rohan Kulkarni",
  "Sneha Patil",
  "Vikram Joshi",
  "Neha Verma",
  "Siddharth Nair",
  "Ananya Iyer",
  "Karan Mehta",
  "Pooja Rao",
];

const SAMPLE_CITIES = [
  "Pune",
  "Mumbai",
  "Bengaluru",
  "Hyderabad",
  "Delhi",
  "Nagpur",
  "Chennai",
  "Ahmedabad",
];

function generateUniqueMobile(seedIndex: number): string {
  const prefix = ["98", "97", "96", "95", "94"][seedIndex % 5] ?? "98";
  const tail = String((Date.now() + seedIndex * 37) % 100000000).padStart(
    8,
    "0",
  );
  return `${prefix}${tail}`;
}

export async function runConcurrentLeadsTest(params: {
  count: number;
  serviceId?: number;
  simulateEmailFailure?: boolean;
}) {
  const services = await prisma.service.findMany({
    select: { id: true, name: true },
    orderBy: { id: "asc" },
  });

  if (services.length === 0) {
    const error: any = new Error("No services found in database");
    error.statusCode = 400;
    throw error;
  }

  const tasks = Array.from({ length: params.count }, (_, idx) => {
    const chosenService = params.serviceId
      ? services.find((s) => s.id === params.serviceId)
      : services[idx % services.length];

    const serviceId = chosenService?.id ?? services[0]!.id;
    const customerName = `${SAMPLE_NAMES[idx % SAMPLE_NAMES.length]} #${idx + 1}`;
    const city = SAMPLE_CITIES[idx % SAMPLE_CITIES.length] ?? "Pune";
    const mobileNumber = generateUniqueMobile(idx);

    return createLeadAndDistribute({
      customerName,
      mobileNumber,
      city,
      serviceId,
      description: `Automated concurrency test enquiry ${idx + 1} (${params.count} batch)`,
      simulateEmailFailure: Boolean(params.simulateEmailFailure),
    });
  });

  console.log("[TestService] Firing concurrent lead batch:", {
    count: params.count,
    serviceId: params.serviceId || "ALL",
    simulateEmailFailure: Boolean(params.simulateEmailFailure),
  });
  const startedAt = Date.now();
  const settled = await Promise.allSettled(tasks);
  const durationMs = Date.now() - startedAt;

  let assignedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let failedNotificationsCount = 0;
  const details: Array<Record<string, unknown>> = [];

  for (const [idx, outcome] of settled.entries()) {
    if (outcome.status === "fulfilled") {
      const { lead, allocation, notifications } = outcome.value;
      if (allocation.status === "ASSIGNED") assignedCount++;
      else pendingCount++;

      failedNotificationsCount += notifications.filter(
        (n) => n.status === "FAILED",
      ).length;

      details.push({
        index: idx + 1,
        leadId: lead?.id,
        service: lead?.service?.name,
        status: allocation.status,
        assignedProviders: allocation.assignedProviderCodes,
        pendingReason: allocation.pendingReason,
      });
    } else {
      failedCount++;
      details.push({
        index: idx + 1,
        status: "ERROR",
        error: outcome.reason?.message || "Unknown error",
      });
    }
  }

  return {
    requested: params.count,
    durationMs,
    assignedCount,
    pendingCount,
    failedCount,
    failedNotificationsCount,
    details,
  };
}

export async function runWebhookSimulation(params: {
  scenario: "success" | "failed" | "duplicate" | "invalid_signature";
  providerId?: number;
  paymentId?: number;
  eventId?: string;
}) {
  let payment = params.paymentId
    ? await prisma.subscriptionPayment.findUnique({
        where: { id: params.paymentId },
      })
    : null;

  // For convenience, create a pending payment first if caller didn't pick an existing one
  if (!payment) {
    let providerId = params.providerId;
    if (!providerId) {
      const firstProvider = await prisma.provider.findFirst({
        orderBy: { code: "asc" },
      });
      if (!firstProvider) {
        const error: any = new Error("No providers found in database");
        error.statusCode = 404;
        throw error;
      }
      providerId = firstProvider.id;
    }

    payment = await createSubscriptionPayment(providerId, 999);
  }

  const eventId =
    params.scenario === "duplicate"
      ? params.eventId || `evt_dup_${payment.orderId}`
      : params.eventId || `evt_${params.scenario}_${Date.now()}`;

  const eventType =
    params.scenario === "failed" ? "payment.failed" : "payment.succeeded";

  const payload = {
    eventId,
    eventType,
    orderId: payment.orderId,
    paymentId: payment.id,
    amount: payment.amount,
    failureReason:
      params.scenario === "failed" ? "Simulated card decline" : undefined,
  };

  const rawBody = JSON.stringify(payload);
  const validSignature = createWebhookSignature(rawBody, env.WEBHOOK_SECRET);

  console.log("[TestService] Running webhook simulation:", {
    scenario: params.scenario,
    orderId: payment.orderId,
    eventId,
  });

  if (params.scenario === "duplicate") {
    // Fire the exact same signed webhook event twice sequentially
    const first = await processPaymentWebhook({
      rawBody,
      signature: validSignature,
      parsedBody: payload,
    });
    const second = await processPaymentWebhook({
      rawBody,
      signature: validSignature,
      parsedBody: payload,
    });

    return {
      scenario: params.scenario,
      orderId: payment.orderId,
      eventId,
      firstAttempt: first,
      secondAttempt: second,
    };
  }

  const signature =
    params.scenario === "invalid_signature"
      ? "invalid_forged_signature_12345"
      : validSignature;

  try {
    const outcome = await processPaymentWebhook({
      rawBody,
      signature,
      parsedBody: payload,
    });
    return {
      scenario: params.scenario,
      orderId: payment.orderId,
      eventId,
      outcome,
    };
  } catch (error: any) {
    // Return clean structured simulation result for invalid signature test
    if (params.scenario === "invalid_signature" && error?.statusCode === 401) {
      return {
        scenario: params.scenario,
        orderId: payment.orderId,
        eventId,
        rejected: true,
        statusCode: 401,
        message: error.message,
      };
    }
    throw error;
  }
}
