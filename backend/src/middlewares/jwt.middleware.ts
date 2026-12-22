import jwt from "jsonwebtoken";
import type { NextFunction, Response } from "express";
import type { AuthRequest, Payload } from "../schemas/auth.schema";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { hashToken } from "../utils/hash";

export function generateAccessToken(payload: Payload): string {
  if (!env.ACCESS_TOKEN_SECRET) {
    throw new Error("ACCESS_TOKEN_SECRET is not defined");
  }

  return jwt.sign(payload, env.ACCESS_TOKEN_SECRET, {
    expiresIn: "2h",
  });
}

export async function verifyToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      console.log("[JWT] Authorization header missing");
      return res.status(401).json({
        success: false,
        message: "Authorization header missing",
      });
    }

    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      console.log("[JWT] Invalid authorization format:", { scheme });
      return res.status(401).json({
        success: false,
        message: "Invalid authorization format",
      });
    }

    const decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET) as Payload;
    console.log("[JWT] Token decoded for user:", {
      userId: decoded.userId,
      email: decoded.email,
    });
    const hashedToken = hashToken(token);

    const admin = await prisma.adminUser.findUnique({
      where: { id: decoded.userId },
      select: { accessToken: true },
    });

    if (!admin?.accessToken || admin.accessToken !== hashedToken) {
      console.log("[JWT] Stored DB token mismatch for userId:", decoded.userId);
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid token",
      });
    }

    console.log("[JWT] Verified successfully for userId:", decoded.userId);
    req.user = decoded;
    return next();
  } catch (err) {
    console.log("[JWT] Verification failed:", (err as Error)?.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}
