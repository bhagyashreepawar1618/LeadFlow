import { Router } from "express";
import {
  listNotificationsController,
  retryNotificationController,
} from "../controllers/notification.controller";
import { verifyToken } from "../middlewares/jwt.middleware";

const router = Router();

router.get("/", verifyToken, listNotificationsController);
router.post("/:id/retry", verifyToken, retryNotificationController);

export default router;
