import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent } from 'storybook/test'
import { hidden } from '../fixtures/controls'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'
import source from './tabs.tsx?raw'

/** Pestañas accesibles (Radix): se recorren con las flechas del teclado. */
const meta = {
  title: 'Atoms/Tabs',
  component: Tabs,
  parameters: { componentSource: source },
  args: { defaultValue: 'uno' },
  argTypes: { children: hidden },
  render: (args) => (
    <Tabs {...args} className="w-80">
      <TabsList aria-label="Ejemplo">
        <TabsTrigger value="uno">Uno</TabsTrigger>
        <TabsTrigger value="dos">Dos</TabsTrigger>
      </TabsList>
      <TabsContent value="uno">Contenido uno</TabsContent>
      <TabsContent value="dos">Contenido dos</TabsContent>
    </Tabs>
  ),
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

/** Cambio de pestaña con el teclado. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('tab', { name: 'Uno' }))
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('tab', { name: 'Dos' })).toHaveAttribute('aria-selected', 'true')
    await expect(canvas.getByRole('tabpanel')).toHaveTextContent('Contenido dos')
  },
}
