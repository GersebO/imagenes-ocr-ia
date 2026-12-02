import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { brand } from '../fixtures/ocr'
import { Logo } from './logo'
import source from './logo.tsx?raw'

const meta = {
  title: 'Atoms/Logo',
  component: Logo,
  parameters: { componentSource: source },
  args: { ...brand, tone: 'light' },
  argTypes: { tone: radio(['light', 'dark']) },
} satisfies Meta<typeof Logo>

export default meta
type Story = StoryObj<typeof meta>

/** Logo como enlace al inicio. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'OCR Tokens' })).toHaveAttribute('href', '/convert')
  },
}

/** Sin imagen ni enlace: ícono por defecto. */
export const Fallback: Story = { args: { src: undefined, srcDark: undefined, href: undefined } }
