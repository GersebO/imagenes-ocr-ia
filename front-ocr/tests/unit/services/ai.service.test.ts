import { aiService } from '@/store/services/ai.service'
import { api } from '@/utils/api'

describe('aiService', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset()
    vi.mocked(api.post).mockReset()
  })

  it('fetches AI status from /ai/status', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: { enabled: true, mode: 'mock' }, error: null } })
    await aiService.getStatus()
    expect(api.get).toHaveBeenCalledWith('/ai/status')
  })

  it('sends text and imageTokens to /ai/improve with 90s timeout', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { success: true, data: null, error: null } })
    await aiService.improve('Texto OCR', 1944)
    expect(api.post).toHaveBeenCalledWith('/ai/improve', { text: 'Texto OCR', imageTokens: 1944 }, { timeout: 90_000 })
  })

  it('sends multipart image to /ai/describe with 90s timeout', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { success: true, data: null, error: null } })
    const file = new File(['x'], 'grafico.png', { type: 'image/png' })
    await aiService.describe(file)
    expect(api.post).toHaveBeenCalledWith(
      '/ai/describe',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 90_000 },
    )
    const sentForm = vi.mocked(api.post).mock.calls[0][1] as FormData
    expect(sentForm.get('image')).toBe(file)
  })
})
