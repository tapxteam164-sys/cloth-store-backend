import { z } from "zod";

export const createRequestSchema = z.object({
  title: z.string().trim().min(3, "Tell us what you are looking for").max(120),
  description: z.string().trim().max(1000).optional(),
});

export const fulfillSchema = z.object({
  productId: z.string().min(1, "productId is required"),
});

export const listQuerySchema = z.object({
  status: z.enum(["PENDING", "AVAILABLE", "CLOSED"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});