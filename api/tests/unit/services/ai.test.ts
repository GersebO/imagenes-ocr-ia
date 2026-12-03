import { describe, expect, it, vi } from "vitest";
import { prepareForAi, readMetadata } from "../../../src/engines/imageProcessor";
import {
  AiClient,
  AiDisabledError,
  AiProviderError,
  AiTimeoutError,
} from "../../../src/interfaces/engines";
import * as AiService from "../../../src/services/ai";
import { AppError, ValidationError } from "../../../src/utils/errors";

vi.mock("../../../src/engines/imageProcessor", () => ({
  readMetadata: vi.fn(),
  prepareForAi: vi.fn(),
}));

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeClient(overrides: Partial<AiClient> = {}): AiClient {
  return {
    mode: "mock",
    isEnabled: () => true,
    improveText: vi.fn().mockResolvedValue({
      text: "## Título\n\nTexto limpio",
      usage: { inputTokens: 100, outputTokens: 40, totalTokens: 140 },
    }),
    describeImage: vi.fn().mockResolvedValue({
      text: "Gráfico de barras en español",
      usage: { inputTokens: 300, outputTokens: 50, totalTokens: 350 },
    }),
    ...overrides,
  };
}

describe("ai service", () => {
  beforeEach(() => {
    vi.mocked(readMetadata).mockReset().mockResolvedValue({ width: 1500, height: 1000 });
    vi.mocked(prepareForAi)
      .mockReset()
      .mockResolvedValue({ buffer: Buffer.from("color-prepared"), mediaType: "image/png" });
  });

  it("reports status from the injected AiClient (CA-14, CA-21)", () => {
    expect(AiService.getStatus(makeClient({ mode: "disabled", isEnabled: () => false }))).toEqual({
      enabled: false,
      mode: "disabled",
    });
    expect(AiService.getStatus(makeClient({ mode: "mock", isEnabled: () => true }))).toEqual({
      enabled: true,
      mode: "mock",
    });
  });

  it("improves text, computes textTokens and savingPercent and returns aiUsage (CA-15)", async () => {
    const client = makeClient();
    const result = await AiService.improve("Título\nTexto limpio", 1944, client);

    expect(client.improveText).toHaveBeenCalledWith("Título\nTexto limpio");
    expect(result).toMatchObject({
      text: "## Título\n\nTexto limpio",
      aiMode: "mock",
      aiUsage: { inputTokens: 100, outputTokens: 40, totalTokens: 140 },
    });
    expect(result.textTokens).toBeGreaterThan(0);
    expect(result.savingPercent).toBeGreaterThan(0);
  });

  it("rejects text above AI_MAX_TEXT_CHARS with 413 (CA-19)", async () => {
    const client = makeClient();
    const err = await AiService.improve("a".repeat(50_001), 1000, client).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({
      statusCode: 413,
      message: "El texto supera el tamaño máximo permitido para mejorar con IA",
    });
    expect(client.improveText).not.toHaveBeenCalled();
  });

  it("describes an image using prepareForAi and original imageTokens (CA-16)", async () => {
    const client = makeClient();
    const result = await AiService.describe(png, client);

    expect(prepareForAi).toHaveBeenCalledWith(png, { width: 1500, height: 1000 }, "png");
    expect(client.describeImage).toHaveBeenCalledWith(Buffer.from("color-prepared"), "image/png");
    expect(result).toMatchObject({
      text: "Gráfico de barras en español",
      imageWidth: 1500,
      imageHeight: 1000,
      imageTokens: 1944,
      aiMode: "mock",
      aiUsage: { inputTokens: 300, outputTokens: 50, totalTokens: 350 },
    });
  });

  it("validates missing, unsupported, oversized or corrupt images before calling AI", async () => {
    const client = makeClient();
    await expect(AiService.describe(undefined, client)).rejects.toThrow(new ValidationError("Debes enviar una imagen"));
    await expect(AiService.describe(Buffer.from("GIF89a"), client)).rejects.toThrow(
      "Formato no admitido. Usa PNG, JPG o WEBP",
    );

    vi.mocked(readMetadata).mockResolvedValueOnce({ width: 8000, height: 5001 });
    await expect(AiService.describe(png, client)).rejects.toThrow(
      "La imagen es demasiado grande (máximo 40 megapíxeles)",
    );

    vi.mocked(readMetadata).mockRejectedValueOnce(new Error("corrupt"));
    await expect(AiService.describe(png, client)).rejects.toThrow("No se pudo leer la imagen");
    expect(client.describeImage).not.toHaveBeenCalled();
  });

  it.each([
    [new AiDisabledError(), 503, "El servicio de IA no está habilitado"],
    [new AiTimeoutError(), 504, "La solicitud de IA tardó demasiado. Se conserva el resultado del OCR"],
    [new AiProviderError("boom"), 502, "No se pudo completar la solicitud de IA. Se conserva el resultado del OCR"],
  ])("translates AI failures cleanly (CA-18)", async (failure, statusCode, message) => {
    const client = makeClient({ improveText: vi.fn().mockRejectedValue(failure) });
    const err = await AiService.improve("texto", 1000, client).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode, message });
  });

  it("rejects calls with 503 when client is disabled (CA-14)", async () => {
    const disabled = makeClient({ mode: "disabled", isEnabled: () => false });
    await expect(AiService.improve("hola", 100, disabled)).rejects.toMatchObject({ statusCode: 503 });
    await expect(AiService.describe(png, disabled)).rejects.toMatchObject({ statusCode: 503 });
  });

  it("strips code fences from AI answers before counting tokens (OCR-003)", async () => {
    const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
    const client = makeClient({
      improveText: vi.fn().mockResolvedValue({ text: "```text\nTexto limpio\n```", usage }),
      describeImage: vi.fn().mockResolvedValue({ text: "```markdown\nUn gráfico\n```", usage }),
    });

    await expect(AiService.improve("Texto limpio", 100, client)).resolves.toMatchObject({ text: "Texto limpio" });
    await expect(AiService.describe(png, client)).resolves.toMatchObject({ text: "Un gráfico" });
  });

  it("treats an answer made only of fences as a provider failure (OCR-003)", async () => {
    const client = makeClient({
      improveText: vi.fn().mockResolvedValue({ text: "```text\n```", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } }),
    });
    await expect(AiService.improve("hola", 100, client)).rejects.toMatchObject({ statusCode: 502 });
  });
});
