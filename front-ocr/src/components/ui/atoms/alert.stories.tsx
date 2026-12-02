import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { radio } from '../fixtures/controls'
import { Alert, AlertDescription } from './alert'
import source from './alert.tsx?raw'

const meta = {
  title: 'Atoms/Alert',
  component: Alert,
  parameters: { componentSource: source },
  args: { variant: 'default' },
  argTypes: { variant: radio(['default', 'warning', 'destructive']) },
  render: (args) => (
    <Alert {...args} className="w-96">
      <AlertDescription>Solo se procesa una imagen por vez</AlertDescription>
    </Alert>
  ),
} satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

/** Aviso neutro. */
export const Playground: Story = {}

/** Advertencia que no impide continuar. */
export const Warning: Story = { args: { variant: 'warning' } }

/** Error. */
export const Destructive: Story = { args: { variant: 'destructive' } }
