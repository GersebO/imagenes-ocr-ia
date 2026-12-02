import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { StatCard } from './stat-card'
import source from './stat-card.tsx?raw'

const meta = {
  title: 'Molecules/StatCard',
  component: StatCard,
  parameters: { componentSource: source },
  args: { label: 'Tokens de la imagen', value: '1.944', note: 'estimado', tone: 'default', className: 'w-56' },
  argTypes: { tone: radio(['default', 'success', 'warning']) },
} satisfies Meta<typeof StatCard>

export default meta
type Story = StoryObj<typeof meta>

/** Cifra con su rótulo y la marca de estimación. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    const card = canvas.getByRole('group', { name: 'Tokens de la imagen' })
    await expect(card).toHaveTextContent('1.944')
    await expect(card).toHaveTextContent('estimado')
  },
}

/** Resultado favorable. */
export const Success: Story = { args: { label: 'Ahorro', value: '70 %', tone: 'success' } }

/** Resultado que requiere atención. */
export const Warning: Story = { args: { label: 'Ahorro', value: '-50 %', tone: 'warning' } }
