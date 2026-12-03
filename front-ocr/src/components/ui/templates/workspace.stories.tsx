import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { hidden } from '../fixtures/controls'
import { frame, Slot } from '../fixtures/wireframe'
import { Workspace } from './workspace'
import source from './workspace.tsx?raw'

/** Distribución de la pantalla: avance arriba, imagen y resultado debajo. */
const meta = {
  title: 'Templates/Workspace',
  component: Workspace,
  parameters: { componentSource: source },
  args: {
    header: <Slot name="header · Steps" />,
    source: <Slot name="source · ImageDropzone" className="h-64" />,
    result: <Slot name="result · OcrResult" className="h-80" />,
  },
  argTypes: { header: hidden, source: hidden, result: hidden },
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

const tops = (canvasElement: HTMLElement) =>
  ['workspace-source', 'workspace-result'].map(
    (slot) => canvasElement.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect().top,
  )

/** Escritorio: imagen y resultado visibles juntos. */
export const Playground: Story = {
  decorators: [frame(1100, 600)],
  play: async ({ canvasElement }) => {
    const [first, second] = tops(canvasElement)
    await expect(first).toBe(second)
  },
}

/** A 360px: una sola columna. */
export const Mobile: Story = {
  decorators: [frame(360, 700)],
  play: async ({ canvasElement }) => {
    const [first, second] = tops(canvasElement)
    await expect(second).toBeGreaterThan(first)
  },
}
