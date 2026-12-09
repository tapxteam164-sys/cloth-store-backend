import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Enter a valid email");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  email,
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number")
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long")
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

export const verifyOtpSchema = z.object({
  email,
  code: z.string().trim().length(6, "Code must be 6 digits"),
});

export const resendOtpSchema = z.object({ email });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});