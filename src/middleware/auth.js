import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw new AppError("Please log in first", 401);

  let payload;
  try {
    payload = jwt.verify(header.split(" ")[1], env.JWT_SECRET);
  } catch {
    throw new AppError("Session expired or invalid. Please log in again", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, isVerified: true, isBlocked: true },
  });
  if (!user || !user.isVerified) throw new AppError("Account not found or not verified", 401);
  if (user.isBlocked) throw new AppError("Your account has been suspended", 403);
  req.user = user;
  next();
});

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "ADMIN") throw new AppError("Admins only", 403);
  next();
};