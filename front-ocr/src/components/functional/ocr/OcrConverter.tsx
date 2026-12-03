'use client'

import { useCallback, useEffect, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { AiActions } from '@/components/ui/organisms/ai-actions'
import { AiUsage } from '@/components/ui/organisms/ai-usage'
import { ImageDropzone } from '@/components/ui/organisms/image-dropzone'
import { OcrResult } from '@/components/ui/organisms/ocr-result'
import { TokenSavings } from '@/components/ui/organisms/token-savings'
import { useAi } from '@/store/hooks/useAi.hook'
import { useOcr } from '@/store/hooks/useOcr.hook'
import type { ResultVersion } from '@/store/interfaces/ai.interface'
import { selectImage } from '@/utils/imageFile'

export const OcrConverter: React.FC = () => {
  const { ocrResult, isLoading, hasError, errorMessage, ocrConvert, ocrReject, ocrClearError } = useOcr()
  const {
    aiStatus,
    improvedResult,
    descriptionResult,
    lastAiUsage,
    accumulatedAiUsage,
    lastAiMode,
    loadingAction,
    hasError: aiHasError,
    errorMessage: aiErrorMessage,
    aiFetchStatus,
    aiImprove,
    aiDescribe,
    aiReset,
  } = useAi()

  const [currentFile, setCurrentFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [activeVersion, setActiveVersion] = useState<ResultVersion>('ocr')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    void aiFetchStatus()
  }, [aiFetchStatus])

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
      setCurrentFile(selection.file)
      setPreview({ url: URL.createObjectURL(selection.file), name: selection.file.name })
      setActiveVersion('ocr')
      setCopyStatus('idle')
      ocrClearError()
      aiReset()
      void ocrConvert(selection.file)
    },
    [ocrConvert, ocrReject, ocrClearError, aiReset],
  )

  const handleEmptyPaste = useCallback(() => {
    setNotice(null)
    ocrReject('El portapapeles no contiene una imagen')
  }, [ocrReject])

  const handleImprove = async () => {
    // S-4: «Mejorar texto (IA externa)» parte siempre del texto del OCR
    if (!ocrResult?.text) return
    const ok = await aiImprove(ocrResult.text, ocrResult.imageTokens)
    if (ok) {
      setActiveVersion('improved')
      setCopyStatus('idle')
    }
  }

  const handleDescribe = async () => {
    if (!currentFile) return
    const ok = await aiDescribe(currentFile)
    if (ok) {
      setActiveVersion('description')
      setCopyStatus('idle')
    }
  }

  const handleSelectVersion = (version: ResultVersion) => {
    setActiveVersion(version)
    setCopyStatus('idle')
  }

  const availableVersions: ResultVersion[] = []
  if (ocrResult) availableVersions.push('ocr')
  if (improvedResult) availableVersions.push('improved')
  if (descriptionResult) availableVersions.push('description')

  const activeView = (() => {
    if (activeVersion === 'improved' && improvedResult && ocrResult) {
      return {
        text: improvedResult.text,
        imageTokens: ocrResult.imageTokens,
        textTokens: improvedResult.textTokens,
        savingPercent: improvedResult.savingPercent,
        aiOrigin: improvedResult.aiMode,
      }
    }
    if (activeVersion === 'description' && descriptionResult) {
      return {
        text: descriptionResult.text,
        imageTokens: descriptionResult.imageTokens,
        textTokens: descriptionResult.textTokens,
        savingPercent: descriptionResult.savingPercent,
        aiOrigin: descriptionResult.aiMode,
      }
    }
    if (ocrResult) {
      return {
        text: ocrResult.text,
        imageTokens: ocrResult.imageTokens,
        textTokens: ocrResult.textTokens,
        savingPercent: ocrResult.savingPercent,
        aiOrigin: null,
      }
    }
    return null
  })()

  const handleCopy = async () => {
    if (!activeView?.text) return
    try {
      await navigator.clipboard.writeText(activeView.text)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <>
      <ImageDropzone
        preview={preview}
        loading={isLoading}
        disabled={loadingAction !== null}
        onFiles={handleFiles}
        onEmptyPaste={handleEmptyPaste}
      />
      <AiActions
        aiMode={aiStatus.mode}
        canImprove={Boolean(ocrResult?.text)}
        canDescribe={Boolean(currentFile) && !isLoading}
        loadingAction={loadingAction}
        disabled={isLoading}
        onImprove={handleImprove}
        onDescribe={handleDescribe}
      />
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
      {aiHasError && (
        <Alert variant="destructive">
          <AlertDescription>{aiErrorMessage}</AlertDescription>
        </Alert>
      )}
      {activeView && (
        <>
          <TokenSavings
            imageTokens={activeView.imageTokens}
            textTokens={activeView.textTokens}
            savingPercent={activeView.savingPercent}
          />
          {lastAiUsage && accumulatedAiUsage && lastAiMode && (
            <AiUsage lastUsage={lastAiUsage} accumulatedUsage={accumulatedAiUsage} aiMode={lastAiMode} />
          )}
          <OcrResult
            text={activeView.text}
            copyStatus={copyStatus}
            onCopy={handleCopy}
            activeVersion={activeVersion}
            availableVersions={availableVersions}
            onSelectVersion={handleSelectVersion}
            aiOrigin={activeView.aiOrigin}
          />
        </>
      )}
    </>
  )
}
