// Registra TODAS las rutas de la API bajo el prefijo /api/v1
import { Router } from "express";
import ocrRouter from "./ocr";

const router = Router();

router.use("/ocr", ocrRouter); // /api/v1/ocr/convert

export default router;
