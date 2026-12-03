'use client'

import { useCallback, useEffect, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { type Step, Steps } from '@/components/ui/molecules/steps'
import { AiUsage } from '@/components/ui/organisms/ai-usage'
import { ImageDropzone } from '@/components/ui/organisms/image-dropzone'
import { OcrResult } from '@/components/ui/organisms/ocr-result'
import { TokenSavings } from '@/components/ui/organisms/token-savings'
import { Workspace } from '@/components/ui/templates/workspace'
import { useAi } from '@/store/hooks/useAi.hook'
import { useOcr } from '@/store/hooks/useOcr.hook'
import type { ResultVersion } from '@/store/interfaces/ai.interface'
import { selectImage } from '@/utils/imageFile'
import { toPlainText } from '@/utils/markdown'
import { isUnreadableText } from '@/utils/textQuality'

type AiAction = 'improve' | 'describe'

const VERSION_BY_ACTION: Record<AiAction, ResultVersion> = { improve: 'improved', describe: 'description' }

function buildSteps(hasImage: boolean, hasText: boolean, hasAi: boolean): Step[] {
  return [
    { id: 'upload', label: 'Subir imagen', hint: 'PNG, JPG o WEBP', status: hasImage ? 'done' : 'current' },
    {
      id: 'extract',
      label: 'Extraer texto',
      hint: 'Automático y en este equipo',
      status: hasText ? 'done' : hasImage ? 'current' : 'pending',
    },
    {
      id: 'ai',
      label: 'Mejorar o describir',
      hint: 'Opcional, con IA externa',
      status: hasAi ? 'done' : hasText ? 'current' : 'pending',
    },
  ]
}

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
  // Un archivo rechazado en el navegador no se reintenta: hay que elegir otro
  const [rejected, setRejected] = useState(false)
  const [lastAiAction, setLastAiAction] = useState<AiAction | null>(null)

  useEffect(() => {
    void aiFetchStatus()
  }, [aiFetchStatus])

  // Libera la URL temporal al reemplazar la imagen o salir de la pantalla
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview.url)
  }, [preview])

  const convert = useCallback(
    (file: File) => {
      setRejected(false)
      setActiveVersion('ocr')
      setCopyStatus('idle')
      ocrClearError()
      void ocrConvert(file)
    },
    [ocrConvert, ocrClearError],
  )

  const handleFiles = useCallback(
    (files: File[]) => {
      const selection = selectImage(files)
      setNotice(selection.notice)
      if (!selection.file) {
        if (selection.error) {
          setRejected(true)
          ocrReject(selection.error)
        }
        return
      }
      setCurrentFile(selection.file)
      setPreview({ url: URL.createObjectURL(selection.file), name: selection.file.name })
      // Solo una imagen nueva descarta las versiones y el consumo de IA (S-5); reintentar el OCR no
      setLastAiAction(null)
      aiReset()
      convert(selection.file)
    },
    [convert, ocrReject, aiReset],
  )

  const handleEmptyPaste = useCallback(() => {
    setNotice(null)
    setRejected(true)
    ocrReject('El portapapeles no contiene una imagen')
  }, [ocrReject])

  const handleSelectVersion = (version: ResultVersion) => {
    setActiveVersion(version)
    setCopyStatus('idle')
  }

  // Al terminar, bien o mal, se abre la pestaña de la acción para ver el resultado o el error
  const runAi = async (action: AiAction, request: () => Promise<boolean>) => {
    setLastAiAction(action)
    setCopyStatus('idle')
    await request()
    handleSelectVersion(VERSION_BY_ACTION[action])
  }

  const handleImprove = () => {
    // S-4: «Mejorar texto (IA externa)» parte siempre del texto del OCR
    if (!ocrResult?.text) return
    void runAi('improve', () => aiImprove(ocrResult.text, ocrResult.imageTokens))
  }

  const handleDescribe = () => {
    if (!currentFile) return
    void runAi('describe', () => aiDescribe(currentFile))
  }

  const aiRequest = (action: AiAction, canRun: boolean, onRun: () => void) => ({
    mode: aiStatus.mode,
    loading: loadingAction === action,
    busy: loadingAction !== null,
    canRun,
    error: aiHasError && lastAiAction === action ? aiErrorMessage : null,
    onRun,
  })

  const unreadable = ocrResult ? isUnreadableText(ocrResult.text) : false
  const activeAiResult =
    activeVersion === 'improved' ? improvedResult : activeVersion === 'description' ? descriptionResult : null
  // Una pestaña de IA aún sin contenido mantiene las cifras del OCR
  const savings = activeAiResult
    ? {
        imageTokens:
          (activeVersion === 'description' ? descriptionResult?.imageTokens : ocrResult?.imageTokens) ?? 0,
        textTokens: activeAiResult.textTokens,
        savingPercent: activeAiResult.savingPercent,
      }
    : ocrResult

  const activeText =
    activeVersion === 'ocr'
      ? ocrResult?.text
      : activeVersion === 'improved'
        ? improvedResult?.text
        : descriptionResult && toPlainText(descriptionResult.text)

  const handleCopy = async () => {
    if (!activeText) return
    try {
      await navigator.clipboard.writeText(activeText)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  const canRetry = !rejected && currentFile !== null
  // Aunque falle el OCR, la imagen cargada se puede describir (ocr-functional §4.9)
  const hasResultPanel = currentFile !== null && !isLoading

  return (
    <Workspace
      header={<Steps steps={buildSteps(preview !== null, ocrResult !== null, Boolean(improvedResult || descriptionResult))} />}
      source={
        <>
          <ImageDropzone
            preview={preview}
            loading={isLoading}
            disabled={loadingAction !== null}
            error={
              hasError ? { message: errorMessage, onRetry: canRetry ? () => convert(currentFile) : undefined } : null
            }
            onFiles={handleFiles}
            onEmptyPaste={handleEmptyPaste}
          />
          {notice && (
            <Alert variant="warning">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
        </>
      }
      result={
        hasResultPanel ? (
          <>
            <OcrResult
              activeVersion={activeVersion}
              onSelectVersion={handleSelectVersion}
              ocrText={ocrResult?.text ?? null}
              improvedText={improvedResult?.text ?? null}
              descriptionText={descriptionResult?.text ?? null}
              improve={aiRequest('improve', Boolean(ocrResult?.text), handleImprove)}
              describe={aiRequest('describe', currentFile !== null, handleDescribe)}
              unreadable={unreadable}
              aiOrigin={activeAiResult?.aiMode ?? null}
              copyStatus={copyStatus}
              onCopy={handleCopy}
            />
            {savings && (
              <TokenSavings
                imageTokens={savings.imageTokens}
                textTokens={savings.textTokens}
                savingPercent={savings.savingPercent}
                // Solo las cifras de una descripción ya generada no dependen del texto ilegible
                unreliable={unreadable && !(activeVersion === 'description' && descriptionResult)}
              />
            )}
            {lastAiUsage && accumulatedAiUsage && lastAiMode && (
              <AiUsage lastUsage={lastAiUsage} accumulatedUsage={accumulatedAiUsage} aiMode={lastAiMode} />
            )}
          </>
        ) : undefined
      }
    />
  )
}
