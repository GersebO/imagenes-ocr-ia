import { prepare, readMetadata } from "../../../src/engines/imageProcessor";
import { OcrTimeoutError, recognize } from "../../../src/engines/ocrEngine";
import { convert } from "../../../src/services/ocr";
import { AppError, ValidationError } from "../../../src/utils/errors";

vi.mock("../../../src/engines/imageProcessor", () => ({ readMetadata: vi.fn(), prepare: vi.fn() }));
vi.mock("../../../src/engines/ocrEngine", () => ({
  recognize: vi.fn(),
  OcrTimeoutError: class extends Error {},
}));

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("ocr service", () => {
  beforeEach(() => {
    vi.mocked(readMetadata).mockReset().mockResolvedValue({ width: 1500, height: 1000 });
    vi.mocked(prepare).mockReset().mockResolvedValue(Buffer.from("prepared"));
    vi.mocked(recognize).mockReset().mockResolvedValue("  Hello    world \n");
  });

  it("returns the clean text with the token estimate and saving", async () => {
    await expect(convert(png)).resolves.toEqual({
      text: "Hello world",
      imageWidth: 1500,
      imageHeight: 1000,
      resizedWidth: 1500,
      resizedHeight: 1000,
      imageTokens: 1944,
      textTokens: 2,
      savingPercent: 100,
    });
  });

  it("does not compute a saving when there is no text", async () => {
    vi.mocked(recognize).mockResolvedValue(" \n ");
    await expect(convert(png)).resolves.toMatchObject({ text: "", textTokens: null, savingPercent: null });
  });

  it("reports a saving of zero or less for tiny images with text", async () => {
    vi.mocked(readMetadata).mockResolvedValue({ width: 28, height: 28 });
    const result = await convert(png);
    expect(result.savingPercent).toBeLessThanOrEqual(0);
  });

  it("requires an image", async () => {
    await expect(convert(undefined)).rejects.toThrow(new ValidationError("Debes enviar una imagen"));
  });

  it("rejects other formats before using any engine", async () => {
    await expect(convert(Buffer.from("GIF89a"))).rejects.toThrow("Formato no admitido. Usa PNG, JPG o WEBP");
    expect(readMetadata).not.toHaveBeenCalled();
  });

  it("rejects images above 40 megapixels", async () => {
    vi.mocked(readMetadata).mockResolvedValue({ width: 8000, height: 5001 });
    await expect(convert(png)).rejects.toThrow("La imagen es demasiado grande (máximo 40 megapíxeles)");
    expect(prepare).not.toHaveBeenCalled();
  });

  it("reports a file whose metadata cannot be read", async () => {
    vi.mocked(readMetadata).mockRejectedValue(new Error("corrupt"));
    await expect(convert(png)).rejects.toThrow("No se pudo leer la imagen");
  });

  it("reports a file that cannot be decoded", async () => {
    vi.mocked(prepare).mockRejectedValue(new Error("corrupt"));
    await expect(convert(png)).rejects.toThrow("No se pudo leer la imagen");
  });

  it.each([
    [new Error("engine"), 500, "No se pudo procesar la imagen. Inténtalo nuevamente"],
    [new OcrTimeoutError(), 503, "La conversión tardó demasiado. Prueba con una imagen más pequeña"],
  ])("translates engine failures", async (failure, status, message) => {
    vi.mocked(recognize).mockRejectedValue(failure);
    const error = await convert(png).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ statusCode: status, message });
  });

  it("accepts any injected OcrEngine implementation (CA-21)", async () => {
    const customEngine = {
      initialize: vi.fn(),
      isReady: vi.fn().mockReturnValue(true),
      recognize: vi.fn().mockResolvedValue("Texto inyectado"),
      terminate: vi.fn(),
    };
    const result = await convert(png, customEngine);
    expect(customEngine.recognize).toHaveBeenCalledTimes(1);
    expect(result.text).toBe("Texto inyectado");
  });
});
