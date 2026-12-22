import type { NextFunction, Request, Response } from "express";
import {
  generateLeadsTestSchema,
  simulateWebhookTestSchema,
} from "../validators/test.validator";
import {
  runConcurrentLeadsTest,
  runWebhookSimulation,
} from "../services/test.service";

export async function generateTestLeadsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = generateLeadsTestSchema.parse(req.body);
    console.log("[TestController] generateTestLeadsController:", data);
    const result = await runConcurrentLeadsTest(data);
    console.log("[TestController] Batch finished:", {
      requested: result.requested,
      assigned: result.assignedCount,
      pending: result.pendingCount,
      failed: result.failedCount,
      durationMs: result.durationMs,
    });

    return res.status(200).json({
      success: true,
      message: `Processed ${result.requested} lead request(s) in ${result.durationMs}ms: ${result.assignedCount} assigned, ${result.pendingCount} pending, ${result.failedCount} failed.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function simulateWebhookController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = simulateWebhookTestSchema.parse(req.body);
    console.log("[TestController] simulateWebhookController:", data);
    const result = await runWebhookSimulation(data);
    console.log("[TestController] Webhook simulation result:", result);

    return res.status(200).json({
      success: true,
      message: `Webhook scenario '${data.scenario}' executed.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
