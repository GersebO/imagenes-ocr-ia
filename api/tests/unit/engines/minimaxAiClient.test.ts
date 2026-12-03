import { describe, expect, it, vi } from "vitest";
import {
  DESCRIBE_SYSTEM_PROMPT,
  IMPROVE_SYSTEM_PROMPT,
  MiniMaxAiClient,
} from "../../../src/engines/minimaxAiClient";
import { AiProviderError, AiTimeoutError } from "../../../src/interfaces/engines";

function makeClient(fetchImpl: typeof fetch, timeoutMs = 5000) {
  return new MiniMaxAiClient({
    apiKey: "secret-test-key",
    model: "MiniMax-M3.1-Flash",
    baseUrl: "https://api.minimax.io/anthropic",
    timeoutMs,
    maxOutputTokens: 2048,
    fetchImpl,
  });
}

describe("MiniMaxAiClient", () => {
  it("sends Anthropic-compatible headers, data-only prompt without tools, ignores thinking blocks and parses usage", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    const fakeFetch: typeof fetch = vi.fn(async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(
        JSON.stringify({
          content: [
            { type: "thinking", thinking: "Internal reasoning not returned to user" },
            { type: "text", text: "## Título\n\nTexto ordenado" },
          ],
          usage: { input_tokens: 120, output_tokens: 45 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const client = makeClient(fakeFetch);
    expect(client.mode).toBe("live");
    expect(client.isEnabled()).toBe(true);

    const result = await client.improveText("Título\nTexto ordenado");

    expect(capturedUrl).toBe("https://api.minimax.io/anthropic/v1/messages");
    expect(capturedInit?.method).toBe("POST");
    expect(capturedInit?.headers).toEqual({
      Authorization: "Bearer secret-test-key",
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01",
    });

    const payload = JSON.parse(String(capturedInit?.body));
    expect(payload.model).toBe("MiniMax-M3.1-Flash");
    expect(payload.system).toBe(IMPROVE_SYSTEM_PROMPT);
    expect(payload.tools).toBeUndefined();
    expect(payload.tool_choice).toBeUndefined();
    expect(payload.messages[0].content[0].text).toContain("<ocr_text>\nTítulo\nTexto ordenado\n</ocr_text>");

    expect(result).toEqual({
      text: "## Título\n\nTexto ordenado",
      usage: { inputTokens: 120, outputTokens: 45, totalTokens: 165 },
    });
  });

  it("sends Anthropic native base64 image block without tools for describeImage", async () => {
    let capturedBody: Record<string, unknown> = {};
    const fakeFetch: typeof fetch = vi.fn(async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Gráfico de barras con tres columnas." }],
          usage: { input_tokens: 800, output_tokens: 30 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const client = makeClient(fakeFetch);
    const buffer = Buffer.from("fake-image-bytes");
    const result = await client.describeImage(buffer, "image/png");

    expect(capturedBody.system).toBe(DESCRIBE_SYSTEM_PROMPT);
    expect(capturedBody.tools).toBeUndefined();
    const messages = capturedBody.messages as Array<{ content: Array<Record<string, unknown>> }>;
    expect(messages[0].content[0]).toEqual({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/png",
        data: buffer.toString("base64"),
      },
    });
    expect(result).toEqual({
      text: "Gráfico de barras con tres columnas.",
      usage: { inputTokens: 800, outputTokens: 30, totalTokens: 830 },
    });
  });

  it("throws AiProviderError on non-OK HTTP status, empty text or invalid usage", async () => {
    const httpErrorClient = makeClient(vi.fn(async () => new Response("upstream error", { status: 500 })));
    await expect(httpErrorClient.improveText("hola")).rejects.toBeInstanceOf(AiProviderError);

    const emptyTextClient = makeClient(
      vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "thinking", thinking: "x" }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 })),
    );
    await expect(emptyTextClient.improveText("hola")).rejects.toBeInstanceOf(AiProviderError);

    const invalidUsageClient = makeClient(
      vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: "ok" }], usage: {} }), { status: 200 })),
    );
    await expect(invalidUsageClient.improveText("hola")).rejects.toBeInstanceOf(AiProviderError);
  });

  it("throws AiTimeoutError when request is aborted by timeout", async () => {
    const slowFetch: typeof fetch = vi.fn(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        }),
    );

    const client = makeClient(slowFetch, 15);
    await expect(client.improveText("hola")).rejects.toBeInstanceOf(AiTimeoutError);
  });

  it("uses a low temperature and asks for standard Spanish without code fences (OCR-003)", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fakeFetch: typeof fetch = vi.fn(async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({ content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1, output_tokens: 1 } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const client = makeClient(fakeFetch);
    await client.improveText("texto");
    await client.describeImage(Buffer.from("x"), "image/png");

    expect(bodies.map((body) => body.temperature)).toEqual([0.2, 0.2]);
    expect(IMPROVE_SYSTEM_PROMPT).toContain("NO envuelvas la respuesta en un bloque de código");
    expect(DESCRIBE_SYSTEM_PROMPT).toContain("únicamente en español estándar");
    expect(DESCRIBE_SYSTEM_PROMPT).toContain("No inventes palabras");
  });
});
