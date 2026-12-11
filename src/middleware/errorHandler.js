import { ZodError } from "zod";
import { env } from "../config/env.js";

export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }

  // Prisma "unique constraint" error, e.g. email or phone already used
  if (err.code === "P2002") {
    const field = err.meta?.target?.join(", ") || "value";
    return res.status(409).json({ success: false, message: `That ${field} is already in use` });
  }

    // Prisma "record not found" error, e.g. updating a product that doesn't exist
  if (err.code === "P2025") {
    return res.status(404).json({ success: false, message: "Item not found" });
  }

    if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE" ? "Each image must be 5MB or less" : err.message;
    return res.status(400).json({ success: false, message });
  }
  
  const status = err.statusCode || 500;
  if (status === 500) console.error(err);

  res.status(status).json({
    success: false,
    message: status === 500 && env.NODE_ENV === "production" ? "Something went wrong" : err.message,
  });
}
