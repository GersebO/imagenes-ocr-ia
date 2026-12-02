import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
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

  describe("when the language data cannot be loaded", () => {
    const originalPath = config.ocr.tessdataPath;
    const originalLimit = config.ocr.loadTimeoutMs;
    let directory: string;

    beforeEach(async () => {
      await terminate();
      directory = mkdtempSync(path.join(tmpdir(), "tessdata-"));
      config.ocr.tessdataPath = directory;
      config.ocr.loadTimeoutMs = 10_000;
    });

    afterEach(async () => {
      config.ocr.tessdataPath = originalPath;
      config.ocr.loadTimeoutMs = originalLimit;
      await terminate();
      rmSync(directory, { recursive: true, force: true });
    });

    it("fails to initialize when the data is missing, and works once it is back", async () => {
      await expect(initialize()).rejects.toBeInstanceOf(Error);
      expect(isReady()).toBe(false);
      config.ocr.tessdataPath = originalPath;
      await expect(recognize(fixture("english.png"))).resolves.toContain("lazy dog");
    });

    it("fails to initialize when the data is damaged", async () => {
      for (const language of ["spa", "eng"]) writeFileSync(path.join(directory, `${language}.traineddata.gz`), "damaged");
      await expect(initialize()).rejects.toBeInstanceOf(Error);
      expect(isReady()).toBe(false);
    });

    it("fails to initialize when the data decompresses but is not valid", async () => {
      for (const language of ["spa", "eng"]) {
        writeFileSync(path.join(directory, `${language}.traineddata.gz`), gzipSync("not language data"));
      }
      await expect(initialize()).rejects.toBeInstanceOf(Error);
      expect(isReady()).toBe(false);
    });

    it("does not block the queue: every conversion fails", async () => {
      const results = await Promise.allSettled([recognize(fixture("english.png")), recognize(fixture("english.png"))]);
      expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    });

    it("gives up when loading takes longer than the limit", async () => {
      config.ocr.tessdataPath = originalPath;
      config.ocr.loadTimeoutMs = 1;
      await expect(initialize()).rejects.toThrow("OCR engine did not load in time");
      expect(isReady()).toBe(false);
    });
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
