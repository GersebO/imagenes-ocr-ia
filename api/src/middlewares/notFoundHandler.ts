import { Request, Response } from "express";
import logger from "../utils/logger";

export function notFoundHandler(req: Request, res: Response): void {
  logger.warn({ url: req.originalUrl, method: req.method }, "Ruta no encontrada");

  res.status(404).json({
    success: false,
    data: null,
    error: `Ruta ${req.method} ${req.originalUrl} no encontrada`,
  });
}
