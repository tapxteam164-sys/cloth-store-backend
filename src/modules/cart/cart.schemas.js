import { z } from "zod";

export const addItemSchema = z.object({
  variantId: z.string().min(1, "variantId is required"),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

export const updateItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(20),
});