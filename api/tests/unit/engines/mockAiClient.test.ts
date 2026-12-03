import { describe, expect, it } from "vitest";
import { DisabledAiClient } from "../../../src/engines/disabledAiClient";
import { MockAiClient } from "../../../src/engines/mockAiClient";
import { AiDisabledError } from "../../../src/interfaces/engines";

describe("MockAiClient", () => {
  it("formats text as Markdown without losing words and returns synthetic usage", async () => {
    const client = new MockAiClient();
    expect(client.mode).toBe("mock");
    expect(client.isEnabled()).toBe(true);

    const result = await client.improveText("Resumen diario\n\nLinea uno\nLinea dos");
    expect(result.text).toBe("## Resumen diario\n\nLinea uno\nLinea dos");
    expect(result.usage.inputTokens).toBeGreaterThan(0);
    expect(result.usage.outputTokens).toBeGreaterThan(0);
    expect(result.usage.totalTokens).toBe(result.usage.inputTokens + result.usage.outputTokens);
  });

  it("returns a simulated Spanish description and usage without network", async () => {
    const client = new MockAiClient();
    const result = await client.describeImage(Buffer.alloc(2048), "image/webp");
    expect(result.text).toContain("Descripción simulada");
    expect(result.text).toContain("image/webp");
    expect(result.usage.totalTokens).toBe(result.usage.inputTokens + result.usage.outputTokens);
  });
});

describe("DisabledAiClient", () => {
  it("reports disabled mode and throws AiDisabledError on any call", async () => {
    const client = new DisabledAiClient();
    expect(client.mode).toBe("disabled");
    expect(client.isEnabled()).toBe(false);
    await expect(client.improveText("texto")).rejects.toBeInstanceOf(AiDisabledError);
    await expect(client.describeImage(Buffer.from("x"), "image/png")).rejects.toBeInstanceOf(AiDisabledError);
  });
});
