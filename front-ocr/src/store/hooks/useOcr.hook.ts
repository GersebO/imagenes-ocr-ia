import { useOcrStore } from '@/store/zustand/ocr.store'

export const useOcr = () => {
  const ocrResult = useOcrStore((s) => s.ocrResult)
  const isLoading = useOcrStore((s) => s.isLoading)
  const hasError = useOcrStore((s) => s.hasError)
  const errorMessage = useOcrStore((s) => s.errorMessage)
  const fieldErrors = useOcrStore((s) => s.fieldErrors)
  const ocrConvert = useOcrStore((s) => s.ocrConvert)
  const ocrReject = useOcrStore((s) => s.ocrReject)
  const ocrClearError = useOcrStore((s) => s.ocrClearError)

  return { ocrResult, isLoading, hasError, errorMessage, fieldErrors, ocrConvert, ocrReject, ocrClearError }
}
