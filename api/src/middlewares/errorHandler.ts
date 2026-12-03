import { NextFunction, Request, Response } from "express";
import config from "../utils/config";
import { AppError } from "../utils/errors";
import logger from "../utils/logger";

interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

export function errorHandler(err: BodyParserError, req: Request, res: Response, _next: NextFunction): void {
  if (err.type === "entity.too.large") {
    const isAiImprove = req.originalUrl.includes("/ai/improve");
    const message = isAiImprove
      ? "El texto supera el tamaño máximo permitido para mejorar con IA"
      : "La solicitud supera el tamaño máximo permitido";
    logger.warn({ statusCode: 413, url: req.originalUrl, method: req.method }, message);
    res.status(413).json({ success: false, data: null, error: message });
    return;
  }

  if (err.type === "entity.parse.failed") {
    logger.warn({ statusCode: 400, url: req.originalUrl, method: req.method }, "JSON inválido");
    res.status(400).json({ success: false, data: null, error: "Datos de entrada inválidos" });
    return;
  }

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
