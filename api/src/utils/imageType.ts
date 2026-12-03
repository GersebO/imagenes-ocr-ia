import type { ImageMimeType } from "../interfaces/engines";

export type ImageType = "png" | "jpeg" | "webp";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);

const MIME_MAP: Record<ImageType, ImageMimeType> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/** Identifies the format from the file contents, never from its name or declared MIME type. */
export function detectImageType(buffer: Buffer): ImageType | null {
  if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return "png";
  if (buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) return "jpeg";
  if (buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP") {
    return "webp";
  }
  return null;
}

export function toImageMimeType(type: ImageType): ImageMimeType {
  return MIME_MAP[type];
}
