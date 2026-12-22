import type { NextFunction, Request, Response } from "express";
import { listServices } from "../services/service.service";

export async function listServicesController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[ServiceController] listServicesController called");
    const services = await listServices();
    console.log("[ServiceController] Returning services count:", services.length);

    return res.status(200).json({
      success: true,
      message: "Services fetched successfully",
      data: services,
    });
  } catch (error) {
    return next(error);
  }
}
