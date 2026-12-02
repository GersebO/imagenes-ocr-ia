import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import request from "supertest";
import app from "../../../src/app";
import { isReady, OcrTimeoutError, recognize } from "../../../src/engines/ocrEngine";
import logger from "../../../src/utils/logger";

vi.mock("../../../src/engines/ocrEngine", () => ({
  recognize: vi.fn(),
  isReady: vi.fn(),
  OcrTimeoutError: class extends Error {},
}));

const URL = "/api/v1/ocr/convert";
const english = readFileSync(path.join(__dirname, "../../fixtures/english.png"));
const SECRET_TEXT = "contenido confidencial extraído";
const SECRET_NAME = "nombre-secreto.png";

const expectError = (res: request.Response, status: number, error: string) => {
  expect(res.status).toBe(status);
  expect(res.body).toMatchObject({ success: false, data: null, error });
};

describe("POST /api/v1/ocr/convert", () => {
  beforeEach(() => {
    vi.mocked(recognize).mockReset().mockResolvedValue(SECRET_TEXT);
  });

  it("converts an image without authentication", async () => {
    const res = await request(app).post(URL).attach("image", english, "capture.png");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      error: null,
      data: { text: SECRET_TEXT, imageWidth: 900, imageHeight: 260 },
    });
    expect(res.body.requestId).toEqual(expect.any(String));
  });

  it("requires a file", async () => {
    expectError(await request(app).post(URL), 400, "Debes enviar una imagen");
  });

  it("rejects more than one file", async () => {
    const res = await request(app).post(URL).attach("image", english, "a.png").attach("image", english, "b.png");
    expectError(res, 400, "Solo se procesa una imagen por vez");
  });

  it("rejects extra fields", async () => {
    const res = await request(app).post(URL).field("lang", "spa").attach("image", english, "a.png");
    expectError(res, 400, "Solo se procesa una imagen por vez");
  });

  it("rejects files above 10 MB", async () => {
    const res = await request(app).post(URL).attach("image", Buffer.alloc(10 * 1024 * 1024 + 1), "big.png");
    expectError(res, 413, "La imagen supera el máximo de 10 MB");
  });

  it("rejects other contents even with an image name", async () => {
    const res = await request(app).post(URL).attach("image", Buffer.from("plain text"), "fake.png");
    expectError(res, 400, "Formato no admitido. Usa PNG, JPG o WEBP");
  });

  it("rejects images above 40 megapixels", async () => {
    const huge = await sharp({ create: { width: 8000, height: 5001, channels: 3, background: "white" } })
      .png()
      .toBuffer();
    const res = await request(app).post(URL).attach("image", huge, "huge.png");
    expectError(res, 400, "La imagen es demasiado grande (máximo 40 megapíxeles)");
  });

  it("rejects a damaged file", async () => {
    const damaged = Buffer.concat([english.subarray(0, 40), Buffer.from("broken")]);
    const res = await request(app).post(URL).attach("image", damaged, "damaged.png");
    expectError(res, 400, "No se pudo leer la imagen");
  });

  it("rejects a malformed multipart body", async () => {
    const res = await request(app)
      .post(URL)
      .set("Content-Type", "multipart/form-data; boundary=x")
      .send("--x\r\nbroken");
    expectError(res, 400, "No se pudo leer la imagen");
  });

  it("reports an engine failure", async () => {
    vi.mocked(recognize).mockRejectedValue(new Error("engine"));
    const res = await request(app).post(URL).attach("image", english, "a.png");
    expectError(res, 500, "No se pudo procesar la imagen. Inténtalo nuevamente");
  });

  it("reports a slow conversion", async () => {
    vi.mocked(recognize).mockRejectedValue(new OcrTimeoutError());
    const res = await request(app).post(URL).attach("image", english, "a.png");
    expectError(res, 503, "La conversión tardó demasiado. Prueba con una imagen más pequeña");
  });

  it("never logs the text or the file name", async () => {
    const spies = (["debug", "info", "warn", "error", "fatal"] as const).map((level) => vi.spyOn(logger, level));
    vi.mocked(recognize).mockRejectedValueOnce(new Error(SECRET_TEXT));
    await request(app).post(URL).attach("image", english, SECRET_NAME);
    vi.mocked(recognize).mockRejectedValueOnce(new OcrTimeoutError());
    await request(app).post(URL).attach("image", english, SECRET_NAME);
    await request(app).post(URL).attach("image", english, SECRET_NAME);
    await request(app).post(URL).attach("image", Buffer.from("plain text"), SECRET_NAME);
    await request(app).post(URL).attach("image", english, SECRET_NAME).attach("image", english, SECRET_NAME);
    // Un Error se serializa como {}: se incluyen su mensaje y su pila en la comprobación
    const logged = JSON.stringify(
      spies.flatMap((spy) => spy.mock.calls),
      (_key, value) => (value instanceof Error ? `${value.message} ${value.stack}` : value),
    );
    expect(logged).toContain(URL);
    expect(logged).not.toContain(SECRET_TEXT);
    expect(logged).not.toContain(SECRET_NAME);
    spies.forEach((spy) => spy.mockRestore());
  });
});

describe("app", () => {
  it("reports health without a database", async () => {
    vi.mocked(isReady).mockReturnValue(true);
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", ocr: "ready", service: "api" });
  });

  it("reports 503 while the OCR engine is not ready", async () => {
    vi.mocked(isReady).mockReturnValue(false);
    const res = await request(app).get("/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ ocr: "not_ready" });
  });

  it("answers 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/unknown");
    expect(res.status).toBe(404);
  });

  it("allows the front origin and blocks others", async () => {
    vi.mocked(isReady).mockReturnValue(true);
    const allowed = await request(app).get("/health").set("Origin", "http://localhost:3000");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    const other = await request(app).get("/health").set("Origin", "http://evil.test");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
