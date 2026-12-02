// Rules: docs/specs/ocr-functional.md §4.4. Words are never corrected or rewritten.
const LINE_BREAKS = /\r\n|[\r\f\v\x85\p{Zl}\p{Zp}]/gu;
const CONTROL_CHARS = /[\x00-\x08\x0E-\x1F\x7F-\x9F]/g;

export function cleanText(raw: string): string {
  return raw
    .replace(LINE_BREAKS, "\n")
    .replace(CONTROL_CHARS, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
