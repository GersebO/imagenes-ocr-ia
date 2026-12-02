import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { noSavings, noText, savings } from '../fixtures/ocr'
import { TokenSavings } from './token-savings'
import source from './token-savings.tsx?raw'

const WARNING = 'El texto no ahorra tokens: conviene enviar la imagen'

const meta = {
  title: 'Organisms/TokenSavings',
  component: TokenSavings,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-[720px]"><Story /></div>],
  args: savings,
} satisfies Meta<typeof TokenSavings>

export default meta
type Story = StoryObj<typeof meta>

/** Las tres cifras, todas rotuladas como estimación. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('estimado')).toHaveLength(3)
    await expect(canvas.getByRole('group', { name: 'Tokens de la imagen' })).toHaveTextContent('1.944')
    await expect(canvas.getByRole('group', { name: 'Tokens del texto' })).toHaveTextContent('590')
    await expect(canvas.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('70 %')
    await expect(canvas.queryByText(WARNING)).not.toBeInTheDocument()
  },
}

/** El texto cuesta más que la imagen: muestra el porcentaje real y advierte. */
export const NoSaving: Story = {
  args: noSavings,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('-50 %')
    await expect(canvas.getByRole('alert')).toHaveTextContent(WARNING)
  },
}

/** Ahorro exactamente cero: también advierte. */
export const ZeroSaving: Story = {
  args: { imageTokens: 100, textTokens: 100, savingPercent: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(WARNING)
  },
}

/** Sin texto no se calcula el ahorro. */
export const WithoutText: Story = {
  args: noText,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Ahorro' })).toHaveTextContent('—')
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
}
