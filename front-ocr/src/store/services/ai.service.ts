import type { IAiDescribeResult, IAiImproveResult, IAiStatus } from '@/store/interfaces/ai.interface'
import type { IDataResponse } from '@/store/interfaces/response.interface'
import { api } from '@/utils/api'

// Las llamadas síncronas a MiniMax pueden tardar hasta 60 s en la API (DV-18)
const AI_TIMEOUT_MS = 90_000

export const aiService = {
  getStatus: () => api.get<IDataResponse<IAiStatus>>('/ai/status'),

  improve: (text: string, imageTokens: number) =>
    api.post<IDataResponse<IAiImproveResult>>(
      '/ai/improve',
      { text, imageTokens },
      { timeout: AI_TIMEOUT_MS },
    ),

  describe: (file: File) => {
    const body = new FormData()
    body.append('image', file)
    return api.post<IDataResponse<IAiDescribeResult>>('/ai/describe', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: AI_TIMEOUT_MS,
    })
  },
}
