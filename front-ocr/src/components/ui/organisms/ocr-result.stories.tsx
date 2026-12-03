import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { extractedText, improvedText } from '../fixtures/ocr'
import { OcrResult } from './ocr-result'
import source from './ocr-result.tsx?raw'

/** Texto del resultado con selector de versiones (OCR, Mejorado, Descripción) y botón de copia. */
const meta = {
  title: 'Organisms/OcrResult',
  component: OcrResult,
  parameters: { componentSource: source },
  decorators: [
    (Story) => (
      <div className="w-[640px]">
        <Story />
      </div>
    ),
  ],
  args: { text: extractedText, copyStatus: 'idle', onCopy: fn() },
  argTypes: {
    copyStatus: radio(['idle', 'copied', 'failed']),
    activeVersion: radio(['ocr', 'improved', 'description']),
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
  args: { text: '' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No se detectó texto en la imagen')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Copiar texto' })).toBeDisabled()
  },
}

/** Selector de tres versiones con aviso de IA externa (CA-16). */
export const WithVersions: Story = {
  args: {
    text: improvedText,
    activeVersion: 'improved',
    availableVersions: ['ocr', 'improved', 'description'],
    onSelectVersion: fn(),
    aiOrigin: 'live',
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('IA externa')).toBeInTheDocument()
    await expect(canvas.getByRole('tab', { name: 'Mejorado' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(canvas.getByRole('tab', { name: 'Descripción' }))
    await expect(args.onSelectVersion).toHaveBeenCalledWith('description')
  },
}
