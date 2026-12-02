import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import config from "../../../src/utils/config";
import { initialize, isReady, OcrTimeoutError, recognize, terminate } from "../../../src/engines/ocrEngine";

const fixtures = path.join(__dirname, "../../fixtures");
const fixture = (name: string) => readFileSync(path.join(fixtures, name));

describe("ocrEngine", () => {
  afterAll(async () => {
    await terminate();
  });

  it("is ready after initializing", async () => {
    await initialize();
    expect(isReady()).toBe(true);
  });

  it("reads Spanish text with accents and ñ", async () => {
    const text = await recognize(fixture("spanish.png"));
    expect(text).toContain("El niño pequeño comió piñata");
    expect(text).toContain("¿Cuántos años tiene la señora?");
    expect(text).toContain("La canción terminó mañana");
  });

  it("reads English text, also with concurrent requests", async () => {
    const [first, second] = await Promise.all([
      recognize(fixture("english.png")),
      recognize(fixture("english.png")),
    ]);
    expect(first).toContain("The quick brown fox jumps");
    expect(second).toContain("Optical character recognition");
  });

  it("rejects an unreadable image without crashing the process", async () => {
    await expect(recognize(Buffer.from("not an image"))).rejects.toBeDefined();
    await expect(recognize(fixture("english.png"))).resolves.toContain("lazy dog");
  });

  it("fails with a timeout error and recovers with a new worker", async () => {
    const original = config.ocr.timeoutMs;
    config.ocr.timeoutMs = 1;
    try {
      await expect(recognize(fixture("english.png"))).rejects.toBeInstanceOf(OcrTimeoutError);
    } finally {
      config.ocr.timeoutMs = original;
    }
    await expect(recognize(fixture("english.png"))).resolves.toContain("lazy dog");
  });

  it("converts with the network blocked", async () => {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      ["-r", path.join(fixtures, "block-network.cjs"), path.join(fixtures, "run-ocr-offline.cjs")],
      { cwd: path.join(__dirname, "../../.."), env: { ...process.env, NODE_ENV: "production" } },
    );
    const result = JSON.parse(stdout.slice(stdout.indexOf('{"text"')));
    expect(result.networkBlocked).toBe(true);
    expect(stderr).toContain("NETWORK_BLOCK_ACTIVE_IN_WORKER");
    expect(result.text).toContain("El niño pequeño");
  });
});
