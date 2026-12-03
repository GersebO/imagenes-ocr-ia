import { readFileSync } from "node:fs";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../../src/app";
import * as AiController from "../../../src/controllers/ai";
import { resetAiClient, setAiClient } from "../../../src/engines";
import { DisabledAiClient } from "../../../src/engines/disabledAiClient";
import { MockAiClient } from "../../../src/engines/mockAiClient";
import { isReady } from "../../../src/engines/ocrEngine";
import { AiProviderError, AiTimeoutError } from "../../../src/interfaces/engines";
import { errorHandler } from "../../../src/middlewares/errorHandler";
import { createAiLimiter } from "../../../src/middlewares/rateLimiter";
import { validateRequest } from "../../../src/middlewares/validateRequest";
import { improveTextSchema } from "../../../src/schemas/ai";
import logger, { REDACT_PATHS } from "../../../src/utils/logger";

vi.mock("../../../src/engines/ocrEngine", () => ({
  recognize: vi.fn(),
  isReady: vi.fn(),
  OcrTimeoutError: class extends Error {},
}));

const english = readFileSync(path.join(__dirname, "../../fixtures/english.png"));
const SECRET_TEXT = "texto-ultra-confidencial-12345";
const SECRET_NAME = "factura-confidencial.png";

describe("AI endpoints (/api/v1/ai/*)", () => {
  beforeEach(() => {
    vi.mocked(isReady).mockReturnValue(true);
    setAiClient(new MockAiClient());
  });

  afterEach(() => {
    resetAiClient();
  });

  it("reports disabled AI without failing /health (CA-14)", async () => {
    setAiClient(new DisabledAiClient());

    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({ status: "ok", ocr: "ready", ai: "disabled" });

    const status = await request(app).get("/api/v1/ai/status");
    expect(status.status).toBe(200);
    expect(status.body.data).toEqual({ enabled: false, mode: "disabled" });

    const improve = await request(app).post("/api/v1/ai/improve").send({ text: "Hola", imageTokens: 1000 });
    expect(improve.status).toBe(503);
    expect(improve.body.error).toBe("El servicio de IA no está habilitado");

    const describeRes = await request(app).post("/api/v1/ai/describe").attach("image", english, "sample.png");
    expect(describeRes.status).toBe(503);
    expect(describeRes.body.error).toBe("El servicio de IA no está habilitado");
  });

  it("improves text with MockAiClient and returns Markdown, saving and usage (CA-15)", async () => {
    const res = await request(app)
      .post("/api/v1/ai/improve")
      .send({ text: "Encabezado\n\nContenido del documento", imageTokens: 1944 });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      text: "## Encabezado\n\nContenido del documento",
      aiMode: "mock",
    });
    expect(res.body.data.textTokens).toBeGreaterThan(0);
    expect(res.body.data.aiUsage.totalTokens).toBe(
      res.body.data.aiUsage.inputTokens + res.body.data.aiUsage.outputTokens,
    );
  });

  it("validates JSON body with Zod and returns 400 with details (CA-19)", async () => {
    const res = await request(app).post("/api/v1/ai/improve").send({ text: "   ", imageTokens: 0 });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("Datos de entrada inválidos");
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 413 when text exceeds AI_MAX_TEXT_CHARS or 100kb body limit (CA-19, Q-1)", async () => {
    const overChars = await request(app)
      .post("/api/v1/ai/improve")
      .send({ text: "a".repeat(50_001), imageTokens: 2000 });
    expect(overChars.status).toBe(413);
    expect(overChars.body.error).toBe("El texto supera el tamaño máximo permitido para mejorar con IA");

    const overBytes = await request(app)
      .post("/api/v1/ai/improve")
      .send({ text: "b".repeat(120_000), imageTokens: 2000 });
    expect(overBytes.status).toBe(413);
    expect(overBytes.body.error).toBe("El texto supera el tamaño máximo permitido para mejorar con IA");
  });

  it("describes an image with MockAiClient and returns image tokens, saving and usage (CA-16)", async () => {
    const res = await request(app).post("/api/v1/ai/describe").attach("image", english, "chart.png");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      imageWidth: 900,
      imageHeight: 260,
      aiMode: "mock",
    });
    expect(res.body.data.text).toContain("Descripción simulada");
    expect(res.body.data.aiUsage.totalTokens).toBeGreaterThan(0);
  });

  it("returns 504 on AI timeout and 502 on AI provider failure (CA-18)", async () => {
    setAiClient({
      mode: "live",
      isEnabled: () => true,
      improveText: vi.fn().mockRejectedValue(new AiTimeoutError()),
      describeImage: vi.fn().mockRejectedValue(new AiProviderError("upstream detail")),
    });

    const timeoutRes = await request(app).post("/api/v1/ai/improve").send({ text: "Hola", imageTokens: 1000 });
    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.error).toBe("La solicitud de IA tardó demasiado. Se conserva el resultado del OCR");

    const failRes = await request(app).post("/api/v1/ai/describe").attach("image", english, "chart.png");
    expect(failRes.status).toBe(502);
    expect(failRes.body.error).toBe("No se pudo completar la solicitud de IA. Se conserva el resultado del OCR");
    expect(JSON.stringify(failRes.body)).not.toContain("upstream detail");
  });

  it("enforces per-minute AI rate limit with HTTP 429 (CA-19)", async () => {
    const isolated = express();
    isolated.use(express.json({ limit: "100kb" }));
    isolated.post("/improve", createAiLimiter(60_000, 2), validateRequest(improveTextSchema), AiController.improve);
    isolated.use(errorHandler);

    const payload = { text: "hola", imageTokens: 100 };
    expect((await request(isolated).post("/improve").send(payload)).status).toBe(200);
    expect((await request(isolated).post("/improve").send(payload)).status).toBe(200);
    const blocked = await request(isolated).post("/improve").send(payload);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe(
      "Alcanzaste el límite de solicitudes de IA por minuto. Inténtalo en unos segundos",
    );
  });

  it("never logs user text, descriptions, filenames or secrets and restricts CORS without credentials (CA-20)", async () => {
    const spies = (["debug", "info", "warn", "error", "fatal"] as const).map((level) => vi.spyOn(logger, level));

    const corsRes = await request(app)
      .get("/api/v1/ai/status")
      .set("Origin", "http://localhost:3000");
    expect(corsRes.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(corsRes.headers["access-control-allow-credentials"]).toBeUndefined();

    const blockedCors = await request(app).get("/api/v1/ai/status").set("Origin", "http://evil.example");
    expect(blockedCors.status).toBe(403);
    expect(blockedCors.headers["access-control-allow-origin"]).toBeUndefined();

    await request(app).post("/api/v1/ai/improve").send({ text: SECRET_TEXT, imageTokens: 1000 });
    await request(app).post("/api/v1/ai/describe").attach("image", english, SECRET_NAME);

    const logged = JSON.stringify(
      spies.flatMap((spy) => spy.mock.calls),
      (_key, value) => (value instanceof Error ? `${value.message} ${value.stack}` : value),
    );
    expect(logged).not.toContain(SECRET_TEXT);
    expect(logged).not.toContain(SECRET_NAME);
    expect(logged).not.toContain("Descripción simulada");
    expect(REDACT_PATHS).toContain("*.apiKey");
    expect(REDACT_PATHS).toContain("*.x-api-key");
    expect(REDACT_PATHS).toContain("*.description");
    expect(REDACT_PATHS).toContain("*.data");

    spies.forEach((spy) => spy.mockRestore());
  });
});
