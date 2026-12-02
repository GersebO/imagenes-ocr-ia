import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { Spinner } from './spinner'
import source from './spinner.tsx?raw'

const meta = {
  title: 'Atoms/Spinner',
  component: Spinner,
  parameters: { componentSource: source },
} satisfies Meta<typeof Spinner>

export default meta
type Story = StoryObj<typeof meta>

/** Indicador de carga anunciado por lectores de pantalla. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status', { name: 'Cargando' })).toBeInTheDocument()
  },
}
