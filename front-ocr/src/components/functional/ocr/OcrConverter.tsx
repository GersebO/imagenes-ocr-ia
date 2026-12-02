'use client'

import { useCallback, useEffect, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { ImageDropzone } from '@/components/ui/organisms/image-dropzone'
import { OcrResult } from '@/components/ui/organisms/ocr-result'
import { TokenSavings } from '@/components/ui/organisms/token-savings'
import { useOcr } from '@/store/hooks/useOcr.hook'
import { selectImage } from '@/utils/imageFile'

export const OcrConverter: React.FC = () => {
  const { ocrResult, isLoading, hasError, errorMessage, ocrConvert, ocrReject, ocrClearError } = useOcr()
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  // Libera la URL temporal al reemplazar la imagen o salir de la pantalla
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview.url)
  }, [preview])

  const handleFiles = useCallback(
    (files: File[]) => {
      const selection = selectImage(files)
      setNotice(selection.notice)
      if (!selection.file) {
        if (selection.error) ocrReject(selection.error)
        return
      }
      setPreview({ url: URL.createObjectURL(selection.file), name: selection.file.name })
      setCopyStatus('idle')
      ocrClearError()
      void ocrConvert(selection.file)
    },
    [ocrConvert, ocrReject, ocrClearError],
  )

  const handleEmptyPaste = useCallback(() => {
    setNotice(null)
    ocrReject('El portapapeles no contiene una imagen')
  }, [ocrReject])

  const handleCopy = async () => {
    if (!ocrResult) return
    try {
      await navigator.clipboard.writeText(ocrResult.text)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <>
      <ImageDropzone preview={preview} loading={isLoading} onFiles={handleFiles} onEmptyPaste={handleEmptyPaste} />
      {notice && (
        <Alert variant="warning">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {hasError && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      {ocrResult && (
        <>
          <TokenSavings
            imageTokens={ocrResult.imageTokens}
            textTokens={ocrResult.textTokens}
            savingPercent={ocrResult.savingPercent}
          />
          <OcrResult text={ocrResult.text} copyStatus={copyStatus} onCopy={handleCopy} />
        </>
      )}
    </>
  )
}
