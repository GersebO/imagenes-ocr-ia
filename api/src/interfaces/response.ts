// CONTRATO DE API — sincronizar con:
//   src/utils/sendResponse.ts
//   front-ocr/src/store/interfaces/response.interface.ts
// Sin UserRole: la aplicación no tiene login (DV-02).
export interface FieldError {
  field: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: string | null;
  details?: FieldError[];
  requestId?: string;
}
