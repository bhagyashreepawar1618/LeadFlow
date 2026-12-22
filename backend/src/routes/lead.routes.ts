import { Router } from "express";
import {
  createLeadController,
  listLeadsController,
  listPendingLeadsController,
  retryAllocationController,
} from "../controllers/lead.controller";
import { verifyToken } from "../middlewares/jwt.middleware";
import { leadRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.post("/", leadRateLimiter, createLeadController);
router.get("/", listLeadsController);
router.get("/pending", listPendingLeadsController);
router.post("/:id/retry-allocation", verifyToken, retryAllocationController);

export default router;
