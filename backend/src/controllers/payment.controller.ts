import type { NextFunction, Request, Response } from "express";
import type { AuthRequest } from "../schemas/auth.schema";
import { subscribeSchema } from "../validators/payment.validator";
import {
  createSubscriptionPayment,
  getPaymentHistory,
  processPaymentWebhook,
} from "../services/payment.service";

export async function subscribeController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { providerId, amount } = subscribeSchema.parse(req.body);
    console.log("[PaymentController] subscribeController:", { providerId, amount });
    const payment = await createSubscriptionPayment(providerId, amount);
    console.log("[PaymentController] Created PENDING payment:", payment.orderId);

    return res.status(201).json({
      success: true,
      message:
        "Subscription payment record created with status PENDING. Awaiting verified webhook confirmation.",
      data: payment,
    });
  } catch (error) {
    return next(error);
  }
}

export async function paymentWebhookController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const signatureHeader = req.headers["x-webhook-signature"];
    const signature = Array.isArray(signatureHeader)
      ? signatureHeader[0]
      : signatureHeader;
    const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});

    console.log("[PaymentController] paymentWebhookController received:", {
      hasSignature: Boolean(signature),
      eventId: req.body?.eventId,
      eventType: req.body?.eventType,
      orderId: req.body?.orderId,
    });
    const result = await processPaymentWebhook({
      rawBody,
      signature,
      parsedBody: req.body,
    });

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function paymentHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    console.log("[PaymentController] paymentHistoryController called");
    const history = await getPaymentHistory();
    console.log("[PaymentController] History counts:", {
      payments: history.payments.length,
      webhookEvents: history.webhookEvents.length,
    });

    return res.status(200).json({
      success: true,
      message: "Payment and webhook history fetched successfully",
      data: history,
    });
  } catch (error) {
    return next(error);
  }
}
