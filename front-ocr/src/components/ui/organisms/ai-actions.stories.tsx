import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { frame } from '../fixtures/wireframe'
import { AiActions } from './ai-actions'
import source from './ai-actions.tsx?raw'

/** Controles explícitos para invocar la mini IA externa o informar que está deshabilitada. */
const meta = {
  title: 'Organisms/AiActions',
  component: AiActions,
  parameters: { componentSource: source },
  args: {
    aiMode: 'live',
    canImprove: true,
    canDescribe: true,
    loadingAction: null,
    disabled: false,
    onImprove: fn(),
    onDescribe: fn(),
  },
  argTypes: {
    aiMode: radio(['live', 'mock', 'disabled']),
    loadingAction: {
      control: 'inline-radio',
      options: ['none', 'improve', 'describe'],
      mapping: { none: null, improve: 'improve', describe: 'describe' },
    },
  },
} satisfies Meta<typeof AiActions>

export default meta
type Story = StoryObj<typeof meta>

const desktop = (Story: React.ComponentType) => (
  <div className="w-[640px]">
    <Story />
  </div>
)

/** IA activa con ambas acciones habilitadas. */
export const Playground: Story = {
  decorators: [desktop],
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Mejorar texto (IA externa)' }))
    await expect(args.onImprove).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Describir imagen (IA externa)' }))
    await expect(args.onDescribe).toHaveBeenCalledOnce()
  },
}

/** Sin clave configurada: ambos botones deshabilitados con aviso (CA-14). */
export const Disabled: Story = {
  decorators: [desktop],
  args: { aiMode: 'disabled' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Describir imagen (IA externa)' })).toBeDisabled()
    await expect(canvas.getByRole('status')).toHaveTextContent('IA no configurada: solo OCR local disponible')
  },
}

/** Modo simulado: botones habilitados y aviso visible (DE-6). */
export const MockMode: Story = {
  decorators: [desktop],
  args: { aiMode: 'mock' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeEnabled()
    await expect(canvas.getByRole('status')).toHaveTextContent('IA en modo simulado')
  },
}

/** Sin texto OCR: solo «Describir imagen (IA externa)» queda habilitado (CA-16). */
export const WithoutOcrText: Story = {
  decorators: [desktop],
  args: { aiMode: 'live', canImprove: false, canDescribe: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Describir imagen (IA externa)' })).toBeEnabled()
  },
}

/** Mejorando texto en curso. */
export const Improving: Story = {
  decorators: [desktop],
  args: { loadingAction: 'improve' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Mejorando texto con IA…')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Mejorar texto (IA externa)' })).toBeDisabled()
  },
}

/** Describiendo imagen en curso. */
export const Describing: Story = {
  decorators: [desktop],
  args: { loadingAction: 'describe' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Describiendo imagen con IA…')).toBeInTheDocument()
  },
}

/** Vista móvil a 390px. */
export const Mobile: Story = {
  decorators: [frame(390, 320)],
  args: { aiMode: 'live' },
}
