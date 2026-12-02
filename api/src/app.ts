import express from "express";
import hpp from "hpp";
import { isReady } from "./engines/ocrEngine";
import { corsMiddleware } from "./middlewares/cors";
import { errorHandler } from "./middlewares/errorHandler";
import { notFoundHandler } from "./middlewares/notFoundHandler";
import { generalLimiter } from "./middlewares/rateLimiter";
import { requestLogger } from "./middlewares/requestLogger";
import { securityHeaders } from "./middlewares/securityHeaders";
import router from "./routers";
import config from "./utils/config";

const app = express();

app.set("trust proxy", 1);

// ─── Middlewares de Seguridad (el orden importa) ───
app.use(securityHeaders);
app.use(corsMiddleware);
app.use(generalLimiter);
app.use(hpp());

// ─── Parseo de Body (la subida de imágenes va solo en su ruta) ───
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

app.use(requestLogger);

// ─── Health Check (sin BD: verifica el motor de OCR) ───
app.get("/health", (_req, res) => {
  const ready = isReady();
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "error",
    service: config.apiName,
    version: config.apiVersion,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    ocr: ready ? "ready" : "not_ready",
  });
});

app.use(`/api/${config.apiVersion}`, router);

// ─── Manejo de errores (SIEMPRE al final) ───
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
