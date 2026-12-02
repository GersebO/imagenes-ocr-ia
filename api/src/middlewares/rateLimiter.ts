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
