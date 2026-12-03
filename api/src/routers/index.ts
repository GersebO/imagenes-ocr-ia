// Registra TODAS las rutas de la API bajo el prefijo /api/v1
import { Router } from "express";
import aiRouter from "./ai";
import ocrRouter from "./ocr";

const router = Router();

router.use("/ocr", ocrRouter); // /api/v1/ocr/convert
router.use("/ai", aiRouter); // /api/v1/ai/{status,improve,describe}

export default router;
