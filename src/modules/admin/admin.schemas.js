import { z } from "zod";

export const periodSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

export const topProductsSchema = periodSchema.extend({
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export const lowStockSchema = z.object({
  threshold: z.coerce.number().int().min(0).max(100).default(5),
});

export const usersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  blocked: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const blockSchema = z.object({ blocked: z.boolean() });

export const activityQuerySchema = z.object({
  adminId: z.string().optional(),
  entity: z.string().trim().max(50).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});