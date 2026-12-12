import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { sendOtpEmail } from "../../services/notification.service.js";

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const safeUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  isVerified: u.isVerified,
});

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

// Creates a fresh OTP (removing any old unused one) and emails it
export async function issueOtp(user, purpose) {
  await prisma.otpCode.deleteMany({ where: { userId: user.id, purpose, usedAt: null } });

  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = await bcrypt.hash(code, 10);

  await prisma.otpCode.create({
    data: {
      userId: user.id,
      codeHash,
      channel: "EMAIL",
      purpose,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
    },
  });

  await sendOtpEmail(user, code, purpose);
}

// Finds the latest unused code, checks expiry and attempts, compares it
async function checkOtp(user, purpose, code) {
  const otp = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose, usedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.expiresAt < new Date()) throw new AppError("Invalid or expired code", 400);
  if (otp.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError("Too many wrong attempts. Request a new code.", 429);
  }

  const match = await bcrypt.compare(code, otp.codeHash);
  if (!match) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Invalid or expired code", 400);
  }
  return otp;
}

export async function register({ name, email, phone, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  let user;
  if (existing) {
    if (existing.isVerified) throw new AppError("An account with this email already exists", 409);
    // Registered before but never verified: update details and resend the code
    user = await prisma.user.update({
      where: { email },
      data: { name, phone, passwordHash },
    });
  } else {
    user = await prisma.user.create({ data: { name, email, phone, passwordHash } });
  }

  await issueOtp(user, "VERIFY_ACCOUNT");
  return { message: "Account created. Enter the 6-digit code sent to your email." };
}

export async function verifyOtp({ email, code }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new AppError("Invalid or expired code", 400);

  const otp = await checkOtp(user, "VERIFY_ACCOUNT", code);

  const [verifiedUser] = await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { isVerified: true } }),
    prisma.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
  ]);

  return { token: signToken(verifiedUser), user: safeUser(verifiedUser) };
}

export async function resendOtp({ email }) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Same response whether or not the email exists, so nobody can probe for accounts
  if (user && !user.isVerified) await issueOtp(user, "VERIFY_ACCOUNT");
  return { message: "If that account needs verification, a new code has been sent." };
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw new AppError("Invalid email or password", 401);
  if (user.isBlocked) throw new AppError("Your account has been suspended. Please contact support.", 403);
  if (!user.isVerified) {
    await issueOtp(user, "VERIFY_ACCOUNT");
    throw new AppError("Please verify your email first. We've sent you a new code.", 403);
  }

  return { token: signToken(user), user: safeUser(user) };
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return { user: safeUser(user) };
}

export async function forgotPassword({ email }) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Same answer whether or not the account exists
  if (user && user.isVerified) await issueOtp(user, "RESET_PASSWORD");
  return { message: "If an account exists for that email, a reset code has been sent." };
}

export async function resetPassword({ email, code, newPassword }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new AppError("Invalid or expired code", 400);

  const otp = await checkOtp(user, "RESET_PASSWORD", code);
  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
  ]);

  return { message: "Password changed. You can now log in." };
}