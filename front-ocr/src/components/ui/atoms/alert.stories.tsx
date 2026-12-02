import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { radio } from '../fixtures/controls'
import { severalImages } from '../fixtures/ocr'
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
      <AlertDescription>{severalImages}</AlertDescription>
    </Alert>
  ),
} satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

/** Aviso neutro. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(severalImages)
  },
}

/** Advertencia que no impide continuar. */
export const Warning: Story = { args: { variant: 'warning' } }

/** Error. */
export const Destructive: Story = { args: { variant: 'destructive' } }
