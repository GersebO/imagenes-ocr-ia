// Pantallas completas con datos de ejemplo. Las pages reales están en src/app/.
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ComponentType, ReactNode } from 'react'
import { fn } from 'storybook/test'
import { Alert, AlertDescription } from '../atoms/alert'
import * as data from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { AiActions } from '../organisms/ai-actions'
import { AiUsage } from '../organisms/ai-usage'
import { AppSidebar } from '../organisms/app-sidebar'
import { ImageDropzone } from '../organisms/image-dropzone'
import { OcrResult } from '../organisms/ocr-result'
import { TokenSavings } from '../organisms/token-savings'
import { AppShell } from '../templates/app-shell'

const desktop = (Story: ComponentType) => (
  <div style={{ width: 1200, height: 900 }}>
    <Story />
  </div>
)

/** Pantallas de «Convertir imagen» en cada estado. */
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
      title={data.screenTitle}
      sidebar={<AppSidebar items={data.navItems} activeId="convert" />}
      tabBar={<AppSidebar items={data.navItems} activeId="convert" orientation="horizontal" />}
    >
      {children}
    </AppShell>
  )
}

const dropzone = { onFiles: fn(), onEmptyPaste: fn() }
const aiCallbacks = { onImprove: fn(), onDescribe: fn() }

/** Antes de cargar una imagen. */
export const Initial: Story = {
  name: '01 Inicial',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} />
      <AiActions aiMode="disabled" canImprove={false} canDescribe={false} loadingAction={null} {...aiCallbacks} />
    </Shell>
  ),
}

/** Mientras se procesa la imagen. */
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
    <AiActions aiMode="disabled" canImprove canDescribe loadingAction={null} {...aiCallbacks} />
    <TokenSavings {...data.savings} />
    <OcrResult text={data.extractedText} copyStatus="idle" onCopy={fn()} />
  </Shell>
)

/** Conversión terminada (IA deshabilitada, igual que MVP). */
export const WithResult: Story = { name: '03 Con resultado', decorators: [desktop], render: () => result }

/** El texto cuesta más que la imagen. */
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

/** La imagen no tiene texto en OCR, pero permite describirla con IA. */
export const WithoutText: Story = {
  name: '05 Sin texto',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} />
      <AiActions aiMode="live" canImprove={false} canDescribe loadingAction={null} {...aiCallbacks} />
      <TokenSavings {...data.noText} />
      <OcrResult text="" copyStatus="idle" onCopy={fn()} />
    </Shell>
  ),
}

/** La API no responde. */
export const WithError: Story = {
  name: '06 Error',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} />
      <Alert variant="destructive">
        <AlertDescription>{data.connectionError}</AlertDescription>
      </Alert>
    </Shell>
  ),
}

/** El resultado a 390px. */
export const Mobile: Story = { name: '07 Móvil con resultado', decorators: [frame(390, 844)], render: () => result }

/** Tres versiones disponibles con IA activa y consumo separado del ahorro. */
export const WithAiVersions: Story = {
  name: '08 Con versiones de IA',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} />
      <AiActions aiMode="live" canImprove canDescribe loadingAction={null} {...aiCallbacks} />
      <TokenSavings {...data.improvedSavings} />
      <AiUsage lastUsage={data.lastAiUsage} accumulatedUsage={data.accumulatedAiUsage} aiMode="live" />
      <OcrResult
        text={data.improvedText}
        copyStatus="idle"
        onCopy={fn()}
        activeVersion="improved"
        availableVersions={['ocr', 'improved', 'description']}
        onSelectVersion={fn()}
        aiOrigin="live"
      />
    </Shell>
  ),
}

/** Fallo de IA conservando intacto el resultado del OCR (RQ-17). */
export const WithAiErrorKeepingOcr: Story = {
  name: '09 Error de IA conservando OCR',
  decorators: [desktop],
  render: () => (
    <Shell>
      <ImageDropzone {...dropzone} preview={data.preview} />
      <AiActions aiMode="live" canImprove canDescribe loadingAction={null} {...aiCallbacks} />
      <Alert variant="destructive">
        <AlertDescription>{data.aiFailureError}</AlertDescription>
      </Alert>
      <TokenSavings {...data.savings} />
      <OcrResult
        text={data.extractedText}
        copyStatus="idle"
        onCopy={fn()}
        activeVersion="ocr"
        availableVersions={['ocr']}
        onSelectVersion={fn()}
      />
    </Shell>
  ),
}
