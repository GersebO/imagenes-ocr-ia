// Sincronizar con: api/src/interfaces/ocr.ts
export interface IOcrResult {
  text: string
  imageWidth: number
  imageHeight: number
  resizedWidth: number
  resizedHeight: number
  imageTokens: number
  textTokens: number | null
  savingPercent: number | null
}
