import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { extractedText } from '../fixtures/ocr'
import { Textarea } from './textarea'
import source from './textarea.tsx?raw'

const meta = {
  title: 'Atoms/Textarea',
  component: Textarea,
  parameters: { componentSource: source },
  args: { value: extractedText, readOnly: true, 'aria-label': 'Texto extraído', className: 'w-96' },
} satisfies Meta<typeof Textarea>

export default meta
type Story = StoryObj<typeof meta>

/** Texto de solo lectura. */
export const Playground: Story = {}
