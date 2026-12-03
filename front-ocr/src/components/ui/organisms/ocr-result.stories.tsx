import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { hidden, radio } from '../fixtures/controls'
import { aiIdle, extractedText, formattedDescription, improvedText, unreadableText } from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { OcrResult } from './ocr-result'
import source from './ocr-result.tsx?raw'

/** Texto del resultado en tres pestañas (OCR, Mejorado, Descripción) y botón de copia. */
const meta = {
  title: 'Organisms/OcrResult',
  component: OcrResult,
  parameters: { componentSource: source },
  decorators: [
    (Story) => (
      <div className="w-[640px] max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    activeVersion: 'ocr',
    onSelectVersion: fn(),
    ocrText: extractedText,
    improvedText: null,
    descriptionText: null,
    improve: aiIdle,
    describe: aiIdle,
    copyStatus: 'idle',
    onCopy: fn(),
  },
  argTypes: {
    activeVersion: radio(['ocr', 'improved', 'description']),
    copyStatus: radio(['idle', 'copied', 'failed']),
    improve: hidden,
    describe: hidden,
    aiOrigin: {
      control: 'inline-radio',
      options: ['none', 'live', 'mock'],
      mapping: { none: null, live: 'live', mock: 'mock' },
    },
  },
} satisfies Meta<typeof OcrResult>

export default meta
type Story = StoryObj<typeof meta>

/** Texto listo para copiar. */
export const Playground: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Texto extraído' })).toHaveValue(extractedText)
    await userEvent.click(canvas.getByRole('button', { name: 'Copiar texto' }))
    await expect(args.onCopy).toHaveBeenCalledOnce()
  },
}

/** Confirmación tras copiar. */
export const Copied: Story = {
  args: { copyStatus: 'copied' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Texto copiado')
  },
}

/** El navegador impidió copiar. */
export const CopyFailed: Story = {
  args: { copyStatus: 'failed' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('No se pudo copiar')
  },
}

/** Sin texto: mensaje y botón deshabilitado. */
export const WithoutText: Story = {
  args: { ocrText: '' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/No se detectó texto en la imagen/)).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Copiar texto' })).toBeDisabled()
  },
}

/** Texto casi solo de símbolos: avisa y sugiere describir. */
export const Unreadable: Story = {
  args: { ocrText: unreadableText, unreadable: true },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('El texto extraído parece ilegible')
    await userEvent.click(canvas.getByRole('button', { name: 'Ir a Describir imagen' }))
    await expect(args.onSelectVersion).toHaveBeenCalledWith('description')
  },
}

/** Versión mejorada con aviso de IA externa (CA-16). */
export const WithVersions: Story = {
  args: { activeVersion: 'improved', improvedText, aiOrigin: 'live' },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('IA externa')).toBeInTheDocument()
    await expect(canvas.getByRole('textbox', { name: 'Texto mejorado' })).toHaveValue(improvedText)
    await expect(canvas.getByRole('tab', { name: 'Mejorado' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(canvas.getByRole('tab', { name: 'Descripción' }))
    await expect(args.onSelectVersion).toHaveBeenCalledWith('description')
  },
}

/** Pestaña sin contenido: explica y ofrece generarlo. */
export const EmptyDescription: Story = {
  args: { activeVersion: 'description' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Describir imagen (IA externa)' })).toBeEnabled()
    await expect(canvas.getByRole('button', { name: 'Copiar texto' })).toBeDisabled()
  },
}

/** Descripción mostrada con formato. */
export const FormattedDescription: Story = {
  args: { activeVersion: 'description', descriptionText: formattedDescription, aiOrigin: 'live' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Descripción de la imagen' })).not.toHaveTextContent('**')
  },
}

/** Vista a 360px sin desplazamiento horizontal. */
export const Mobile: Story = {
  decorators: [frame(360, 640)],
  args: { activeVersion: 'description' },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-slot="ocr-result"]') as HTMLElement
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
  },
}

/** La extracción falló: la imagen todavía se puede describir. */
export const OcrFailed: Story = {
  args: { ocrText: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/No hay texto extraído/)).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Copiar texto' })).toBeDisabled()
  },
}
