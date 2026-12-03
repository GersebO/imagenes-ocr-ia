import { Eye, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/atoms/badge'
import { Button } from '@/components/ui/atoms/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'
import { Spinner } from '@/components/ui/atoms/spinner'

type AiActionsMode = 'live' | 'mock' | 'disabled'

interface AiActionsProps {
  /** Estado actual de la mini IA informado por el backend. */
  aiMode: AiActionsMode
  /** Indica si existe texto OCR disponible para mejorar. */
  canImprove: boolean
  /** Indica si existe una imagen cargada disponible para describir. */
  canDescribe: boolean
  /** Acción de IA en curso, o null si está inactiva. */
  loadingAction: 'improve' | 'describe' | null
  /** Deshabilita los controles mientras otra operación (p. ej. OCR) está en curso. */
  disabled?: boolean
  /** Solicita mejorar el texto del OCR en Markdown. */
  onImprove: () => void
  /** Solicita describir la imagen actual. */
  onDescribe: () => void
}

const MODE_BADGE: Record<AiActionsMode, { label: string; variant: 'secondary' | 'warning' | 'outline' }> = {
  live: { label: 'IA externa', variant: 'secondary' },
  mock: { label: 'IA simulada', variant: 'warning' },
  disabled: { label: 'Solo OCR local', variant: 'outline' },
}

export function AiActions({
  aiMode,
  canImprove,
  canDescribe,
  loadingAction,
  disabled = false,
  onImprove,
  onDescribe,
}: AiActionsProps) {
  const isBusy = loadingAction !== null
  const isUnavailable = aiMode === 'disabled'
  const badge = MODE_BADGE[aiMode]

  return (
    <Card data-slot="ai-actions" className="@container/ai-actions">
      <CardHeader>
        <CardTitle>Mini IA</CardTitle>
        <CardAction>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 @lg/ai-actions:flex-row">
          <Button
            variant="secondary"
            disabled={isUnavailable || !canImprove || isBusy || disabled}
            onClick={onImprove}
          >
            <Sparkles aria-hidden />
            Mejorar texto (IA externa)
          </Button>
          <Button
            variant="outline"
            disabled={isUnavailable || !canDescribe || isBusy || disabled}
            onClick={onDescribe}
          >
            <Eye aria-hidden />
            Describir imagen (IA externa)
          </Button>
        </div>

        {loadingAction && (
          <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner />
            <span>
              {loadingAction === 'improve' ? 'Mejorando texto con IA…' : 'Describiendo imagen con IA…'}
            </span>
          </div>
        )}

        {aiMode === 'disabled' && (
          <p role="status" className="text-sm text-muted-foreground">
            IA no configurada: solo OCR local disponible
          </p>
        )}

        {aiMode === 'mock' && (
          <p role="status" className="text-sm text-warning">
            IA en modo simulado: los resultados de IA son de prueba y no salen del equipo
          </p>
        )}
      </CardContent>
    </Card>
  )
}
