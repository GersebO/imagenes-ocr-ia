import express from "express";
import hpp from "hpp";
import { getAiClient } from "./engines";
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

// ─── Parseo de Body (100kb solo en /ai/improve por DV-18; 10kb global en el resto) ───
const defaultJsonParser = express.json({ limit: "10kb" });
const aiImproveJsonParser = express.json({ limit: "100kb" });
const aiImprovePath = `/api/${config.apiVersion}/ai/improve`;

app.use((req, res, next) => {
  if (req.path.replace(/\/+$/, "") === aiImprovePath) {
    aiImproveJsonParser(req, res, next);
    return;
  }
  defaultJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

app.use(requestLogger);

// ─── Health Check (sin BD: verifica OCR e informa estado de IA sin fallar si IA está apagada, RQ-14) ───
app.get("/health", (_req, res) => {
  const ready = isReady();
  const aiMode = getAiClient().mode;
  const ai = aiMode === "live" ? "enabled" : aiMode;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "error",
    service: config.apiName,
    version: config.apiVersion,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    ocr: ready ? "ready" : "not_ready",
    ai,
  });
});

app.use(`/api/${config.apiVersion}`, router);

// ─── Manejo de errores (SIEMPRE al final) ───
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
