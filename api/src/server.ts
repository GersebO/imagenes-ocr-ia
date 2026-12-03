import app from "./app";
import { ocrEngine } from "./engines";
import config from "./utils/config";
import logger from "./utils/logger";

async function startServer(): Promise<void> {
  // El motor de OCR debe estar listo antes de aceptar requests
  try {
    await ocrEngine.initialize();
  } catch (err) {
    logger.fatal({ err }, "No se pudo iniciar el motor de OCR");
    process.exit(1);
  }

  const server = app.listen(config.apiPort, config.apiHost, (error?: Error) => {
    if (error) {
      logger.fatal({ err: error }, "No se pudo abrir el puerto");
      process.exit(1);
    }
    logger.info(
      {
        host: config.apiHost,
        port: config.apiPort,
        env: config.nodeEnv,
        version: config.apiVersion,
        aiMode: config.ai.mode,
      },
      `${config.apiName} iniciado correctamente`,
    );
  });

  // ─── Graceful Shutdown ───
  const shutdown = (signal: string) => {
    logger.info(`Señal ${signal} recibida. Cerrando servidor...`);

    server.close(async () => {
      try {
        await ocrEngine.terminate();
        logger.info("Motor de OCR detenido. Saliendo.");
      } catch (err) {
        logger.error({ err }, "Error al detener el motor de OCR");
      }
      process.exit(0);
    });

    setTimeout(() => {
      logger.error("Cierre forzado después de 30 segundos");
      process.exit(1);
    }, 30000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "Unhandled Rejection — cerrando proceso");
    process.exit(1);
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ error }, "Uncaught Exception — cerrando proceso");
    process.exit(1);
  });
}

startServer();
