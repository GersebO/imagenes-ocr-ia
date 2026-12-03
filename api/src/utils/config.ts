import dotenv from "dotenv";
import path from "path";
import type { AiMode } from "../interfaces/ai";

if (process.env.NODE_ENV !== "test") {
  dotenv.config({ quiet: true });
}

export type ConfiguredAiMode = "auto" | "mock" | "disabled";

export interface AiConfig {
  mode: AiMode;
  apiKey: string | undefined;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  maxTextChars: number;
  maxImageEdge: number;
  maxOutputTokens: number;
}

function requireEnv(key: string, defaultValue?: string, env: NodeJS.ProcessEnv = process.env): string {
  const raw = env[key];
  const value = raw !== undefined && raw !== "" ? raw : defaultValue;
  if (value === undefined) {
    throw new Error(`Variable de entorno requerida no encontrada: ${key}`);
  }
  return value;
}

// DV-17: las variables de IA son opcionales para que el servidor arranque sin clave (RQ-14)
function optionalEnv(key: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const raw = env[key]?.trim();
  return raw ? raw : undefined;
}

function parsePositiveInt(key: string, defaultValue: string, env: NodeJS.ProcessEnv = process.env): number {
  const parsed = parseInt(requireEnv(key, defaultValue, env), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(`Variable de entorno inválida (debe ser entero positivo): ${key}`);
  }
  return parsed;
}

export function resolveAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const nodeEnv = requireEnv("NODE_ENV", "development", env);
  const configured = (optionalEnv("AI_MODE", env) ?? "auto").toLowerCase();

  if (configured !== "auto" && configured !== "mock" && configured !== "disabled") {
    throw new Error(`AI_MODE inválido: ${configured}. Valores permitidos: auto, mock, disabled`);
  }

  // DV-17: impedir respuestas simuladas en producción
  if (nodeEnv === "production" && configured === "mock") {
    throw new Error("AI_MODE=mock no está permitido en producción");
  }

  const apiKey = optionalEnv("MINIMAX_API_KEY", env);
  let mode: AiMode;
  if (configured === "disabled") {
    mode = "disabled";
  } else if (configured === "mock") {
    mode = "mock";
  } else {
    mode = apiKey ? "live" : "disabled";
  }

  const baseUrl = requireEnv("MINIMAX_BASE_URL", "https://api.minimax.io/anthropic", env).replace(/\/+$/, "");

  return {
    mode,
    apiKey,
    model: requireEnv("MINIMAX_MODEL", "MiniMax-M3.1-Flash", env),
    baseUrl,
    // Límites configurables [por confirmar] hasta P-8 / P-9 / P-12
    timeoutMs: parsePositiveInt("AI_TIMEOUT_MS", "60000", env),
    rateLimitWindowMs: parsePositiveInt("AI_RATE_LIMIT_WINDOW_MS", "60000", env),
    rateLimitMaxRequests: parsePositiveInt("AI_RATE_LIMIT_MAX_REQUESTS", "10", env),
    maxTextChars: parsePositiveInt("AI_MAX_TEXT_CHARS", "50000", env),
    maxImageEdge: parsePositiveInt("AI_MAX_IMAGE_EDGE", "2048", env),
    maxOutputTokens: parsePositiveInt("AI_MAX_OUTPUT_TOKENS", "4096", env),
  };
}

const config = {
  // Aplicación
  nodeEnv: requireEnv("NODE_ENV", "development"),
  apiName: requireEnv("API_NAME", "api"),
  apiHost: requireEnv("API_HOST", "127.0.0.1"), // DV-08: sin login, solo acceso local (también en Docker)
  apiPort: parsePositiveInt("API_PORT", "3001"),
  apiVersion: requireEnv("API_VERSION", "v1"),
  isDev: process.env.NODE_ENV !== "production",

  // OCR (mutable para pruebas de integración del motor)
  ocr: {
    timeoutMs: parsePositiveInt("OCR_TIMEOUT_MS", "60000"),
    // Tiempo máximo para cargar el motor y sus datos de idioma
    loadTimeoutMs: 60_000,
    // Datos de idioma copiados por scripts/prepare-tessdata.mjs (funciona sin internet)
    tessdataPath: path.resolve(__dirname, "../../tessdata"),
    maxFileBytes: 10 * 1024 * 1024,
    maxImagePixels: 40_000_000,
    // Sobre este tamaño la imagen se reduce antes del OCR (valor a calibrar, supuesto S-2)
    maxOcrPixels: 12_000_000,
  },

  // Mini IA (MiniMax)
  ai: resolveAiConfig(),

  // CORS (solo el origen del front; nunca wildcard)
  corsAllowedOrigins: requireEnv("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== "*"),

  // Rate Limiting
  rateLimit: {
    windowMs: parsePositiveInt("RATE_LIMIT_WINDOW_MS", "900000"),
    maxRequests: parsePositiveInt("RATE_LIMIT_MAX_REQUESTS", "100"),
  },
};

export default config;
