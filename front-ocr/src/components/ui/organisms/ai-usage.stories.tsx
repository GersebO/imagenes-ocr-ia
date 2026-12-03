import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { accumulatedAiUsage, lastAiUsage } from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { AiUsage } from './ai-usage'
import source from './ai-usage.tsx?raw'

/** Panel separado del ahorro para mostrar tokens gastados por la mini IA (última operación y acumulado). */
const meta = {
  title: 'Organisms/AiUsage',
  component: AiUsage,
  parameters: { componentSource: source },
  args: {
    lastUsage: lastAiUsage,
    accumulatedUsage: accumulatedAiUsage,
    aiMode: 'live',
  },
  argTypes: {
    aiMode: radio(['live', 'mock']),
  },
} satisfies Meta<typeof AiUsage>

export default meta
type Story = StoryObj<typeof meta>

const desktop = (Story: React.ComponentType) => (
  <div className="w-[640px]">
    <Story />
  </div>
)

/** Consumo con servicio externo real (CA-17). */
export const Playground: Story = {
  decorators: [desktop],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Última operación' })).toHaveTextContent('1.160 tokens')
    await expect(canvas.getByRole('group', { name: 'Acumulado de la imagen' })).toHaveTextContent('2.310 tokens')
    await expect(canvas.getByText(/el contenido salió del equipo/)).toBeInTheDocument()
  },
}

/** Consumo en modo simulado. */
export const Simulated: Story = {
  decorators: [desktop],
  args: { aiMode: 'mock' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('IA simulada')).toBeInTheDocument()
    await expect(canvas.getByText(/no salen del equipo/)).toBeInTheDocument()
  },
}

/** Vista móvil a 390px. */
export const Mobile: Story = {
  decorators: [frame(390, 380)],
}
