import axios from 'axios'
import { create } from 'zustand'
import type { IAiDescribeResult, IAiImproveResult, IAiStatus, IAiUsage } from '@/store/interfaces/ai.interface'
import { aiService } from '@/store/services/ai.service'
import { parseApiError } from '@/utils/apiError'

interface AiState {
  // State
  aiStatus: IAiStatus
  isStatusLoading: boolean
  improvedResult: IAiImproveResult | null
  descriptionResult: IAiDescribeResult | null
  lastAiUsage: IAiUsage | null
  accumulatedAiUsage: IAiUsage | null
  lastAiMode: 'live' | 'mock' | null
  loadingAction: 'improve' | 'describe' | null
  hasError: boolean
  errorMessage: string
  fieldErrors: Record<string, string>

  // Actions
  aiFetchStatus: () => Promise<void>
  aiImprove: (text: string, imageTokens: number) => Promise<boolean>
  aiDescribe: (file: File) => Promise<boolean>
  aiReset: () => void
  aiClearError: () => void
}

const DEFAULT_STATUS: IAiStatus = { enabled: false, mode: 'disabled' }
const NO_ERROR = { hasError: false, errorMessage: '', fieldErrors: {} }
const AI_TIMEOUT_MESSAGE = 'La solicitud de IA tardó demasiado. Se conserva el resultado del OCR'
const AI_FAILURE_MESSAGE = 'No se pudo completar la solicitud de IA. Se conserva el resultado del OCR'

function parseAiError(err: unknown) {
  if (axios.isAxiosError(err) && err.code === 'ECONNABORTED' && !err.response) {
    return { message: AI_TIMEOUT_MESSAGE, fieldErrors: {} }
  }
  return parseApiError(err, AI_FAILURE_MESSAGE)
}

function addUsage(current: IAiUsage | null, next: IAiUsage): IAiUsage {
  if (!current) return { ...next }
  return {
    inputTokens: current.inputTokens + next.inputTokens,
    outputTokens: current.outputTokens + next.outputTokens,
    totalTokens: current.totalTokens + next.totalTokens,
  }
}

export const useAiStore = create<AiState>((set, get) => ({
  aiStatus: DEFAULT_STATUS,
  isStatusLoading: false,
  improvedResult: null,
  descriptionResult: null,
  lastAiUsage: null,
  accumulatedAiUsage: null,
  lastAiMode: null,
  loadingAction: null,
  ...NO_ERROR,

  aiFetchStatus: async () => {
    set({ isStatusLoading: true })
    try {
      const { data: response } = await aiService.getStatus()
      set({ aiStatus: response.data ?? DEFAULT_STATUS, isStatusLoading: false })
    } catch {
      // Si falla la consulta de estado, la IA queda deshabilitada sin bloquear el OCR local (RQ-14)
      set({ aiStatus: DEFAULT_STATUS, isStatusLoading: false })
    }
  },

  aiImprove: async (text, imageTokens) => {
    if (get().loadingAction !== null) return false
    set({ loadingAction: 'improve', ...NO_ERROR })
    try {
      const { data: response } = await aiService.improve(text, imageTokens)
      const data = response.data
      if (!data) {
        set({ loadingAction: null, hasError: true, errorMessage: AI_FAILURE_MESSAGE, fieldErrors: {} })
        return false
      }
      set((state) => ({
        improvedResult: data,
        lastAiUsage: data.aiUsage,
        accumulatedAiUsage: addUsage(state.accumulatedAiUsage, data.aiUsage),
        lastAiMode: data.aiMode,
        loadingAction: null,
      }))
      return true
    } catch (err: unknown) {
      const { message, fieldErrors } = parseAiError(err)
      set({ loadingAction: null, hasError: true, errorMessage: message, fieldErrors })
      return false
    }
  },

  aiDescribe: async (file) => {
    if (get().loadingAction !== null) return false
    set({ loadingAction: 'describe', ...NO_ERROR })
    try {
      const { data: response } = await aiService.describe(file)
      const data = response.data
      if (!data) {
        set({ loadingAction: null, hasError: true, errorMessage: AI_FAILURE_MESSAGE, fieldErrors: {} })
        return false
      }
      set((state) => ({
        descriptionResult: data,
        lastAiUsage: data.aiUsage,
        accumulatedAiUsage: addUsage(state.accumulatedAiUsage, data.aiUsage),
        lastAiMode: data.aiMode,
        loadingAction: null,
      }))
      return true
    } catch (err: unknown) {
      const { message, fieldErrors } = parseAiError(err)
      set({ loadingAction: null, hasError: true, errorMessage: message, fieldErrors })
      return false
    }
  },

  aiReset: () =>
    set({
      improvedResult: null,
      descriptionResult: null,
      lastAiUsage: null,
      accumulatedAiUsage: null,
      lastAiMode: null,
      loadingAction: null,
      ...NO_ERROR,
    }),

  aiClearError: () => set(NO_ERROR),
}))
