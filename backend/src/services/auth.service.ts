import bcrypt from "bcrypt";
import { prisma } from "../config/db";
import type { LoginData, Payload } from "../schemas/auth.schema";
import { generateAccessToken } from "../middlewares/jwt.middleware";
import { hashToken } from "../utils/hash";

export async function loginAdmin(data: LoginData) {
  console.log("[AuthService] Attempting login for email:", data.email);
  const admin = await prisma.adminUser.findUnique({
    where: { email: data.email },
  });

  if (!admin) {
    console.log("[AuthService] No admin found for email:", data.email);
    const error: any = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(data.password, admin.password);
  console.log("[AuthService] Password validation result:", isPasswordValid);

  if (!isPasswordValid) {
    console.log("[AuthService] Password mismatch for email:", data.email);
    const error: any = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const payload: Payload = {
    userId: admin.id,
    email: admin.email,
    username: admin.username,
  };
  console.log("[AuthService] Generated payload for JWT:", payload);

  const token = generateAccessToken(payload);
  console.log("[AuthService] JWT token generated:", Boolean(token));
  const hashedToken = hashToken(token);

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { accessToken: hashedToken },
  });
  console.log("[AuthService] Saved hashed accessToken in DB for userId:", admin.id);

  return {
    id: admin.id,
    fullname: admin.fullname,
    username: admin.username,
    email: admin.email,
    token,
  };
}

export async function getAdminProfile(userId?: number) {
  console.log("[AuthService] Fetching admin profile for userId:", userId);
  if (!userId) {
    const error: any = new Error("User identifier is required");
    error.statusCode = 401;
    throw error;
  }

  const admin = await prisma.adminUser.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullname: true,
      username: true,
      email: true,
      createdAt: true,
    },
  });

  if (!admin) {
    const error: any = new Error("Admin user not found");
    error.statusCode = 404;
    throw error;
  }

  return admin;
}

export async function logoutAdmin(userId?: number) {
  if (!userId) return;

  await prisma.adminUser.update({
    where: { id: userId },
    data: { accessToken: null },
  });
  console.log("[AuthService] Cleared stored accessToken hash for userId:", userId);
}
