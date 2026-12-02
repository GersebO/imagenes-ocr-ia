// Port of the reference implementation for Claude image costs (high resolution tier).
// Source: platform.claude.com/docs/en/build-with-claude/vision-coordinates

// js-tiktoken ships a CommonJS build but only ESM type declarations, which a static import
// rejects under "module": "Node16". Loading it with require keeps the guide's tsconfig.
const { getEncoding } = require("js-tiktoken") as typeof import("js-tiktoken", {
  with: { "resolution-mode": "import" },
});

const PATCH_SIZE = 28;
export const MAX_EDGE = 2576;
export const MAX_TOKENS = 4784;

// Approximation: this is not Claude's tokenizer. The UI labels the figure as an estimate.
const encoding = getEncoding("cl100k_base");

export interface Dimensions {
  width: number;
  height: number;
}

export function countImageTokens(width: number, height: number): number {
  return Math.ceil(width / PATCH_SIZE) * Math.ceil(height / PATCH_SIZE);
}

/** Rounds ties to the nearest even number, like the reference implementation. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  if (value - floor !== 0.5) return Math.round(value);
  return floor % 2 === 0 ? floor : floor + 1;
}

export function resizedDimensions(
  width: number,
  height: number,
  maxEdge: number = MAX_EDGE,
  maxTokens: number = MAX_TOKENS,
): Dimensions {
  const fits = (w: number, h: number): boolean =>
    Math.ceil(w / PATCH_SIZE) * PATCH_SIZE <= maxEdge &&
    Math.ceil(h / PATCH_SIZE) * PATCH_SIZE <= maxEdge &&
    countImageTokens(w, h) <= maxTokens;

  if (fits(width, height)) return { width, height };

  if (height > width) {
    const swapped = resizedDimensions(height, width, maxEdge, maxTokens);
    return { width: swapped.height, height: swapped.width };
  }

  // Binary search on the long edge, keeping the aspect ratio
  const aspect = width / height;
  const shortSide = (long: number): number => Math.max(roundHalfEven(long / aspect), 1);
  let low = 1;
  let high = width;
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle, shortSide(middle))) low = middle;
    else high = middle;
  }
  return { width: low, height: shortSide(low) };
}

export function countTextTokens(text: string): number {
  // Special token markers found in a screenshot are counted as plain text
  return encoding.encode(text, [], []).length;
}

export function calculateSavingPercent(imageTokens: number, textTokens: number): number {
  return Math.round(((imageTokens - textTokens) / imageTokens) * 100);
}
