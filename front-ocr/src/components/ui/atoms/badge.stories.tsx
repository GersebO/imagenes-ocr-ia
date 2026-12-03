import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { select } from '../fixtures/controls'
import { Badge } from './badge'
import source from './badge.tsx?raw'

/** Etiqueta compacta para marcar el origen o estado de un resultado. */
const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  parameters: { componentSource: source },
  args: { children: 'IA externa', variant: 'secondary' },
  argTypes: {
    variant: select(['default', 'secondary', 'outline', 'warning', 'success', 'destructive']),
  },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

/** Estado configurable desde controles. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('IA externa')).toBeInTheDocument()
  },
}

/** Variante para modo simulado o advertencia. */
export const Warning: Story = {
  args: { variant: 'warning', children: 'IA simulada' },
}

/** Variante neutra con borde. */
export const Outline: Story = {
  args: { variant: 'outline', children: 'Solo OCR local' },
}

/** Variante de éxito. */
export const Success: Story = {
  args: { variant: 'success', children: 'Ahorro activo' },
}
