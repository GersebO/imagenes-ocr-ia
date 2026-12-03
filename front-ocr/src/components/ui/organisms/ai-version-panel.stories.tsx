import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { hidden, radio } from '../fixtures/controls'
import { aiFailureError } from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { AiVersionPanel } from './ai-version-panel'
import source from './ai-version-panel.tsx?raw'

const IMPROVE = 'Mejorar texto (IA externa)'
const DESCRIBE = 'Describir imagen (IA externa)'

/** Contenido de una pestaña generada por la mini IA: explicación, carga, error o resultado. */
const meta = {
  title: 'Organisms/AiVersionPanel',
  component: AiVersionPanel,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-[560px]"><Story /></div>],
  args: { action: 'improve', mode: 'live', loading: false, busy: false, canRun: true, error: null, onRun: fn() },
  argTypes: { action: radio(['improve', 'describe']), mode: radio(['live', 'mock', 'disabled']), children: hidden },
} satisfies Meta<typeof AiVersionPanel>

export default meta
type Story = StoryObj<typeof meta>

/** Sin contenido: explicación, aviso de servicio externo y botón. */
export const Playground: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText(/se envía a un servicio externo/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: IMPROVE }))
    await expect(args.onRun).toHaveBeenCalledOnce()
  },
}

/** Sin clave configurada: botón deshabilitado con aviso (CA-14). */
export const Disabled: Story = {
  args: { action: 'describe', mode: 'disabled' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: DESCRIBE })).toBeDisabled()
    await expect(canvas.getByRole('status')).toHaveTextContent('IA no configurada: solo OCR local disponible')
  },
}

/** Modo simulado: botón habilitado y aviso visible (DE-6). */
export const MockMode: Story = {
  args: { mode: 'mock' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: IMPROVE })).toBeEnabled()
    await expect(canvas.getByRole('status')).toHaveTextContent('IA en modo simulado')
  },
}

/** Sin texto OCR no hay nada que mejorar (CA-16). */
export const WithoutOcrText: Story = {
  args: { canRun: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: IMPROVE })).toBeDisabled()
    await expect(canvas.getByText(/No hay texto del OCR para mejorar/)).toBeInTheDocument()
  },
}

/** Solicitud en curso. */
export const Loading: Story = {
  args: { action: 'describe', loading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Describiendo imagen con IA…')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: DESCRIBE })).not.toBeInTheDocument()
  },
}

/** Fallo con opción de reintentar. */
export const Failed: Story = {
  args: { error: aiFailureError },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('No se pudo mejorar el texto')
    await userEvent.click(canvas.getByRole('button', { name: 'Reintentar' }))
    await expect(args.onRun).toHaveBeenCalledOnce()
  },
}

/** Con resultado se puede volver a generar. */
export const WithResult: Story = {
  args: { children: <p>Texto generado</p> },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Volver a generar (IA externa)' }))
    await expect(args.onRun).toHaveBeenCalledOnce()
  },
}

/** Vista a 360px. */
export const Mobile: Story = { decorators: [frame(360, 420)] }

/** Con otra solicitud de IA en curso el botón queda bloqueado. */
export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: IMPROVE })).toBeDisabled()
  },
}
