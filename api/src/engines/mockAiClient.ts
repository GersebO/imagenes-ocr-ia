// Cliente simulado de IA (DE-6, DV-17): determinista, sin clave ni llamadas de red.
import type { AiClient, AiCompletion, ImageMimeType } from "../interfaces/engines";

function estimateMockTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/** Formats OCR lines into clean Markdown without adding or dropping any words. */
function formatTextAsMarkdown(text: string): string {
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length === 0) return text.trim();

  return blocks
    .map((block, index) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      if (index === 0 && lines.length === 1 && lines[0].length <= 80) {
        return `## ${lines[0]}`;
      }
      return lines.join("\n");
    })
    .join("\n\n");
}

export class MockAiClient implements AiClient {
  public readonly mode = "mock" as const;

  public isEnabled(): boolean {
    return true;
  }

  public async improveText(text: string): Promise<AiCompletion> {
    const formatted = formatTextAsMarkdown(text);
    const inputTokens = estimateMockTokens(text) + 40;
    const outputTokens = estimateMockTokens(formatted);
    return {
      text: formatted,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
    };
  }

  public async describeImage(image: Buffer, mediaType: ImageMimeType): Promise<AiCompletion> {
    const sizeKb = Math.max(1, Math.round(image.byteLength / 1024));
    const description = [
      "Descripción simulada de la imagen (modo de prueba sin conexión externa).",
      `- Formato analizado: ${mediaType}`,
      `- Tamaño preparado: ${sizeKb} KB`,
      "- Contenido visual resumido para reemplazar la imagen por texto.",
    ].join("\n");

    const inputTokens = 250;
    const outputTokens = estimateMockTokens(description);
    return {
      text: description,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
    };
  }
}
