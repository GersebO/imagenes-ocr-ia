import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { steps } from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { Steps } from './steps'
import source from './steps.tsx?raw'

/** Avance del flujo: subir, extraer y, opcionalmente, mejorar o describir. */
const meta = {
  title: 'Molecules/Steps',
  component: Steps,
  parameters: { componentSource: source },
  args: { steps },
} satisfies Meta<typeof Steps>

export default meta
type Story = StoryObj<typeof meta>

/** El paso actual queda marcado. */
export const Playground: Story = {
  decorators: [frame(900, 160)],
  play: async ({ canvas }) => {
    const items = canvas.getAllByRole('listitem')
    await expect(items).toHaveLength(3)
    await expect(items[0]).toHaveTextContent('Subir imagen (completado)')
    await expect(items[2]).toHaveAttribute('aria-current', 'step')
  },
}

/** En pantallas angostas siguen en una fila, sin las ayudas. */
export const Mobile: Story = {
  decorators: [frame(360, 160)],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('PNG, JPG o WEBP')).not.toBeVisible()
    const tops = new Set(canvas.getAllByRole('listitem').map((item) => item.getBoundingClientRect().top))
    await expect(tops.size).toBe(1)
  },
}
