import pino from "pino";
import config from "./config";

// DV-20: secretos de terceros y contenido enviado/recibido jamás aparecen en logs (RQ-11, RQ-15)
export const REDACT_PATHS = [
  "req.headers.authorization",
  "*.authorization",
  "*.apiKey",
  "*.x-api-key",
  "*.headers.authorization",
  '*.headers["x-api-key"]',
  "*.password",
  "*.token",
  "*.text",
  "*.description",
  "*.image",
  "*.data",
];

const logger = pino({
  level: config.isDev ? "debug" : "info",
  transport: config.isDev
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:yyyy-mm-dd HH:MM:ss",
          ignore: "pid,hostname",
        },
      }
    : undefined,
  base: {
    service: config.apiName,
    env: config.nodeEnv,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
});

export default logger;
