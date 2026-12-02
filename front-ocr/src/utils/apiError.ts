import axios from 'axios'
import type { IDataResponse } from '@/store/interfaces/response.interface'

export interface IParsedApiError {
  message: string
  fieldErrors: Record<string, string>
}

export function parseApiError(err: unknown, fallback = 'Ocurrió un error inesperado'): IParsedApiError {
  if (axios.isAxiosError<IDataResponse<unknown>>(err)) {
    const body = err.response?.data

    // Error con respuesta de la API: usar su mensaje (ya está escrito para el usuario)
    if (body?.error) {
      const fieldErrors = Object.fromEntries((body.details ?? []).map((detail) => [detail.field, detail.message]))
      return { message: body.error, fieldErrors }
    }

    // Sin respuesta: la API no está disponible o hay un problema de red / CORS
    if (!err.response) {
      return { message: 'No se pudo conectar con el servidor', fieldErrors: {} }
    }
  }

  return { message: fallback, fieldErrors: {} }
}
