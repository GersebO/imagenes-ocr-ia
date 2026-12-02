import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { hidden } from '../fixtures/controls'
import { brand } from '../fixtures/ocr'
import { frame, Slot } from '../fixtures/wireframe'
import { AppShell } from './app-shell'
import source from './app-shell.tsx?raw'

const meta = {
  title: 'Templates/AppShell',
  component: AppShell,
  parameters: { componentSource: source, layout: 'fullscreen' },
  args: {
    brand,
    title: 'Convertir imagen',
    sidebar: <Slot name="sidebar · AppSidebar" className="flex-1" />,
    tabBar: <Slot name="tabBar · AppSidebar horizontal" />,
    children: <Slot name="contenido" className="h-80" />,
  },
  argTypes: { brand: { control: 'object' }, sidebar: hidden, tabBar: hidden, children: hidden },
} satisfies Meta<typeof AppShell>

export default meta
type Story = StoryObj<typeof meta>

/** Escritorio (1100px): menú lateral. */
export const Playground: Story = {
  decorators: [frame(1100, 700)],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Convertir imagen' })).toBeVisible()
    await expect(canvas.getByText('sidebar · AppSidebar')).toBeVisible()
    await expect(canvas.getByText('tabBar · AppSidebar horizontal')).not.toBeVisible()
  },
}

/** El mismo template a 390px: barra de marca y barra inferior. */
export const Mobile: Story = {
  decorators: [frame(390, 700)],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('tabBar · AppSidebar horizontal')).toBeVisible()
    await expect(canvas.getByText('sidebar · AppSidebar')).not.toBeVisible()
  },
}
