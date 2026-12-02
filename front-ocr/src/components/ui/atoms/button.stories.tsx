import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { select } from '../fixtures/controls'
import { actions } from '../fixtures/ocr'
import { Button } from './button'
import source from './button.tsx?raw'

const meta = {
  title: 'Atoms/Button',
  component: Button,
  parameters: { componentSource: source },
  args: { children: actions.copy, variant: 'default', size: 'default', onClick: fn() },
  argTypes: {
    variant: select(['default', 'outline', 'secondary', 'ghost', 'destructive', 'link']),
    size: select(['xs', 'sm', 'default', 'lg']),
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

/** Combina libremente las variantes desde los controles. */
export const Playground: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: actions.copy }))
    await expect(args.onClick).toHaveBeenCalled()
  },
}

/** Acción secundaria. */
export const Outline: Story = { args: { variant: 'outline', children: actions.select } }
