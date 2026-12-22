import type { NextFunction, Request, Response } from "express";
import { createLeadSchema } from "../validators/lead.validator";
import {
  createLeadAndDistribute,
  listLeads,
  listPendingLeads,
  retryPendingLeadAllocation,
} from "../services/lead.service";

export async function createLeadController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const validatedData = createLeadSchema.parse(req.body);
    console.log("[LeadController] createLeadController:", validatedData);
    const result = await createLeadAndDistribute(validatedData);
    console.log("[LeadController] Lead processed:", {
      leadId: result.lead?.id,
      status: result.allocation.status,
      assigned: result.allocation.assignedProviderCodes,
    });

    const message =
      result.allocation.status === "ASSIGNED"
        ? "Enquiry submitted and distributed to 3 providers."
        : `Enquiry saved as pending allocation: ${result.allocation.pendingReason}`;

    return res.status(201).json({
      success: true,
      message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listLeadsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 10;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const serviceId =
      req.query.serviceId && req.query.serviceId !== "ALL"
        ? parseInt(String(req.query.serviceId), 10)
        : undefined;

    console.log("[LeadController] listLeadsController:", {
      page,
      limit,
      search,
      status,
      serviceId,
    });
    const result = await listLeads({
      page,
      limit,
      search,
      status,
      serviceId: Number.isInteger(serviceId) ? serviceId : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Leads fetched successfully",
      data: result.leads,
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

export async function listPendingLeadsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[LeadController] listPendingLeadsController called");
    const leads = await listPendingLeads();
    console.log("[LeadController] Pending leads count:", leads.length);

    return res.status(200).json({
      success: true,
      message: "Pending leads fetched successfully",
      data: leads,
    });
  } catch (error) {
    return next(error);
  }
}

export async function retryAllocationController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const leadId = Number(req.params.id);
    if (!Number.isInteger(leadId) || leadId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid lead ID is required",
      });
    }

    console.log("[LeadController] retryAllocationController for leadId:", leadId);
    const result = await retryPendingLeadAllocation(leadId);
    console.log("[LeadController] Retry allocation result:", result.allocation);

    return res.status(200).json({
      success: true,
      message:
        result.allocation.status === "ASSIGNED"
          ? "Lead allocated successfully to 3 providers."
          : `Lead remains pending: ${result.allocation.pendingReason}`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
