import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Card, CardContent, CardHeader, CardTitle } from './card'
import source from './card.tsx?raw'

const meta = {
  title: 'Atoms/Card',
  component: Card,
  parameters: { componentSource: source },
  render: (args) => (
    <Card {...args} className="w-80">
      <CardHeader>
        <CardTitle>Texto extraído</CardTitle>
      </CardHeader>
      <CardContent>Contenido de la tarjeta</CardContent>
    </Card>
  ),
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

/** Contenedor de una sección. */
export const Playground: Story = {}
