// Implementación interna de OcrEngine (DV-04, RQ-19): un único worker reutilizado encolado.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { createWorker, OEM, Worker } from "tesseract.js";
import type { OcrEngine } from "../interfaces/engines";
import config from "../utils/config";
import logger from "../utils/logger";

const LANGUAGES = ["spa", "eng"];
const MAX_DATA_ENTRIES = 64;

export class OcrTimeoutError extends Error {
  constructor() {
    super("OCR timed out");
    Object.setPrototypeOf(this, OcrTimeoutError.prototype);
  }
}

// A traineddata file starts with its entry count, followed by one 8-byte offset per entry
function isTrainedData(data: Buffer): boolean {
  const entries = data.length >= 4 ? data.readUInt32LE(0) : 0;
  return entries > 0 && entries <= MAX_DATA_ENTRIES && data.length > 4 + 8 * entries;
}

/**
 * Rejects when a language file is missing, cannot be decompressed or is not language data. It must
 * run before createWorker: with bad data tesseract.js throws an exception that cannot be caught.
 */
async function checkLanguageData(): Promise<void> {
  for (const language of LANGUAGES) {
    const file = path.join(config.ocr.tessdataPath, `${language}.traineddata.gz`);
    const data = await promisify(gunzip)(await readFile(file));
    if (!isTrainedData(data)) throw new Error("Invalid OCR language data");
  }
}

/**
 * Creates the worker. tesseract.js never settles createWorker when the language data fails to load,
 * so the failure is detected through errorHandler or the time limit.
 */
function loadWorker(): Promise<Worker> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };
    const timer = setTimeout(() => fail(new Error("OCR engine did not load in time")), config.ocr.loadTimeoutMs);

    createWorker(LANGUAGES, OEM.LSTM_ONLY, {
      langPath: config.ocr.tessdataPath,
      gzip: true,
      cacheMethod: "none",
      // Obligatorio: sin él, una imagen ilegible tumba el proceso de Node.
      // No se registra el detalle para no arriesgar contenido de la imagen en los logs.
      errorHandler: () => {
        logger.warn("El motor de OCR informó un error");
        fail(new Error("OCR engine failed to load")); // Sin efecto si ya había cargado
      },
    }).then((worker) => {
      if (settled) {
        worker.terminate().catch(() => undefined);
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(worker);
    }, fail);
  });
}

export class TesseractOcrEngine implements OcrEngine {
  private workerPromise: Promise<Worker> | null = null;
  private ready = false;
  private queue: Promise<unknown> = Promise.resolve();

  private getWorker(): Promise<Worker> {
    if (!this.workerPromise) {
      const loading: Promise<Worker> = checkLanguageData()
        .then(loadWorker)
        .then(
          (worker) => {
            if (this.workerPromise === loading) this.ready = true;
            return worker;
          },
          (err) => {
            // Permite reintentar en la siguiente petición
            if (this.workerPromise === loading) this.workerPromise = null;
            throw err;
          },
        );
      this.workerPromise = loading;
    }
    return this.workerPromise;
  }

  public async initialize(): Promise<void> {
    await this.getWorker();
  }

  public isReady(): boolean {
    return this.ready;
  }

  public async terminate(): Promise<void> {
    const current = this.workerPromise;
    this.workerPromise = null;
    this.ready = false;
    const worker = await current?.catch(() => null);
    await worker?.terminate();
  }

  private async restart(): Promise<void> {
    await this.terminate();
    await this.initialize();
  }

  private async run(image: Buffer): Promise<string> {
    let worker: Worker | undefined;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new OcrTimeoutError()), config.ocr.timeoutMs);
    });

    const job = async () => {
      worker = await this.getWorker();
      return (await worker.recognize(image)).data.text;
    };

    try {
      return await Promise.race([job(), timeout]);
    } catch (err) {
      if (err instanceof OcrTimeoutError && worker) {
        this.restart().catch((restartError) =>
          logger.error({ err: restartError }, "No se pudo reiniciar el motor de OCR"),
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  public recognize(image: Buffer): Promise<string> {
    const job = this.queue.then(() => this.run(image));
    this.queue = job.catch(() => undefined);
    return job;
  }
}

export const defaultTesseractOcrEngine = new TesseractOcrEngine();
