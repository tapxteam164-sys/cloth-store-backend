import { z } from "zod";
import { passwordRule } from "../auth/auth.schemas.js";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number");

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: phone.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Send at least one field to update");

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordRule,
});

const addressShape = z.object({
  label: z.string().trim().max(30).optional(),
  fullName: z.string().trim().min(2).max(80),
  phone,
  street: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80).default("Nigeria"),
  isDefault: z.boolean().optional(),
});

export const createAddressSchema = addressShape;

export const updateAddressSchema = addressShape
  .partial()
  .refine((d) => Object.keys(d).length > 0, "Send at least one field to update");