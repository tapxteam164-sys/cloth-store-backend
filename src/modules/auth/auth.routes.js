import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/auth.js";
import { loginLimiter, otpLimiter } from "../../middleware/rateLimiters.js";
import * as c from "./auth.controller.js";
import {
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} from "./auth.schemas.js";

const router = Router();

router.post("/register", otpLimiter, validate(registerSchema), c.register);
router.post("/verify-otp", otpLimiter, validate(verifyOtpSchema), c.verifyOtp);
router.post("/resend-otp", otpLimiter, validate(resendOtpSchema), c.resendOtp);
router.post("/login", loginLimiter, validate(loginSchema), c.login);
router.get("/me", requireAuth, c.me);
router.post("/forgot-password", otpLimiter, validate(forgotPasswordSchema), c.forgotPassword);
router.post("/reset-password", otpLimiter, validate(resetPasswordSchema), c.resetPassword);

export default router;