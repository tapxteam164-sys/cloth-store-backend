import { z } from "zod";

export const initializeSchema = z.object({
  orderId: z.string().min(1, "orderId is required"),
});