// Interfaces de desacople interno (RQ-19, DE-5, DV-16): permiten migrar OCR e IA a microservicios sin cambiar contratos
import type { AiMode, AiUsage } from "./ai";

export type ImageMimeType = "image/png" | "image/jpeg" | "image/webp";

export interface OcrEngine {
  initialize(): Promise<void>;
  isReady(): boolean;
  recognize(image: Buffer): Promise<string>;
  terminate(): Promise<void>;
}

export interface AiCompletion {
  text: string;
  usage: AiUsage;
}

export interface AiClient {
  readonly mode: AiMode;
  isEnabled(): boolean;
  improveText(text: string): Promise<AiCompletion>;
  describeImage(image: Buffer, mediaType: ImageMimeType): Promise<AiCompletion>;
}

export class OcrTimeoutError extends Error {
  constructor() {
    super("OCR timed out");
    Object.setPrototypeOf(this, OcrTimeoutError.prototype);
  }
}

export class AiTimeoutError extends Error {
  constructor() {
    super("AI request timed out");
    Object.setPrototypeOf(this, AiTimeoutError.prototype);
  }
}

export class AiProviderError extends Error {
  constructor(message = "AI provider error") {
    super(message);
    Object.setPrototypeOf(this, AiProviderError.prototype);
  }
}

export class AiDisabledError extends Error {
  constructor() {
    super("AI service is disabled");
    Object.setPrototypeOf(this, AiDisabledError.prototype);
  }
}
