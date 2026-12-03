import { useAiStore } from '@/store/zustand/ai.store'

export const useAi = () => {
  const aiStatus = useAiStore((s) => s.aiStatus)
  const isStatusLoading = useAiStore((s) => s.isStatusLoading)
  const improvedResult = useAiStore((s) => s.improvedResult)
  const descriptionResult = useAiStore((s) => s.descriptionResult)
  const lastAiUsage = useAiStore((s) => s.lastAiUsage)
  const accumulatedAiUsage = useAiStore((s) => s.accumulatedAiUsage)
  const lastAiMode = useAiStore((s) => s.lastAiMode)
  const loadingAction = useAiStore((s) => s.loadingAction)
  const hasError = useAiStore((s) => s.hasError)
  const errorMessage = useAiStore((s) => s.errorMessage)
  const fieldErrors = useAiStore((s) => s.fieldErrors)
  const aiFetchStatus = useAiStore((s) => s.aiFetchStatus)
  const aiImprove = useAiStore((s) => s.aiImprove)
  const aiDescribe = useAiStore((s) => s.aiDescribe)
  const aiReset = useAiStore((s) => s.aiReset)
  const aiClearError = useAiStore((s) => s.aiClearError)

  return {
    aiStatus,
    isStatusLoading,
    improvedResult,
    descriptionResult,
    lastAiUsage,
    accumulatedAiUsage,
    lastAiMode,
    loadingAction,
    hasError,
    errorMessage,
    fieldErrors,
    aiFetchStatus,
    aiImprove,
    aiDescribe,
    aiReset,
    aiClearError,
  }
}
