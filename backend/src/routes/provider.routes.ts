import { Router } from "express";
import {
  getProviderLeadsController,
  getProvidersController,
  updateProviderStatusController,
} from "../controllers/provider.controller";
import { verifyToken } from "../middlewares/jwt.middleware";

const router = Router();

router.get("/", getProvidersController);
router.get("/:id/leads", getProviderLeadsController);
router.patch("/:id/status", verifyToken, updateProviderStatusController);

export default router;
