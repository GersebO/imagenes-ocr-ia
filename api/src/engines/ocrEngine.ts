// Motor de OCR (DV-04): un único worker reutilizado; las conversiones se procesan de a una.
import { createWorker, OEM, Worker } from "tesseract.js";
import config from "../utils/config";
import logger from "../utils/logger";

const LANGUAGES = ["spa", "eng"];

export class OcrTimeoutError extends Error {
  constructor() {
    super("OCR timed out");
    Object.setPrototypeOf(this, OcrTimeoutError.prototype);
  }
}

let workerPromise: Promise<Worker> | null = null;
let ready = false;
let queue: Promise<unknown> = Promise.resolve();

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker(LANGUAGES, OEM.LSTM_ONLY, {
      langPath: config.ocr.tessdataPath,
      gzip: true,
      cacheMethod: "none",
      // Obligatorio: sin él, una imagen ilegible tumba el proceso de Node.
      // No se registra el detalle para no arriesgar contenido de la imagen en los logs.
      errorHandler: () => logger.warn("El motor de OCR informó un error"),
    }).then(
      (worker) => {
        ready = true;
        return worker;
      },
      (err) => {
        workerPromise = null;
        throw err;
      },
    );
  }
  return workerPromise;
}

export async function initialize(): Promise<void> {
  await getWorker();
}

export function isReady(): boolean {
  return ready;
}

export async function terminate(): Promise<void> {
  const current = workerPromise;
  workerPromise = null;
  ready = false;
  if (current) await (await current).terminate();
}

async function restart(): Promise<void> {
  await terminate();
  await initialize();
}

async function run(image: Buffer): Promise<string> {
  const worker = await getWorker();
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new OcrTimeoutError()), config.ocr.timeoutMs);
  });

  try {
    const result = await Promise.race([worker.recognize(image), timeout]);
    return result.data.text;
  } catch (err) {
    if (err instanceof OcrTimeoutError) {
      // The pending job cannot be cancelled: replace the worker in the background
      restart().catch((restartError) => logger.error({ err: restartError }, "No se pudo reiniciar el motor de OCR"));
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function recognize(image: Buffer): Promise<string> {
  const job = queue.then(() => run(image));
  queue = job.catch(() => undefined);
  return job;
}
