import { Router } from "express";
import {
  paymentHistoryController,
  paymentWebhookController,
  subscribeController,
} from "../controllers/payment.controller";
import { verifyToken } from "../middlewares/jwt.middleware";

const router = Router();

// Creates a PENDING payment record (protected so ordinary visitors cannot trigger subscriptions)
router.post("/subscribe", verifyToken, subscribeController);

// Gateway callback verified strictly by HMAC-SHA256 signature header
router.post("/webhook/payment-success", paymentWebhookController);

// Payment & webhook event audit log (protected)
router.get("/payments/history", verifyToken, paymentHistoryController);

export default router;
