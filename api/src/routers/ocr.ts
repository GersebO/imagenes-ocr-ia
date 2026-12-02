import { Router } from "express";
import * as OcrController from "../controllers/ocr";
import { uploadImage } from "../middlewares/upload";

const router = Router();

// Sin autenticación (DV-02). Verbo fuera de la tabla CRUD (DV-07)
router.post("/convert", uploadImage, OcrController.convert);

export default router;
