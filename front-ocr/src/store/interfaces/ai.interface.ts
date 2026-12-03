// Sincronizar con: api/src/interfaces/ai.ts
export type AiMode = 'live' | 'mock' | 'disabled'

export type ResultVersion = 'ocr' | 'improved' | 'description'

export interface IAiStatus {
  enabled: boolean
  mode: AiMode
}

export interface IAiUsage {
  inputTokens: number
  outputTokens: number
  totalTokens: number
}

export interface IAiImproveResult {
  text: string
  textTokens: number
  savingPercent: number
  aiUsage: IAiUsage
  aiMode: 'live' | 'mock'
}

export interface IAiDescribeResult {
  text: string
  imageWidth: number
  imageHeight: number
  resizedWidth: number
  resizedHeight: number
  imageTokens: number
  textTokens: number
  savingPercent: number
  aiUsage: IAiUsage
  aiMode: 'live' | 'mock'
}
