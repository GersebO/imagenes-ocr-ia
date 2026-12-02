import { AxiosError, AxiosHeaders } from 'axios'
import { useOcrStore } from '@/store/zustand/ocr.store'
import { api } from '@/utils/api'

const file = new File(['x'], 'captura.png', { type: 'image/png' })
const result = {
  text: 'Hola',
  imageWidth: 900,
  imageHeight: 260,
  resizedWidth: 900,
  resizedHeight: 260,
  imageTokens: 330,
  textTokens: 2,
  savingPercent: 99,
}
const success = { data: { success: true, data: result, error: null } }

describe('useOcrStore', () => {
  beforeEach(() => {
    useOcrStore.setState(useOcrStore.getInitialState(), true)
    vi.mocked(api.post).mockReset()
  })

  it('stores the result of a conversion', async () => {
    vi.mocked(api.post).mockResolvedValue(success)
    await expect(useOcrStore.getState().ocrConvert(file)).resolves.toBe(true)
    expect(useOcrStore.getState()).toMatchObject({ ocrResult: result, isLoading: false, hasError: false })
  })

  it('shows the message sent by the API and drops the previous result', async () => {
    useOcrStore.setState({ ocrResult: result })
    vi.mocked(api.post).mockRejectedValue(
      new AxiosError('failed', 'ERR', undefined, {}, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { success: false, data: null, error: 'No se pudo leer la imagen' },
      }),
    )
    await expect(useOcrStore.getState().ocrConvert(file)).resolves.toBe(false)
    expect(useOcrStore.getState()).toMatchObject({
      ocrResult: null,
      isLoading: false,
      hasError: true,
      errorMessage: 'No se pudo leer la imagen',
    })
  })

  it('keeps the field errors sent by the API', async () => {
    vi.mocked(api.post).mockRejectedValue(
      new AxiosError('failed', 'ERR', undefined, {}, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { success: false, data: null, error: 'Datos', details: [{ field: 'image', message: 'Falta' }] },
      }),
    )
    await useOcrStore.getState().ocrConvert(file)
    expect(useOcrStore.getState().fieldErrors).toEqual({ image: 'Falta' })
  })

  it('does not report a client timeout as a connection failure', async () => {
    vi.mocked(api.post).mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED', undefined, {}))
    await useOcrStore.getState().ocrConvert(file)
    expect(useOcrStore.getState().errorMessage).toBe('La conversión tardó demasiado. Prueba con una imagen más pequeña')
  })

  it('ignores a conversion while another one is running', async () => {
    let finish: (value: typeof success) => void = () => undefined
    vi.mocked(api.post).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const first = useOcrStore.getState().ocrConvert(file)
    await expect(useOcrStore.getState().ocrConvert(file)).resolves.toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)
    finish(success)
    await expect(first).resolves.toBe(true)
  })

  it('rejects an input without losing the current result, and clears the error', () => {
    useOcrStore.setState({ ocrResult: result })
    useOcrStore.getState().ocrReject('El portapapeles no contiene una imagen')
    expect(useOcrStore.getState()).toMatchObject({
      ocrResult: result,
      hasError: true,
      errorMessage: 'El portapapeles no contiene una imagen',
    })
    useOcrStore.getState().ocrClearError()
    expect(useOcrStore.getState()).toMatchObject({ hasError: false, errorMessage: '' })
  })
})
