import rateLimit from "express-rate-limit";
import config from "../utils/config";

export const generalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    error: "Demasiadas peticiones. Intente nuevamente más tarde.",
  },
});

// DV-20 / RQ-18: límite específico de solicitudes de IA por minuto (valores configurables, [por confirmar] en P-8/P-12)
export function createAiLimiter(
  windowMs = config.ai.rateLimitWindowMs,
  max = config.ai.rateLimitMaxRequests,
) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      success: false,
      data: null,
      error: "Alcanzaste el límite de solicitudes de IA por minuto. Inténtalo en unos segundos",
    },
  });
}

export const aiLimiter = createAiLimiter();
