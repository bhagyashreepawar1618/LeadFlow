import { z } from "zod";

export const createLeadSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters")
    .max(100, "Customer name is too long"),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, "Mobile number must be exactly 10 digits"),
  city: z
    .string()
    .trim()
    .min(2, "City must be at least 2 characters")
    .max(80, "City name is too long"),
  serviceId: z.coerce
    .number()
    .int("Please select a valid service")
    .positive("Please select a service"),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(1000, "Description is too long"),
  simulateEmailFailure: z.boolean().optional(),
});

export const updateProviderStatusSchema = z.object({
  isActive: z.boolean(),
});
