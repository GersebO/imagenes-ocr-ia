import { describe, expect, it } from "vitest";
import { resolveAiConfig } from "../../../src/utils/config";

describe("resolveAiConfig", () => {
  it("disables AI by default when MINIMAX_API_KEY is missing (RQ-14)", () => {
    const ai = resolveAiConfig({ NODE_ENV: "development" });
    expect(ai.mode).toBe("disabled");
    expect(ai.apiKey).toBeUndefined();
    expect(ai.model).toBe("MiniMax-M3.1-Flash");
    expect(ai.baseUrl).toBe("https://api.minimax.io/anthropic");
  });

  it("enables live mode when MINIMAX_API_KEY is present and AI_MODE is auto", () => {
    const ai = resolveAiConfig({
      NODE_ENV: "development",
      MINIMAX_API_KEY: "test-key-value",
      MINIMAX_BASE_URL: "https://api.minimaxi.com/anthropic/",
      MINIMAX_MODEL: "MiniMax-M3.1-Flash",
    });
    expect(ai.mode).toBe("live");
    expect(ai.apiKey).toBe("test-key-value");
    expect(ai.baseUrl).toBe("https://api.minimaxi.com/anthropic");
  });

  it("enables mock mode outside production without requiring an API key (DE-6)", () => {
    const ai = resolveAiConfig({ NODE_ENV: "development", AI_MODE: "mock" });
    expect(ai.mode).toBe("mock");
    expect(ai.apiKey).toBeUndefined();
  });

  it("blocks AI_MODE=mock in production (CA-20, DV-17)", () => {
    expect(() => resolveAiConfig({ NODE_ENV: "production", AI_MODE: "mock" })).toThrow(
      "AI_MODE=mock no está permitido en producción",
    );
  });

  it("forces disabled when AI_MODE=disabled even if an API key is provided", () => {
    const ai = resolveAiConfig({
      NODE_ENV: "production",
      AI_MODE: "disabled",
      MINIMAX_API_KEY: "test-key-value",
    });
    expect(ai.mode).toBe("disabled");
  });

  it("rejects invalid AI_MODE values and non-positive numeric limits", () => {
    expect(() => resolveAiConfig({ AI_MODE: "invalid" })).toThrow("AI_MODE inválido");
    expect(() => resolveAiConfig({ AI_TIMEOUT_MS: "0" })).toThrow("AI_TIMEOUT_MS");
    expect(() => resolveAiConfig({ AI_RATE_LIMIT_MAX_REQUESTS: "-5" })).toThrow("AI_RATE_LIMIT_MAX_REQUESTS");
  });
});
