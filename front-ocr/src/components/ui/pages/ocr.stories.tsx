// Pantallas completas con datos de ejemplo. Las pages reales están en src/app/.
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ComponentType, ReactNode } from 'react'
import { fn } from 'storybook/test'
import { Alert, AlertDescription } from '../atoms/alert'
import * as data from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { AppSidebar } from '../organisms/app-sidebar'
import { ImageDropzone } from '../organisms/image-dropzone'
import { OcrResult } from '../organisms/ocr-result'
import { TokenSavings } from '../organisms/token-savings'
import { AppShell } from '../templates/app-shell'

const desktop = (Story: ComponentType) => (
  <div style={{ width: 1200, height: 800 }}>
    <Story />
  </div>
)

const meta = {
  title: 'Pages/OCR',
  tags: ['dev', '!autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function Shell({ children }: { children: ReactNode }) {
  return (
    <AppShell
      brand={data.brand}
      title="Convertir imagen"
      sidebar={<AppSidebar items={data.navItems} activeId="convert" />}
      tabBar={<AppSidebar items={data.navItems} activeId="convert" orientation="horizontal" />}
    >
      {children}
    </AppShell>
  )
}

const dropzone = { onFiles: fn(), onEmptyPaste: fn() }

export const Initial: Story = {
  name: '01 Inicial',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} />
    </Shell>
  ),
}

export const Converting: Story = {
  name: '02 Convirtiendo',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} loading />
    </Shell>
  ),
}

const result = (
  <Shell>
    <ImageDropzone {...dropzone} preview={data.preview} />
    <TokenSavings {...data.savings} />
    <OcrResult text={data.extractedText} copyStatus="idle" onCopy={fn()} />
  </Shell>
)

export const WithResult: Story = { name: '03 Con resultado', decorators: [desktop], render: () => result }

export const WithoutSaving: Story = {
  name: '04 Sin ahorro',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} />
      <TokenSavings {...data.noSavings} />
      <OcrResult text={data.extractedText} copyStatus="idle" onCopy={fn()} />
    </Shell>
  ),
}

export const WithoutText: Story = {
  name: '05 Sin texto',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} />
      <TokenSavings {...data.noText} />
      <OcrResult text="" copyStatus="idle" onCopy={fn()} />
    </Shell>
  ),
}

export const WithError: Story = {
  name: '06 Error',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} />
      <Alert variant="destructive">
        <AlertDescription>No se pudo conectar con el servidor</AlertDescription>
      </Alert>
    </Shell>
  ),
}

export const Mobile: Story = { name: '07 Móvil con resultado', decorators: [frame(390, 844)], render: () => result }
