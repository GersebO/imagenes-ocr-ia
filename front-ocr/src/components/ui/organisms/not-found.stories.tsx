import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { brand } from '../fixtures/ocr'
import { NotFound } from './not-found'
import source from './not-found.tsx?raw'

const meta = {
  title: 'Organisms/NotFound',
  component: NotFound,
  parameters: { componentSource: source, layout: 'fullscreen' },
  args: { href: brand.href },
} satisfies Meta<typeof NotFound>

export default meta
type Story = StoryObj<typeof meta>

/** Dirección inexistente, con regreso al inicio. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', brand.href)
  },
}
