import { z } from "zod";

export const generateLeadsTestSchema = z.object({
  count: z.coerce.number().int().min(1).max(20),
  serviceId: z.coerce.number().int().positive().optional(),
  simulateEmailFailure: z.boolean().optional(),
});

export const simulateWebhookTestSchema = z.object({
  paymentId: z.coerce.number().int().positive().optional(),
  providerId: z.coerce.number().int().positive().optional(),
  scenario: z.enum(["success", "failed", "duplicate", "invalid_signature"]),
  eventId: z.string().trim().optional(),
});
