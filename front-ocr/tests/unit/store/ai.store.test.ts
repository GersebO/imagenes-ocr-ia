import { AxiosError, AxiosHeaders } from 'axios'
import { useAiStore } from '@/store/zustand/ai.store'
import { api } from '@/utils/api'

const file = new File(['x'], 'grafico.png', { type: 'image/png' })

const improveData = {
  text: '## Título\n\nTexto mejorado',
  textTokens: 120,
  savingPercent: 94,
  aiUsage: { inputTokens: 200, outputTokens: 80, totalTokens: 280 },
  aiMode: 'mock' as const,
}

const describeData = {
  text: 'Descripción del gráfico en español',
  imageWidth: 1500,
  imageHeight: 1000,
  resizedWidth: 1500,
  resizedHeight: 1000,
  imageTokens: 1944,
  textTokens: 60,
  savingPercent: 97,
  aiUsage: { inputTokens: 500, outputTokens: 100, totalTokens: 600 },
  aiMode: 'live' as const,
}

describe('useAiStore', () => {
  beforeEach(() => {
    useAiStore.setState(useAiStore.getInitialState(), true)
    vi.mocked(api.get).mockReset()
    vi.mocked(api.post).mockReset()
  })

  it('loads AI status and falls back to disabled if status endpoint fails (CA-14)', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { enabled: true, mode: 'mock' }, error: null },
    })
    await useAiStore.getState().aiFetchStatus()
    expect(useAiStore.getState().aiStatus).toEqual({ enabled: true, mode: 'mock' })

    vi.mocked(api.get).mockRejectedValueOnce(new Error('network'))
    await useAiStore.getState().aiFetchStatus()
    expect(useAiStore.getState().aiStatus).toEqual({ enabled: false, mode: 'disabled' })
  })

  it('stores improved and described results independently and accumulates AI usage per image (CA-15, CA-16, CA-17)', async () => {
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: { success: true, data: improveData, error: null } })
      .mockResolvedValueOnce({ data: { success: true, data: describeData, error: null } })

    await expect(useAiStore.getState().aiImprove('Texto OCR', 1944)).resolves.toBe(true)
    expect(useAiStore.getState()).toMatchObject({
      improvedResult: improveData,
      lastAiUsage: improveData.aiUsage,
      accumulatedAiUsage: improveData.aiUsage,
      lastAiMode: 'mock',
      loadingAction: null,
    })

    await expect(useAiStore.getState().aiDescribe(file)).resolves.toBe(true)
    expect(useAiStore.getState()).toMatchObject({
      improvedResult: improveData,
      descriptionResult: describeData,
      lastAiUsage: describeData.aiUsage,
      accumulatedAiUsage: { inputTokens: 700, outputTokens: 180, totalTokens: 880 },
      lastAiMode: 'live',
      loadingAction: null,
    })

    useAiStore.getState().aiReset()
    expect(useAiStore.getState()).toMatchObject({
      improvedResult: null,
      descriptionResult: null,
      lastAiUsage: null,
      accumulatedAiUsage: null,
      lastAiMode: null,
    })
  })

  it('preserves existing results and shows backend error or timeout on AI failure (CA-18)', async () => {
    useAiStore.setState({ improvedResult: improveData })
    vi.mocked(api.post).mockRejectedValueOnce(
      new AxiosError('failed', 'ERR', undefined, {}, {
        status: 502,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { success: false, data: null, error: 'No se pudo completar la solicitud de IA. Se conserva el resultado del OCR' },
      }),
    )

    await expect(useAiStore.getState().aiDescribe(file)).resolves.toBe(false)
    expect(useAiStore.getState()).toMatchObject({
      improvedResult: improveData,
      hasError: true,
      errorMessage: 'No se pudo completar la solicitud de IA. Se conserva el resultado del OCR',
      loadingAction: null,
    })

    vi.mocked(api.post).mockRejectedValueOnce(new AxiosError('timeout', 'ECONNABORTED', undefined, {}))
    await expect(useAiStore.getState().aiImprove('hola', 100)).resolves.toBe(false)
    expect(useAiStore.getState().errorMessage).toBe('La solicitud de IA tardó demasiado. Se conserva el resultado del OCR')

    useAiStore.getState().aiClearError()
    expect(useAiStore.getState().hasError).toBe(false)
  })

  it('keeps fieldErrors returned by validation errors (400 with details)', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(
      new AxiosError('invalid', 'ERR', undefined, {}, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          success: false,
          data: null,
          error: 'Datos de entrada inválidos',
          details: [{ field: 'text', message: 'El texto no puede estar vacío' }],
        },
      }),
    )

    await expect(useAiStore.getState().aiImprove('', 100)).resolves.toBe(false)
    expect(useAiStore.getState().fieldErrors).toEqual({ text: 'El texto no puede estar vacío' })
  })

  it('ignores concurrent AI requests while one is already in flight', async () => {
    let finish: (value: unknown) => void = () => undefined
    vi.mocked(api.post).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))

    const first = useAiStore.getState().aiImprove('Texto', 1000)
    await expect(useAiStore.getState().aiDescribe(file)).resolves.toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    finish({ data: { success: true, data: improveData, error: null } })
    await expect(first).resolves.toBe(true)
  })
})
