import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { hidden, radio } from '../fixtures/controls'
import { navItems } from '../fixtures/ocr'
import { AppSidebar } from './app-sidebar'
import source from './app-sidebar.tsx?raw'

const meta = {
  title: 'Organisms/AppSidebar',
  component: AppSidebar,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-64"><Story /></div>],
  args: { items: navItems, activeId: 'convert', orientation: 'vertical' },
  argTypes: { items: hidden, orientation: radio(['vertical', 'horizontal']) },
} satisfies Meta<typeof AppSidebar>

export default meta
type Story = StoryObj<typeof meta>

/** Menú lateral con la opción activa marcada. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Convertir imagen' })
    await expect(link).toHaveAttribute('href', '/convert')
    await expect(link).toHaveAttribute('aria-current', 'page')
  },
}

/** Barra inferior para pantallas angostas. */
export const Horizontal: Story = { args: { orientation: 'horizontal' } }
