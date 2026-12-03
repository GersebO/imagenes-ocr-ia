import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { OcrConverter } from '@/components/functional/ocr/OcrConverter'
import { useAiStore } from '@/store/zustand/ai.store'
import { useOcrStore } from '@/store/zustand/ocr.store'
import { api } from '@/utils/api'

const result = {
  text: 'Línea uno\n\nLínea dos',
  imageWidth: 1500,
  imageHeight: 1000,
  resizedWidth: 1500,
  resizedHeight: 1000,
  imageTokens: 1944,
  textTokens: 590,
  savingPercent: 70,
}

const improvedResult = {
  text: '## Línea uno\n\nLínea dos',
  textTokens: 560,
  savingPercent: 71,
  aiUsage: { inputTokens: 120, outputTokens: 80, totalTokens: 200 },
  aiMode: 'live' as const,
}

const describedResult = {
  text: 'Gráfico de barras de ventas trimestrales.',
  imageWidth: 1500,
  imageHeight: 1000,
  resizedWidth: 1500,
  resizedHeight: 1000,
  imageTokens: 1944,
  textTokens: 45,
  savingPercent: 98,
  aiUsage: { inputTokens: 400, outputTokens: 60, totalTokens: 460 },
  aiMode: 'live' as const,
}

const png = (name = 'captura.png') => new File(['x'], name, { type: 'image/png' })

async function setup() {
  // applyAccept: false permite probar el rechazo propio de formatos
  const user = userEvent.setup({ applyAccept: false })
  const view = render(<OcrConverter />)
  await waitFor(() => expect(api.get).toHaveBeenCalledWith('/ai/status'))
  const upload = (...files: File[]) => user.upload(screen.getByLabelText('Archivo de imagen'), files)
  return { user, upload, view }
}

