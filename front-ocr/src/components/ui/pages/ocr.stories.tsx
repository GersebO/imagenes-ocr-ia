// Pantallas completas con datos de ejemplo. Las pages reales están en src/app/.
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ComponentProps, ComponentType, ReactNode } from 'react'
import { expect, fn } from 'storybook/test'
import * as data from '../fixtures/ocr'
import { frame } from '../fixtures/wireframe'
import { Steps } from '../molecules/steps'
import { AiUsage } from '../organisms/ai-usage'
import { AppSidebar } from '../organisms/app-sidebar'
import { ImageDropzone } from '../organisms/image-dropzone'
import { OcrResult } from '../organisms/ocr-result'
import { TokenSavings } from '../organisms/token-savings'
import { AppShell } from '../templates/app-shell'
import { Workspace } from '../templates/workspace'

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
const resultArgs = {
  onSelectVersion: fn(),
  ocrText: data.extractedText,
  improvedText: null,
  descriptionText: null,
  improve: data.aiIdle,
  describe: data.aiIdle,
  copyStatus: 'idle' as const,
  onCopy: fn(),
}
const header = <Steps steps={data.steps} />

type ResultProps = Partial<ComponentProps<typeof OcrResult>>

function Screen({ savings = data.savings, unreliable = false, usage = false, ...props }: ResultProps & {
  savings?: typeof data.savings | typeof data.noText
  unreliable?: boolean
  usage?: boolean
}) {
  return (
    <Shell>
      <Workspace
        header={header}
        source={<ImageDropzone {...dropzone} preview={data.preview} />}
        result={
          <>
            <OcrResult {...resultArgs} activeVersion="ocr" {...props} />
            <TokenSavings {...savings} unreliable={unreliable} />
            {usage && <AiUsage lastUsage={data.lastAiUsage} accumulatedUsage={data.accumulatedAiUsage} aiMode="live" />}
          </>
        }
      />
    </Shell>
  )
}

/** Antes de cargar una imagen. */
export const Initial: Story = {
  name: '01 Inicial',
  decorators: [desktop],
  render: () => (
    <Shell>
      <Workspace header={header} source={<ImageDropzone {...dropzone} />} />
    </Shell>
  ),
}

/** Mientras se procesa la imagen. */
export const Converting: Story = {
  name: '02 Convirtiendo',
  decorators: [desktop],
  render: () => (
    <Shell>
      <Workspace header={header} source={<ImageDropzone {...dropzone} preview={data.preview} loading />} />
    </Shell>
  ),
}

/** Conversión terminada. */
export const WithResult: Story = { name: '03 Con resultado', decorators: [desktop], render: () => <Screen /> }

/** El texto cuesta más que la imagen. */
export const WithoutSaving: Story = {
  name: '04 Sin ahorro',
  decorators: [desktop],
  render: () => <Screen savings={data.noSavings} />,
}

/** La imagen no tiene texto en OCR, pero permite describirla con IA. */
export const WithoutText: Story = {
  name: '05 Sin texto',
  decorators: [desktop],
  render: () => <Screen ocrText="" savings={data.noText} />,
}

/** La API no responde. */
export const WithError: Story = {
  name: '06 Error',
  decorators: [desktop],
  render: () => (
    <Shell>
      <Workspace
        header={header}
        source={
          <ImageDropzone {...dropzone} preview={data.preview} error={{ message: data.connectionError, onRetry: fn() }} />
        }
      />
    </Shell>
  ),
}

/** El resultado a 360px. */
export const Mobile: Story = {
  name: '07 Móvil con resultado',
  decorators: [frame(360, 844)],
  render: () => <Screen ocrText={data.unreadableText} unreadable unreliable usage />,
  play: async ({ canvasElement }) => {
    const main = canvasElement.querySelector('main')!
    await expect(main.scrollWidth).toBeLessThanOrEqual(main.clientWidth)
  },
}

/** Versión mejorada con IA y consumo separado del ahorro. */
export const WithAiVersions: Story = {
  name: '08 Con versiones de IA',
  decorators: [desktop],
  render: () => (
    <Screen activeVersion="improved" improvedText={data.improvedText} aiOrigin="live" savings={data.improvedSavings} usage />
  ),
}

/** Fallo de IA conservando intacto el resultado del OCR (RQ-17). */
export const WithAiErrorKeepingOcr: Story = {
  name: '09 Error de IA conservando OCR',
  decorators: [desktop],
  render: () => <Screen activeVersion="improved" improve={{ ...data.aiIdle, error: data.aiFailureError }} />,
}

/** El OCR solo obtuvo ruido. */
export const Unreadable: Story = {
  name: '10 Texto ilegible',
  decorators: [desktop],
  render: () => <Screen ocrText={data.unreadableText} unreadable unreliable />,
}

/** Sin clave de IA: las pestañas lo explican. */
export const AiDisabled: Story = {
  name: '11 IA no configurada',
  decorators: [desktop],
  render: () => <Screen activeVersion="description" describe={{ ...data.aiIdle, mode: 'disabled' }} />,
}
