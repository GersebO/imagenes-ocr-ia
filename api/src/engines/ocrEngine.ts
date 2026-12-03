// Fachada compatible hacia atrás sobre defaultTesseractOcrEngine para pruebas y fixtures existentes.
import { defaultTesseractOcrEngine, OcrTimeoutError } from "./tesseractOcrEngine";

export { OcrTimeoutError };

export function initialize(): Promise<void> {
  return defaultTesseractOcrEngine.initialize();
}

export function isReady(): boolean {
  return defaultTesseractOcrEngine.isReady();
}

export function terminate(): Promise<void> {
  return defaultTesseractOcrEngine.terminate();
}

export function recognize(image: Buffer): Promise<string> {
  return defaultTesseractOcrEngine.recognize(image);
}
