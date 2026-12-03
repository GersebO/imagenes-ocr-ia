import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { prepare, prepareForAi, readMetadata } from "../../../src/engines/imageProcessor";
import { recognize, terminate } from "../../../src/engines/ocrEngine";

const fixture = (name: string) => readFileSync(path.join(__dirname, "../../fixtures", name));

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "white" } }).png().toBuffer();

describe("imageProcessor", () => {
  afterAll(async () => {
    await terminate();
  });

  it("reports the dimensions already oriented by EXIF", async () => {
    await expect(readMetadata(fixture("rotated.jpg"))).resolves.toEqual({ width: 900, height: 260 });
  });

  it("turns an EXIF-rotated image upright so it can be read", async () => {
    const source = fixture("rotated.jpg");
    const prepared = await prepare(source, await readMetadata(source));
    const { width, height } = await sharp(prepared).metadata();
    expect({ width, height }).toEqual({ width: 900, height: 260 });
    await expect(recognize(prepared)).resolves.toContain("The quick brown fox jumps");
  });

  it("paints transparency white", async () => {
    const transparent = await sharp({
      create: { width: 10, height: 10, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();
    const prepared = await prepare(transparent, { width: 10, height: 10 });
    const pixels = await sharp(prepared).raw().toBuffer();
    expect(pixels[0]).toBe(255);
  });

  it("reduces only images above 12 megapixels, keeping the proportion", async () => {
    const prepared = await prepare(await solid(5000, 3000), { width: 5000, height: 3000 });
    const { width = 0, height = 0 } = await sharp(prepared).metadata();
    expect(width).toBeLessThan(5000);
    expect(width * height).toBeLessThanOrEqual(12_000_000);
    expect(width / height).toBeCloseTo(5 / 3, 2);
  });

  it("keeps smaller images at their size", async () => {
    const prepared = await prepare(await solid(4000, 3000), { width: 4000, height: 3000 });
    await expect(sharp(prepared).metadata()).resolves.toMatchObject({ width: 4000, height: 3000 });
  });

  it("fails on a damaged file", async () => {
    const damaged = Buffer.concat([fixture("english.png").subarray(0, 40), Buffer.from("broken")]);
    await expect(prepare(damaged, { width: 900, height: 260 })).rejects.toBeDefined();
  });

  it("prepares an image for AI preserving color and downscaling only above AI_MAX_IMAGE_EDGE", async () => {
    const colorful = await sharp({
      create: { width: 3000, height: 1500, channels: 3, background: { r: 220, g: 40, b: 20 } },
    })
      .png()
      .toBuffer();

    const { buffer, mediaType } = await prepareForAi(colorful, { width: 3000, height: 1500 }, "png");
    expect(mediaType).toBe("image/png");
    const meta = await sharp(buffer).metadata();
    expect(meta.width).toBe(2048);
    expect(meta.height).toBe(1024);
    expect(meta.channels).toBeGreaterThanOrEqual(3);
  });
});
