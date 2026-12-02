import { NextFunction, Request, Response } from "express";
import config from "../utils/config";
import { AppError } from "../utils/errors";
import logger from "../utils/logger";

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.fatal(
        { err, stack: err.stack, url: req.originalUrl, method: req.method },
        "Error no operacional — requiere atención inmediata",
      );
    } else {
      logger.error({
        err: err.message,
        statusCode: err.statusCode,
        url: req.originalUrl,
        method: req.method,
        ...(config.isDev && { stack: err.stack }),
      });
    }

    res.status(err.statusCode).json({ success: false, data: null, error: err.message });
    return;
  }

  logger.fatal(
    { err, stack: err.stack, url: req.originalUrl, method: req.method },
    "Error inesperado no controlado",
  );

  // NUNCA exponer stack trace, mensaje interno ni detalles al cliente
  res.status(500).json({ success: false, data: null, error: "Error interno del servidor" });
}
