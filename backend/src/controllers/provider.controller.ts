import type { NextFunction, Request, Response } from "express";
import {
  getAllProvidersSummary,
  getProviderLeads,
  toggleProviderStatus,
} from "../services/provider.service";
import { updateProviderStatusSchema } from "../validators/lead.validator";

export async function getProvidersController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[ProviderController] getProvidersController called");
    const result = await getAllProvidersSummary();
    console.log("[ProviderController] Returning overview:", result.overview);

    return res.status(200).json({
      success: true,
      message: "Providers fetched successfully",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProviderLeadsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const providerId = Number(req.params.id);
    if (!Number.isInteger(providerId) || providerId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid provider ID is required",
      });
    }

    const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 5;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const serviceId =
      req.query.serviceId && req.query.serviceId !== "ALL"
        ? parseInt(String(req.query.serviceId), 10)
        : undefined;

    console.log("[ProviderController] getProviderLeadsController:", {
      providerId,
      page,
      limit,
      search,
      serviceId,
    });
    const result = await getProviderLeads({
      providerId,
      page,
      limit,
      search,
      serviceId: Number.isInteger(serviceId) ? serviceId : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Provider leads fetched successfully",
      data: {
        provider: result.provider,
        leads: result.leads,
      },
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProviderStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const providerId = Number(req.params.id);
    if (!Number.isInteger(providerId) || providerId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid provider ID is required",
      });
    }

    const { isActive } = updateProviderStatusSchema.parse(req.body);
    console.log("[ProviderController] updateProviderStatusController:", {
      providerId,
      isActive,
    });
    const updated = await toggleProviderStatus(providerId, isActive);

    return res.status(200).json({
      success: true,
      message: `${updated.name} is now ${isActive ? "active" : "inactive"}`,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}