describe('OcrConverter', () => {
  const createObjectURL = vi.fn(() => 'blob:preview')
  const revokeObjectURL = vi.fn()

  beforeEach(() => {
    useOcrStore.setState(useOcrStore.getInitialState(), true)
    useAiStore.setState(useAiStore.getInitialState(), true)
    vi.mocked(api.get)
      .mockReset()
      .mockResolvedValue({ data: { success: true, data: { enabled: false, mode: 'disabled' }, error: null } })
    vi.mocked(api.post).mockReset().mockResolvedValue({ data: { success: true, data: result, error: null } })
    createObjectURL.mockClear()
    revokeObjectURL.mockClear()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
  })

  it('converts the selected image and shows text and savings', async () => {
    const { upload } = await setup()
    await upload(png())
    expect(await screen.findByRole('textbox', { name: 'Texto extraído' })).toHaveValue(result.text)
    expect(screen.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('70 %')
    expect(screen.getByRole('img', { name: 'Vista previa de captura.png' })).toBeInTheDocument()
  })

  it('copies exactly the shown text and confirms it', async () => {
    const { user, upload } = await setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await upload(png())
    await user.click(await screen.findByRole('button', { name: 'Copiar texto' }))
    expect(writeText).toHaveBeenCalledWith(result.text)
    expect(await screen.findByText('Texto copiado')).toBeInTheDocument()
  })

  it('reports when the browser does not allow copying', async () => {
    const { user, upload } = await setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    await upload(png())
    await user.click(await screen.findByRole('button', { name: 'Copiar texto' }))
    expect(
      await screen.findByText('No se pudo copiar. Selecciona el texto y cópialo manualmente'),
    ).toBeInTheDocument()
  })

  it('does not send a file with another format', async () => {
    const { upload } = await setup()
    await upload(new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Formato no admitido. Usa PNG, JPG o WEBP')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('converts the first image and warns when several are chosen', async () => {
    const { upload } = await setup()
    await upload(png('uno.png'), png('dos.png'))
    expect(await screen.findByText('Solo se procesa una imagen por vez')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('reports a paste without an image and keeps the result', async () => {
    const { user, upload } = await setup()
    await upload(png())
    await screen.findByRole('textbox', { name: 'Texto extraído' })
    await user.paste('solo texto')
    expect(await screen.findByText('El portapapeles no contiene una imagen')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Texto extraído' })).toHaveValue(result.text)
  })

  it('releases the preview URL', async () => {
    const { upload, view } = await setup()
    await upload(png())
    await waitFor(() => expect(createObjectURL).toHaveBeenCalled())
    view.unmount()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('keeps AI controls disabled with notice when AI is not configured (CA-14)', async () => {
    const { upload } = await setup()
    await upload(png())
    await screen.findByRole('textbox', { name: 'Texto extraído' })
    expect(screen.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Describir imagen (IA externa)' })).toBeDisabled()
    expect(screen.getByText('IA no configurada: solo OCR local disponible')).toBeInTheDocument()
  })

  it('keeps 3 independent versions with selector, improves always from OCR, accumulates AI usage, resets on a new image and copies selected version (CA-15, CA-16, CA-17)', async () => {
    const secondResult = { ...result, text: 'Segunda imagen OCR', textTokens: 400, savingPercent: 79 }
    vi.mocked(api.get).mockResolvedValue({
      data: { success: true, data: { enabled: true, mode: 'live' }, error: null },
    })
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: { success: true, data: result, error: null } })
      .mockResolvedValueOnce({ data: { success: true, data: improvedResult, error: null } })
      .mockResolvedValueOnce({ data: { success: true, data: describedResult, error: null } })
      .mockResolvedValueOnce({ data: { success: true, data: improvedResult, error: null } })
      .mockResolvedValueOnce({ data: { success: true, data: secondResult, error: null } })

    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { user, upload } = await setup()
    await upload(png())
    await screen.findByRole('textbox', { name: 'Texto extraído' })

    // Mejorar texto
    await user.click(screen.getByRole('button', { name: 'Mejorar texto (IA externa)' }))
    expect(await screen.findByRole('textbox', { name: 'Texto extraído' })).toHaveValue(improvedResult.text)
    expect(screen.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('71 %')
    expect(screen.getByRole('group', { name: 'Última operación' })).toHaveTextContent('200 tokens')
    expect(screen.getByRole('group', { name: 'Última operación' })).toHaveTextContent('Entrada: 120 · Salida: 80')
    expect(screen.getByRole('group', { name: 'Acumulado de la imagen' })).toHaveTextContent('200 tokens')

    // Describir imagen
    await user.click(screen.getByRole('button', { name: 'Describir imagen (IA externa)' }))
    expect(await screen.findByRole('textbox', { name: 'Texto extraído' })).toHaveValue(describedResult.text)
    expect(screen.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('98 %')
    expect(screen.getByRole('group', { name: 'Última operación' })).toHaveTextContent('460 tokens')
    expect(screen.getByRole('group', { name: 'Última operación' })).toHaveTextContent('Entrada: 400 · Salida: 60')
    expect(screen.getByRole('group', { name: 'Acumulado de la imagen' })).toHaveTextContent('660 tokens')
    expect(screen.getByRole('group', { name: 'Acumulado de la imagen' })).toHaveTextContent('Entrada: 520 · Salida: 140')

    // Copiar la versión seleccionada (Descripción)
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }))
    expect(writeText).toHaveBeenCalledWith(describedResult.text)

    // Volver a OCR con el selector (no se sobrescribió)
    await user.click(screen.getByRole('tab', { name: 'OCR' }))
    expect(screen.getByRole('textbox', { name: 'Texto extraído' })).toHaveValue(result.text)
    expect(screen.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('70 %')

    // Volver a pulsar «Mejorar texto (IA externa)» estando en Descripción: siempre envía result.text (OCR)
    await user.click(screen.getByRole('tab', { name: 'Descripción' }))
    await user.click(screen.getByRole('button', { name: 'Mejorar texto (IA externa)' }))
    expect(api.post).toHaveBeenLastCalledWith(
      '/ai/improve',
      { text: result.text, imageTokens: result.imageTokens },
      { timeout: 90_000 },
    )

    // Cargar una segunda imagen reinicia versiones, selector y consumo de IA (CA-17, S-5)
    await upload(png('otra.png'))
    expect(await screen.findByRole('textbox', { name: 'Texto extraído' })).toHaveValue('Segunda imagen OCR')
    expect(screen.getByRole('tab', { name: 'OCR' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Mejorado' })).toBeDisabled()
    expect(screen.getByRole('tab', { name: 'Descripción' })).toBeDisabled()
    expect(screen.queryByRole('group', { name: 'Última operación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Acumulado de la imagen' })).not.toBeInTheDocument()
  })

  it('allows describing an image even when OCR detects no text (CA-16)', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { success: true, data: { enabled: true, mode: 'mock' }, error: null },
    })
    vi.mocked(api.post)
      .mockResolvedValueOnce({
        data: { success: true, data: { ...result, text: '', textTokens: null, savingPercent: null }, error: null },
      })
      .mockResolvedValueOnce({ data: { success: true, data: { ...describedResult, aiMode: 'mock' }, error: null } })

    const { user, upload } = await setup()
    await upload(png('grafico.png'))
    expect(await screen.findByText('No se detectó texto en la imagen')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Describir imagen (IA externa)' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Describir imagen (IA externa)' }))
    expect(await screen.findByRole('textbox', { name: 'Texto extraído' })).toHaveValue(describedResult.text)
  })

  it('keeps the OCR result intact and copyable when AI fails (CA-18)', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { success: true, data: { enabled: true, mode: 'live' }, error: null },
    })
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: { success: true, data: result, error: null } })
      .mockRejectedValueOnce(
        new AxiosError('failed', 'ERR', undefined, {}, {
          status: 502,
          statusText: '',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {
            success: false,
            data: null,
            error: 'No se pudo completar la solicitud de IA. Se conserva el resultado del OCR',
          },
        }),
      )

    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { user, upload } = await setup()
    await upload(png())
    await screen.findByRole('textbox', { name: 'Texto extraído' })
    await user.click(screen.getByRole('button', { name: 'Mejorar texto (IA externa)' }))

    expect(
      await screen.findByText('No se pudo completar la solicitud de IA. Se conserva el resultado del OCR'),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Texto extraído' })).toHaveValue(result.text)
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }))
    expect(writeText).toHaveBeenCalledWith(result.text)
    expect(await screen.findByText('Texto copiado')).toBeInTheDocument()
  })
})
