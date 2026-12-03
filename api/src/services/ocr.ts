import { prepare, readMetadata } from "../engines/imageProcessor";
import { OcrTimeoutError as LegacyOcrTimeoutError, recognize } from "../engines/ocrEngine";
import { OcrEngine, OcrTimeoutError } from "../interfaces/engines";
import type { OcrResult } from "../interfaces/ocr";
import { cleanText } from "../utils/cleanText";
import config from "../utils/config";
import { AppError, ValidationError } from "../utils/errors";
import { detectImageType } from "../utils/imageType";
import logger from "../utils/logger";
import { calculateSavingPercent, countImageTokens, countTextTokens, Dimensions, resizedDimensions } from "../utils/tokens";

const UNREADABLE = "No se pudo leer la imagen";

const defaultOcrEngine: Pick<OcrEngine, "recognize"> = {
  recognize,
};

async function readImage(image: Buffer): Promise<{ size: Dimensions; prepared: Buffer }> {
  let size: Dimensions;
  try {
    size = await readMetadata(image);
  } catch {
    throw new ValidationError(UNREADABLE);
  }

  if (size.width * size.height > config.ocr.maxImagePixels) {
    throw new ValidationError("La imagen es demasiado grande (máximo 40 megapíxeles)");
  }

  try {
    return { size, prepared: await prepare(image, size) };
  } catch {
    throw new ValidationError(UNREADABLE);
  }
}

async function extractText(prepared: Buffer, engine: Pick<OcrEngine, "recognize">): Promise<string> {
  try {
    return cleanText(await engine.recognize(prepared));
  } catch (err) {
    if (err instanceof OcrTimeoutError || err instanceof LegacyOcrTimeoutError) {
      throw new AppError("La conversión tardó demasiado. Prueba con una imagen más pequeña", 503);
    }
    // Solo el tipo de error: el detalle del motor podría incluir contenido de la imagen
    logger.error({ errorName: err instanceof Error ? err.name : typeof err }, "Fallo del motor de OCR");
    throw new AppError("No se pudo procesar la imagen. Inténtalo nuevamente", 500);
  }
}

export async function convert(
  image: Buffer | undefined,
  engine: Pick<OcrEngine, "recognize"> = defaultOcrEngine,
): Promise<OcrResult> {
  if (!image) throw new ValidationError("Debes enviar una imagen");
  if (!detectImageType(image)) throw new ValidationError("Formato no admitido. Usa PNG, JPG o WEBP");

  const { size, prepared } = await readImage(image);
  const text = await extractText(prepared, engine);

  // Los tokens de imagen se calculan sobre la imagen original, no sobre la preparada
  const resized = resizedDimensions(size.width, size.height);
  const imageTokens = countImageTokens(resized.width, resized.height);
  const textTokens = text ? countTextTokens(text) : null;

  return {
    text,
    imageWidth: size.width,
    imageHeight: size.height,
    resizedWidth: resized.width,
    resizedHeight: resized.height,
    imageTokens,
    textTokens,
    savingPercent: textTokens === null ? null : calculateSavingPercent(imageTokens, textTokens),
  };
}
