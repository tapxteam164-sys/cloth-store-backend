import { z } from "zod";

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Rating is 1 to 5").max(5, "Rating is 1 to 5"),
  comment: z.string().trim().max(1000).optional(),
});

export const updateReviewSchema = reviewSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, "Send at least one field to update");

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});