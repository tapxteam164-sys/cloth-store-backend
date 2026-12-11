import { z } from "zod";

export const checkoutSchema = z.object({
  addressId: z.string().min(1, "Choose a delivery address"),
});

export const updateStatusSchema = z.object({
  status: z.enum(["PROCESSING", "READY", "COMPLETED"]),
});

export const listQuerySchema = z.object({
  status: z.enum(["PENDING", "PAID", "PROCESSING", "READY", "COMPLETED", "CANCELLED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});