// Composición de motores detrás de las interfaces OcrEngine y AiClient (RQ-19, DE-5).
import type { AiClient, OcrEngine } from "../interfaces/engines";
import config, { AiConfig } from "../utils/config";
import { DisabledAiClient } from "./disabledAiClient";
import { MiniMaxAiClient } from "./minimaxAiClient";
import { MockAiClient } from "./mockAiClient";
import { defaultTesseractOcrEngine } from "./tesseractOcrEngine";

export function createAiClient(aiConfig: AiConfig): AiClient {
  if (aiConfig.mode === "mock") {
    return new MockAiClient();
  }
  if (aiConfig.mode === "live" && aiConfig.apiKey) {
    return new MiniMaxAiClient({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model,
      baseUrl: aiConfig.baseUrl,
      timeoutMs: aiConfig.timeoutMs,
      maxOutputTokens: aiConfig.maxOutputTokens,
    });
  }
  return new DisabledAiClient();
}

export const ocrEngine: OcrEngine = defaultTesseractOcrEngine;

let currentAiClient: AiClient = createAiClient(config.ai);

export function getAiClient(): AiClient {
  return currentAiClient;
}

export function setAiClient(client: AiClient): void {
  currentAiClient = client;
}

export function resetAiClient(): void {
  currentAiClient = createAiClient(config.ai);
}
