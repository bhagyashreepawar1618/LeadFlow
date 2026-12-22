import { Router } from "express";
import { eventStreamController } from "../controllers/event.controller";

const router = Router();

router.get("/stream", eventStreamController);

export default router;
