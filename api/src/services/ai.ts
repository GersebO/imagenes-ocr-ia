import { getAiClient } from "../engines";
import { prepareForAi, readMetadata } from "../engines/imageProcessor";
import type { AiDescribeResult, AiImproveResult, AiStatus } from "../interfaces/ai";
import { AiClient, AiCompletion, AiDisabledError, AiProviderError, AiTimeoutError } from "../interfaces/engines";
import { stripTextFences } from "../utils/aiText";
import config from "../utils/config";
import { AppError, ValidationError } from "../utils/errors";
import { detectImageType } from "../utils/imageType";
import logger from "../utils/logger";
import { calculateSavingPercent, countImageTokens, countTextTokens, Dimensions, resizedDimensions } from "../utils/tokens";

const UNREADABLE = "No se pudo leer la imagen";
const AI_DISABLED_MESSAGE = "El servicio de IA no está habilitado";
const AI_TIMEOUT_MESSAGE = "La solicitud de IA tardó demasiado. Se conserva el resultado del OCR";
const AI_FAILURE_MESSAGE = "No se pudo completar la solicitud de IA. Se conserva el resultado del OCR";
const AI_TEXT_TOO_LARGE_MESSAGE = "El texto supera el tamaño máximo permitido para mejorar con IA";

function assertEnabled(client: AiClient): "live" | "mock" {
  if (!client.isEnabled() || client.mode === "disabled") {
    throw new AppError(AI_DISABLED_MESSAGE, 503);
  }
  return client.mode;
}

function translateAiError(operation: "improve" | "describe", startedAt: number, err: unknown): never {
  const durationMs = Date.now() - startedAt;

  if (err instanceof AiDisabledError) {
    throw new AppError(AI_DISABLED_MESSAGE, 503);
  }
  if (err instanceof AiTimeoutError) {
    logger.warn({ operation, durationMs, statusCode: 504 }, "Timeout del servicio de IA");
    throw new AppError(AI_TIMEOUT_MESSAGE, 504);
  }

  logger.error(
    { operation, durationMs, statusCode: 502, errorName: err instanceof Error ? err.name : typeof err },
    "Fallo del servicio de IA",
  );
  throw new AppError(AI_FAILURE_MESSAGE, 502);
}

function cleanCompletion(completion: AiCompletion): AiCompletion {
  const text = stripTextFences(completion.text);
  if (!text) throw new AiProviderError("AI response contained only code fences");
  return { ...completion, text };
}

export function getStatus(client: AiClient = getAiClient()): AiStatus {
  return {
    enabled: client.isEnabled(),
    mode: client.mode,
  };
}

export async function improve(
  text: string,
  imageTokens: number,
  client: AiClient = getAiClient(),
): Promise<AiImproveResult> {
  const aiMode = assertEnabled(client);

  // Q-1 / CA-19: validar tope de caracteres aquí para devolver HTTP 413
  if (text.length > config.ai.maxTextChars) {
    throw new AppError(AI_TEXT_TOO_LARGE_MESSAGE, 413);
  }

  const startedAt = Date.now();
  try {
    const completion = cleanCompletion(await client.improveText(text));
    const textTokens = countTextTokens(completion.text);
    const savingPercent = calculateSavingPercent(imageTokens, textTokens);

    logger.info(
      {
        operation: "improve",
        durationMs: Date.now() - startedAt,
        statusCode: 200,
        inputTokens: completion.usage.inputTokens,
        outputTokens: completion.usage.outputTokens,
        totalTokens: completion.usage.totalTokens,
        aiMode,
      },
      "Solicitud de IA completada",
    );

    return {
      text: completion.text,
      textTokens,
      savingPercent,
      aiUsage: completion.usage,
      aiMode,
    };
  } catch (err) {
    translateAiError("improve", startedAt, err);
  }
}

export async function describe(
  image: Buffer | undefined,
  client: AiClient = getAiClient(),
): Promise<AiDescribeResult> {
  const aiMode = assertEnabled(client);

  if (!image) throw new ValidationError("Debes enviar una imagen");
  const type = detectImageType(image);
  if (!type) throw new ValidationError("Formato no admitido. Usa PNG, JPG o WEBP");

  let size: Dimensions;
  try {
    size = await readMetadata(image);
  } catch {
    throw new ValidationError(UNREADABLE);
  }

  if (size.width * size.height > config.ocr.maxImagePixels) {
    throw new ValidationError("La imagen es demasiado grande (máximo 40 megapíxeles)");
  }

  let prepared: Awaited<ReturnType<typeof prepareForAi>>;
  try {
    prepared = await prepareForAi(image, size, type);
  } catch {
    throw new ValidationError(UNREADABLE);
  }

  const startedAt = Date.now();
  try {
    const completion = cleanCompletion(await client.describeImage(prepared.buffer, prepared.mediaType));
    const resized = resizedDimensions(size.width, size.height);
    const imageTokens = countImageTokens(resized.width, resized.height);
    const textTokens = countTextTokens(completion.text);
    const savingPercent = calculateSavingPercent(imageTokens, textTokens);

    logger.info(
      {
        operation: "describe",
        durationMs: Date.now() - startedAt,
        statusCode: 200,
        inputTokens: completion.usage.inputTokens,
        outputTokens: completion.usage.outputTokens,
        totalTokens: completion.usage.totalTokens,
        aiMode,
      },
      "Solicitud de IA completada",
    );

    return {
      text: completion.text,
      imageWidth: size.width,
      imageHeight: size.height,
      resizedWidth: resized.width,
      resizedHeight: resized.height,
      imageTokens,
      textTokens,
      savingPercent,
      aiUsage: completion.usage,
      aiMode,
    };
  } catch (err) {
    translateAiError("describe", startedAt, err);
  }
}
