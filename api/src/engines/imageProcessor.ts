// Única capa (junto con tesseractOcrEngine) que usa librerías de procesamiento (DV-04). Todo en memoria.
import sharp from "sharp";
import type { ImageMimeType } from "../interfaces/engines";
import config from "../utils/config";
import type { ImageType } from "../utils/imageType";
import { toImageMimeType } from "../utils/imageType";
import type { Dimensions } from "../utils/tokens";

/** Reads only the header. Returns the dimensions as displayed, after applying the EXIF orientation. */
export async function readMetadata(image: Buffer): Promise<Dimensions> {
  // The pixel limit is checked by the service, which needs the dimensions to report it
  const { width, height, orientation = 1 } = await sharp(image, { limitInputPixels: false }).metadata();
  if (!width || !height) throw new Error("Image without dimensions");
  // Orientations 5 to 8 rotate the image 90 degrees
  return orientation >= 5 ? { width: height, height: width } : { width, height };
}

/** Prepares a copy of the image for OCR: upright, on white, grayscale and with normalized contrast. */
export async function prepare(image: Buffer, size: Dimensions): Promise<Buffer> {
  const pipeline = sharp(image, { limitInputPixels: config.ocr.maxImagePixels })
    .autoOrient()
    .flatten({ background: "#ffffff" })
    .grayscale()
    .normalise();

  // Reduced by area, so very tall screenshots are not destroyed
  const area = size.width * size.height;
  if (area > config.ocr.maxOcrPixels) {
    pipeline.resize({ width: Math.floor(size.width * Math.sqrt(config.ocr.maxOcrPixels / area)) });
  }

  return pipeline.png().toBuffer();
}

/**
 * Prepares a copy of the image for AI vision description (RQ-13, S-2):
 * corrects EXIF orientation, preserves color, and downscales proportionally if the longest edge
 * exceeds AI_MAX_IMAGE_EDGE (never enlarges).
 */
export async function prepareForAi(
  image: Buffer,
  size: Dimensions,
  type: ImageType,
): Promise<{ buffer: Buffer; mediaType: ImageMimeType }> {
  const maxEdge = config.ai.maxImageEdge;
  const pipeline = sharp(image, { limitInputPixels: config.ocr.maxImagePixels }).autoOrient();

  if (Math.max(size.width, size.height) > maxEdge) {
    pipeline.resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  let buffer: Buffer;
  if (type === "jpeg") {
    buffer = await pipeline.flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer();
  } else if (type === "webp") {
    buffer = await pipeline.webp({ quality: 85 }).toBuffer();
  } else {
    buffer = await pipeline.png().toBuffer();
  }

  return { buffer, mediaType: toImageMimeType(type) };
}
