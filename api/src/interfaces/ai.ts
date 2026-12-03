// Sincronizar con: front-ocr/src/store/interfaces/ai.interface.ts
export type AiMode = "live" | "mock" | "disabled";

export interface AiStatus {
  enabled: boolean;
  mode: AiMode;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AiImproveResult {
  text: string; // Markdown ordenado sin alterar contenido
  textTokens: number; // estimado con js-tiktoken
  savingPercent: number; // puede ser <= 0; respecto de imageTokens
  aiUsage: AiUsage; // informado por el servicio (campo usage)
  aiMode: "live" | "mock";
}

export interface AiDescribeResult {
  text: string; // descripción en texto (español por defecto)
  imageWidth: number; // original, ya orientada
  imageHeight: number;
  resizedWidth: number; // dimensiones con las que Claude calcularía el costo
  resizedHeight: number;
  imageTokens: number; // estimado (fórmula DV-09)
  textTokens: number; // estimado con js-tiktoken
  savingPercent: number; // puede ser <= 0
  aiUsage: AiUsage; // informado por el servicio (campo usage)
  aiMode: "live" | "mock";
}
