// CONTRATO DE API — sincronizar con: api/src/interfaces/response.ts (ApiResponse)
// Sin UserRole: la aplicación no tiene login (DV-02).
export interface IFieldError {
  field: string
  message: string
}

export interface IDataResponse<T = unknown> {
  success: boolean
  data: T | null
  error: string | null
  details?: IFieldError[]
  requestId?: string
}
