import type { IOcrResult } from '@/store/interfaces/ocr.interface'
import type { IDataResponse } from '@/store/interfaces/response.interface'
import { api } from '@/utils/api'

// El OCR puede tardar hasta 60 s en la API
const CONVERT_TIMEOUT_MS = 90_000

export const ocrService = {
  convert: (file: File) => {
    const body = new FormData()
    body.append('image', file)
    return api.post<IDataResponse<IOcrResult>>('/ocr/convert', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: CONVERT_TIMEOUT_MS,
    })
  },
}
