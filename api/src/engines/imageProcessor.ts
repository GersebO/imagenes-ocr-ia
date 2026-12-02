// Única capa (junto con ocrEngine) que usa librerías de procesamiento (DV-04). Todo en memoria.
import sharp from "sharp";
import config from "../utils/config";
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
