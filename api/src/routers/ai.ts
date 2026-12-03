import { Router } from "express";
import * as AiController from "../controllers/ai";
import { aiLimiter } from "../middlewares/rateLimiter";
import { uploadImage } from "../middlewares/upload";
import { validateRequest } from "../middlewares/validateRequest";
import { improveTextSchema } from "../schemas/ai";

const router = Router();

// Sin autenticación (DV-02). Rutas RPC-style de IA (DV-19)
router.get("/status", AiController.status);
router.post("/improve", aiLimiter, validateRequest(improveTextSchema), AiController.improve);
router.post("/describe", aiLimiter, uploadImage, AiController.describe);

export default router;
