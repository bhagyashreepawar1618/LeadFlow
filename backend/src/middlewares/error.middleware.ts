import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    return next(err);
  }

  // Zod validation errors
  if (err instanceof ZodError) {
    const formattedErrors = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    console.log(`[ErrorHandler] ZodError on ${req.method} ${req.originalUrl}:`, formattedErrors);

    return res.status(400).json({
      success: false,
      message: formattedErrors[0]?.message || "Validation failed",
      errors: formattedErrors,
    });
  }

  // JWT errors
  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authorization token",
    });
  }

  // Prisma unique constraint violation
  if (err?.code === "P2002") {
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(", ")
      : "Resource";
    console.log(`[ErrorHandler] Prisma P2002 on ${req.method} ${req.originalUrl}:`, target);

    return res.status(409).json({
      success: false,
      message: `${target} already exists`,
    });
  }

  // Prisma record not found
  if (err?.code === "P2025") {
    return res.status(404).json({
      success: false,
      message: "Requested record was not found",
    });
  }

  const statusCode =
    typeof err?.statusCode === "number" &&
    err.statusCode >= 400 &&
    err.statusCode <= 599
      ? err.statusCode
      : 500;

  const message =
    statusCode === 500
      ? "An unexpected internal server error occurred"
      : err.message || "An error occurred";

  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);

  return res.status(statusCode).json({
    success: false,
    message,
  });
}
