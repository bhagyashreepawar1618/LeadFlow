import { Router } from "express";
import {
  generateTestLeadsController,
  simulateWebhookController,
} from "../controllers/test.controller";
import { verifyToken } from "../middlewares/jwt.middleware";

const router = Router();

// All testing routes require authenticated admin token
router.post("/generate-leads", verifyToken, generateTestLeadsController);
router.post("/simulate-webhook", verifyToken, simulateWebhookController);

export default router;
