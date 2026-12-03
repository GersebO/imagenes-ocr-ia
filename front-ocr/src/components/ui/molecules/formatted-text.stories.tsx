import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'
import { formattedDescription } from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { FormattedText } from './formatted-text'
import source from './formatted-text.tsx?raw'

/** Markdown simple de la mini IA mostrado con formato, sin inyectar HTML. */
const meta = {
  title: 'Molecules/FormattedText',
  component: FormattedText,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-[480px]"><Story /></div>],
  args: { source: formattedDescription, label: 'Descripción de la imagen' },
} satisfies Meta<typeof FormattedText>

export default meta
type Story = StoryObj<typeof meta>

/** Negritas y listas sin asteriscos a la vista. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Descripción de la imagen' })
    await expect(region).not.toHaveTextContent('**')
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
    await expect(canvas.getByText('Gráfico de barras').tagName).toBe('STRONG')
  },
}

/** El HTML recibido se muestra como texto. */
export const HtmlAsText: Story = {
  args: { source: 'Antes <img src="x" onerror="alert(1)"> después' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('region')).toHaveTextContent('<img src="x"')
    await expect(canvasElement.querySelector('img')).toBeNull()
  },
}

/** Vista a 360px: las palabras largas se parten. */
export const Mobile: Story = {
  decorators: [frame(360, 300)],
  args: { source: `Ruta: ${'carpeta-muy-larga'.repeat(8)}` },
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region')
    await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth)
  },
}
