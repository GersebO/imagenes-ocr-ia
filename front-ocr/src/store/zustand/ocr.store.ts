import axios from 'axios'
import { create } from 'zustand'
import type { IOcrResult } from '@/store/interfaces/ocr.interface'
import { ocrService } from '@/store/services/ocr.service'
import { parseApiError } from '@/utils/apiError'

interface OcrState {
  // State
  ocrResult: IOcrResult | null
  isLoading: boolean
  hasError: boolean
  errorMessage: string
  fieldErrors: Record<string, string>

  // Actions
  ocrConvert: (file: File) => Promise<boolean>
  ocrReject: (message: string) => void // Rechazo local, sin llamada HTTP
  ocrClearError: () => void
}

const NO_ERROR = { hasError: false, errorMessage: '', fieldErrors: {} }

const TIMEOUT_MESSAGE = 'La conversión tardó demasiado. Prueba con una imagen más pequeña'

// Las conversiones se encolan en la API: agotar el tiempo del cliente no significa que no haya conexión
function parseConvertError(err: unknown) {
  if (axios.isAxiosError(err) && err.code === 'ECONNABORTED' && !err.response) {
    return { message: TIMEOUT_MESSAGE, fieldErrors: {} }
  }
  return parseApiError(err, 'No se pudo procesar la imagen. Inténtalo nuevamente')
}

export const useOcrStore = create<OcrState>((set, get) => ({
  ocrResult: null,
  isLoading: false,
  ...NO_ERROR,

  ocrConvert: async (file) => {
    if (get().isLoading) return false
    set({ ocrResult: null, isLoading: true, ...NO_ERROR })
    try {
      const { data: response } = await ocrService.convert(file)
      set({ ocrResult: response.data, isLoading: false })
      return true
    } catch (err: unknown) {
      const { message, fieldErrors } = parseConvertError(err)
      set({ isLoading: false, hasError: true, errorMessage: message, fieldErrors })
      return false
    }
  },

  ocrReject: (message) => set({ hasError: true, errorMessage: message, fieldErrors: {} }),

  ocrClearError: () => set(NO_ERROR),
}))
