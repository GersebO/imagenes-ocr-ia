import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { hidden } from '../fixtures/controls'
import { preview } from '../fixtures/ocr'
import { ImageDropzone } from './image-dropzone'
import source from './image-dropzone.tsx?raw'

const meta = {
  title: 'Organisms/ImageDropzone',
  component: ImageDropzone,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-[640px]"><Story /></div>],
  args: { preview: null, loading: false, onFiles: fn(), onEmptyPaste: fn() },
  argTypes: { preview: hidden },
} satisfies Meta<typeof ImageDropzone>

export default meta
type Story = StoryObj<typeof meta>

const image = (type = 'image/png', name = 'captura.png') => new File(['x'], name, { type })

function transfer(...files: File[]) {
  const data = new DataTransfer()
  files.forEach((file) => data.items.add(file))
  return data
}

// Eventos nativos: fireEvent no conserva los archivos de un DataTransfer real
const drag = (target: Element, type: 'dragover' | 'drop', dataTransfer: DataTransfer) =>
  target.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }))

const paste = (data: DataTransfer) =>
  window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))

/** Estado inicial. */
export const Playground: Story = {}

/** Elegir el archivo con el botón. */
export const Select: Story = {
  play: async ({ args, canvas }) => {
    const file = image()
    await userEvent.upload(canvas.getByLabelText('Archivo de imagen'), file)
    await expect(args.onFiles).toHaveBeenCalledWith([file])
  },
}

/** Arrastrar y soltar. */
export const Drop: Story = {
  play: async ({ args, canvas }) => {
    const zone = canvas.getByRole('region', { name: 'Zona para cargar la imagen' })
    const data = transfer(image('image/jpeg', 'foto.jpg'))
    drag(zone, 'dragover', data)
    drag(zone, 'drop', data)
    await expect(args.onFiles).toHaveBeenCalledOnce()
  },
}

/** Pegar desde el portapapeles. */
export const Paste: Story = {
  play: async ({ args }) => {
    paste(transfer(image('image/webp', 'pegada.webp')))
    await expect(args.onFiles).toHaveBeenCalledOnce()
    await expect(args.onEmptyPaste).not.toHaveBeenCalled()
  },
}

/** Pegar algo que no es una imagen. */
export const EmptyPaste: Story = {
  play: async ({ args }) => {
    const data = new DataTransfer()
    data.setData('text/plain', 'solo texto')
    paste(data)
    await expect(args.onEmptyPaste).toHaveBeenCalledOnce()
    await expect(args.onFiles).not.toHaveBeenCalled()
  },
}

/** Durante la conversión no se aceptan nuevas imágenes. */
export const Loading: Story = {
  args: { loading: true, preview },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('Convirtiendo imagen…')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Seleccionar imagen' })).toBeDisabled()
    const zone = canvas.getByRole('region', { name: 'Zona para cargar la imagen' })
    drag(zone, 'drop', transfer(image()))
    paste(transfer(image()))
    await expect(args.onFiles).not.toHaveBeenCalled()
    await expect(args.onEmptyPaste).not.toHaveBeenCalled()
  },
}

/** Con la vista previa de la imagen cargada. */
export const WithPreview: Story = {
  args: { preview },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Vista previa de captura.png' })).toBeInTheDocument()
  },
}

/** Deshabilitada durante una operación de IA sin mostrar el mensaje de OCR. */
export const DisabledDuringAi: Story = {
  args: { preview, disabled: true },
  play: async ({ args, canvas }) => {
    await expect(canvas.queryByText('Convirtiendo imagen…')).not.toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Seleccionar imagen' })).toBeDisabled()
    paste(transfer(image()))
    await expect(args.onFiles).not.toHaveBeenCalled()
  },
}

/** La conversión falló: mensaje claro y reintento. */
export const WithError: Story = {
  args: { preview, error: { message: 'No se pudo conectar con el servidor', onRetry: fn() } },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor')
    await userEvent.click(canvas.getByRole('button', { name: 'Reintentar' }))
    await expect(args.error?.onRetry).toHaveBeenCalledOnce()
  },
}

/** Archivo rechazado: no se reintenta, se elige otro. */
export const Rejected: Story = {
  args: { error: { message: 'Formato no admitido. Usa PNG, JPG o WEBP' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('No se pudo cargar la imagen')
    await expect(canvas.getByRole('button', { name: 'Elegir otra imagen' })).toBeEnabled()
    await expect(canvas.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
  },
}
