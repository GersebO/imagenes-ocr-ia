// Sincronizar con: front-ocr/src/store/interfaces/ocr.interface.ts
export interface OcrResult {
  text: string; // limpio; "" si no se detectó texto
  imageWidth: number; // original, ya orientada
  imageHeight: number;
  resizedWidth: number; // dimensiones con las que Claude calcularía el costo
  resizedHeight: number;
  imageTokens: number; // estimado
  textTokens: number | null; // estimado; null si no hay texto
  savingPercent: number | null; // puede ser <= 0; null si no hay texto
}
