import { detectImageType } from "../../../src/utils/imageType";

const bytes = (...values: number[]) => Buffer.from(values);

describe("detectImageType", () => {
  it("detects PNG, JPEG and WEBP by their first bytes", () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("png");
    expect(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(detectImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "latin1"))).toBe("webp");
  });

  it("rejects other contents", () => {
    expect(detectImageType(Buffer.from("GIF89a"))).toBeNull();
    expect(detectImageType(Buffer.from("<svg></svg>"))).toBeNull();
    expect(detectImageType(Buffer.from("RIFF\0\0\0\0WAVE", "latin1"))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});
