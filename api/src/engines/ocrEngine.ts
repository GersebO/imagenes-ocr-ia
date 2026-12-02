// Motor de OCR (DV-04): un único worker reutilizado; las conversiones se procesan de a una.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { createWorker, OEM, Worker } from "tesseract.js";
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

let workerPromise: Promise<Worker> | null = null;
let ready = false;
let queue: Promise<unknown> = Promise.resolve();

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
        // Llegó tarde: se descarta
        worker.terminate().catch(() => undefined);
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(worker);
    }, fail);
  });
}

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    const loading: Promise<Worker> = checkLanguageData().then(loadWorker).then(
      (worker) => {
        if (workerPromise === loading) ready = true;
        return worker;
      },
      (err) => {
        // Permite reintentar en la siguiente petición
        if (workerPromise === loading) workerPromise = null;
        throw err;
      },
    );
    workerPromise = loading;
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
  // Un motor que no llegó a cargar no tiene nada que terminar
  const worker = await current?.catch(() => null);
  await worker?.terminate();
}

async function restart(): Promise<void> {
  await terminate();
  await initialize();
}

async function run(image: Buffer): Promise<string> {
  let worker: Worker | undefined;
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new OcrTimeoutError()), config.ocr.timeoutMs);
  });

  // La carga del motor cuenta dentro del límite: la cola nunca queda detenida
  const job = async () => {
    worker = await getWorker();
    return (await worker.recognize(image)).data.text;
  };

  try {
    return await Promise.race([job(), timeout]);
  } catch (err) {
    // Si el motor aún estaba cargando, su propio límite se encarga
    if (err instanceof OcrTimeoutError && worker) {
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
