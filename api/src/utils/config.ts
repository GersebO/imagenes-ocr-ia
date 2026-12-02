import dotenv from "dotenv";
import path from "path";
dotenv.config({ quiet: true });

function requireEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Variable de entorno requerida no encontrada: ${key}`);
  }
  return value;
}

const config = {
  // Aplicación
  nodeEnv: requireEnv("NODE_ENV", "development"),
  apiName: requireEnv("API_NAME", "api"),
  apiHost: requireEnv("API_HOST", "127.0.0.1"), // DV-08: sin login, solo acceso local
  apiPort: parseInt(requireEnv("API_PORT", "3001"), 10),
  apiVersion: requireEnv("API_VERSION", "v1"),
  isDev: process.env.NODE_ENV !== "production",

  // OCR
  ocr: {
    timeoutMs: parseInt(requireEnv("OCR_TIMEOUT_MS", "60000"), 10),
    // Tiempo máximo para cargar el motor y sus datos de idioma
    loadTimeoutMs: 60_000,
    // Datos de idioma copiados por scripts/prepare-tessdata.mjs (funciona sin internet)
    tessdataPath: path.resolve(__dirname, "../../tessdata"),
    maxFileBytes: 10 * 1024 * 1024,
    maxImagePixels: 40_000_000,
    // Sobre este tamaño la imagen se reduce antes del OCR (valor a calibrar, supuesto S-2)
    maxOcrPixels: 12_000_000,
  },

  // CORS
  corsAllowedOrigins: requireEnv("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim()),

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(requireEnv("RATE_LIMIT_WINDOW_MS", "900000"), 10),
    maxRequests: parseInt(requireEnv("RATE_LIMIT_MAX_REQUESTS", "100"), 10),
  },
};

export default config;
