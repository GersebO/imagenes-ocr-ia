import request from "supertest";

vi.mock("../../../src/engines/ocrEngine", () => ({
  recognize: vi.fn(),
  isReady: vi.fn(),
  OcrTimeoutError: class extends Error {},
}));

describe("rate limit", () => {
  it("answers 429 above the limit", async () => {
    process.env.RATE_LIMIT_MAX_REQUESTS = "2";
    const { default: app } = await import("../../../src/app");
    await request(app).post("/api/v1/ocr/convert");
    await request(app).post("/api/v1/ocr/convert");
    const res = await request(app).post("/api/v1/ocr/convert");
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ success: false, data: null });
  });
});
