// Subida de la imagen, en memoria y solo en la ruta de OCR (DV-03).
// Reemplaza a validateRequest: la ruta no lee body, params ni query (DV-10).
import { NextFunction, Request, Response } from "express";
import multer from "multer";
import config from "../utils/config";
import { AppError, ValidationError } from "../utils/errors";

const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.ocr.maxFileBytes, files: 1, fields: 0 },
}).single("image");

function toAppError(err: unknown): AppError {
  if (!(err instanceof multer.MulterError)) return new ValidationError("No se pudo leer la imagen");
  if (err.code === "LIMIT_FILE_SIZE") return new AppError("La imagen supera el máximo de 10 MB", 413);
  return new ValidationError("Solo se procesa una imagen por vez");
}

export function uploadImage(req: Request, res: Response, next: NextFunction): void {
  receiveImage(req, res, (err: unknown) => next(err ? toAppError(err) : undefined));
}
