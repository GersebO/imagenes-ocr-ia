import { Eye, RotateCcw, Sparkles } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/atoms/alert'
import { Button } from '@/components/ui/atoms/button'
import { Spinner } from '@/components/ui/atoms/spinner'

export interface AiRequestState {
  /** Estado de la mini IA informado por el backend. */
  mode: 'live' | 'mock' | 'disabled'
  /** Esta acción está en curso. */
  loading: boolean
  /** Hay otra acción de IA en curso. */
  busy: boolean
  /** Existe el dato que la acción necesita (texto del OCR o imagen). */
  canRun: boolean
  /** Mensaje del último intento fallido de esta acción, o null. */
  error: string | null
  /** Solicita o repite la acción. */
  onRun: () => void
}

interface AiVersionPanelProps extends AiRequestState {
  /** Acción que genera el contenido de la pestaña. */
  action: 'improve' | 'describe'
  /** Resultado ya generado; sin él se explica la acción. */
  children?: ReactNode
}

const COPY = {
  improve: {
    icon: Sparkles,
    button: 'Mejorar texto (IA externa)',
    explanation:
      'La IA ordena el texto del OCR en Markdown y corrige errores evidentes de lectura, sin agregar ni quitar contenido.',
    external: 'Al pulsar el botón, el texto se envía a un servicio externo de IA (sale del equipo).',
    loading: 'Mejorando texto con IA…',
    failure: 'No se pudo mejorar el texto',
    unavailable: 'No hay texto del OCR para mejorar. Prueba con «Descripción».',
  },
  describe: {
    icon: Eye,
    button: 'Describir imagen (IA externa)',
    explanation:
      'La IA describe en español lo que muestra la imagen: útil para gráficos, fotos y diagramas, o cuando el OCR no sirve.',
    external: 'Al pulsar el botón, la imagen se envía a un servicio externo de IA (sale del equipo).',
    loading: 'Describiendo imagen con IA…',
    failure: 'No se pudo describir la imagen',
    unavailable: 'No hay una imagen para describir.',
  },
} as const

const WRAP = 'h-auto min-h-9 max-w-full self-start py-1.5 whitespace-normal'

export function AiVersionPanel({ action, mode, loading, busy, canRun, error, onRun, children }: AiVersionPanelProps) {
  const copy = COPY[action]
  const Icon = copy.icon
  const hasResult = Boolean(children)
  const blocked = mode === 'disabled' || !canRun || loading || busy
  const rootRef = useRef<HTMLDivElement>(null)
  // El botón pulsado desaparece mientras carga: el foco queda en el panel y no se pierde
  const run = () => {
    rootRef.current?.focus()
    onRun()
  }

  return (
    <div
      ref={rootRef}
      data-slot="ai-version-panel"
      tabIndex={-1}
      className="flex min-w-0 flex-col gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      {loading && (
        <div role="status" className="flex items-center gap-3 rounded-lg bg-muted p-3">
          <Spinner />
          <span className="flex flex-col">
            <span className="font-medium">{copy.loading}</span>
            <span className="text-xs text-muted-foreground">Puede tardar hasta un minuto.</span>
          </span>
        </div>
      )}

      {error && !loading && (
        <Alert variant="destructive">
          <AlertTitle>{copy.failure}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>{error}</span>
            <Button variant="outline" className={WRAP} disabled={blocked} onClick={run}>
              <RotateCcw aria-hidden />
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {children}

      {!hasResult && !loading && (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border p-4">
          <p>{copy.explanation}</p>
          {mode === 'live' && <p className="text-xs text-muted-foreground">{copy.external}</p>}
          {!canRun && <p className="text-sm text-muted-foreground">{copy.unavailable}</p>}
          {!error && (
            <Button className={WRAP} disabled={blocked} onClick={run}>
              <Icon aria-hidden />
              {copy.button}
            </Button>
          )}
        </div>
      )}

      {hasResult && !loading && !error && (
        <Button variant="outline" className={WRAP} disabled={blocked} onClick={run}>
          <RotateCcw aria-hidden />
          Volver a generar (IA externa)
        </Button>
      )}

      {mode === 'disabled' && (
        <p role="status" className="text-sm text-muted-foreground">
          IA no configurada: solo OCR local disponible
        </p>
      )}
      {mode === 'mock' && (
        <p role="status" className="text-sm text-warning">
          IA en modo simulado: los resultados de IA son de prueba y no salen del equipo
        </p>
      )}
    </div>
  )
}
