import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(50),
});