import { z } from "zod";

export const subscribeSchema = z.object({
  providerId: z.coerce.number().int().positive("Valid providerId is required"),
  amount: z.coerce
    .number()
    .int()
    .positive("Amount must be greater than 0")
    .default(999),
});

export const webhookPayloadSchema = z.object({
  eventId: z.string().trim().min(3, "eventId is required"),
  eventType: z.enum(["payment.succeeded", "payment.failed"]),
  orderId: z.string().trim().min(3, "orderId is required"),
  paymentId: z.coerce.number().int().positive().optional(),
  amount: z.coerce.number().int().positive().optional(),
  failureReason: z.string().trim().optional(),
});
