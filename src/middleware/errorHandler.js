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

  const status = err.statusCode || 500;

  if (status === 500) console.error(err);

  res.status(status).json({
    success: false,
    message: status === 500 && env.NODE_ENV === "production" ? "Something went wrong" : err.message,
  });
}