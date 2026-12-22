import type { NextFunction, Request, Response } from "express";
import type { AuthRequest } from "../schemas/auth.schema";
import { loginSchema } from "../validators/auth.validator";
import { getAdminProfile, loginAdmin, logoutAdmin } from "../services/auth.service";

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[AuthController] loginController called for email:", req.body?.email);
    const validatedData = loginSchema.parse(req.body);
    const admin = await loginAdmin(validatedData);
    console.log("[AuthController] loginController success for userId:", admin.id);

    return res.status(200).json({
      success: true,
      message: "Admin logged in successfully",
      data: admin,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMeController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[AuthController] getMeController called for userId:", req.user?.userId);
    const admin = await getAdminProfile(req.user?.userId);

    return res.status(200).json({
      success: true,
      data: admin,
    });
  } catch (error) {
    return next(error);
  }
}

export async function logoutController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[AuthController] logoutController called for userId:", req.user?.userId);
    await logoutAdmin(req.user?.userId);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    return next(error);
  }
}
