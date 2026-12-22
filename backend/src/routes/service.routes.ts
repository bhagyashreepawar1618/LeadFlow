import { Router } from "express";
import { listServicesController } from "../controllers/service.controller";

const router = Router();

router.get("/", listServicesController);

export default router;
