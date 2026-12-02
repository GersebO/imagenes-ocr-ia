import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OcrConverter } from '@/components/functional/ocr/OcrConverter'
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
const png = (name = 'captura.png') => new File(['x'], name, { type: 'image/png' })

async function setup() {
  // applyAccept: false permite probar el rechazo propio de formatos
  const user = userEvent.setup({ applyAccept: false })
  const view = render(<OcrConverter />)
  const upload = (...files: File[]) => user.upload(screen.getByLabelText('Archivo de imagen'), files)
  return { user, upload, view }
}

describe('OcrConverter', () => {
  const createObjectURL = vi.fn(() => 'blob:preview')
  const revokeObjectURL = vi.fn()

  beforeEach(() => {
    useOcrStore.setState(useOcrStore.getInitialState(), true)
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
})
