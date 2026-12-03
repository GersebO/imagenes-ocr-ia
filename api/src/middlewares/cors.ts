import cors from "cors";
import config from "../utils/config";
import { AppError } from "../utils/errors";
import logger from "../utils/logger";

// Solo hacia el front configurado; sin wildcard y sin credentials (sin login ni cookies, DV-02)
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (curl local, health checks); mitigado por escucha exclusiva en 127.0.0.1 (DV-08)
    if (!origin) {
      callback(null, true);
      return;
    }

    if (config.corsAllowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn({ origin }, "Solicitud bloqueada por CORS");
      callback(new AppError("No permitido por CORS", 403));
    }
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-Request-ID"],
  exposedHeaders: ["X-Request-ID"],
  credentials: false,
  maxAge: 86400,
  preflightContinue: false,
  optionsSuccessStatus: 204,
});
