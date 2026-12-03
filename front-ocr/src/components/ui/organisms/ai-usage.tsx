import { Badge } from '@/components/ui/atoms/badge'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'

interface AiTokenUsage {
  /** Tokens de entrada informados por el servicio de IA. */
  inputTokens: number
  /** Tokens de salida informados por el servicio de IA. */
  outputTokens: number
  /** Suma de tokens de entrada y salida. */
  totalTokens: number
}

interface AiUsageProps {
  /** Consumo de la última operación de IA ejecutada sobre la imagen actual. */
  lastUsage: AiTokenUsage
  /** Consumo acumulado de todas las operaciones de IA sobre la imagen actual. */
  accumulatedUsage: AiTokenUsage
  /** Origen del resultado: servicio externo real o cliente simulado. */
  aiMode: 'live' | 'mock'
}

const numberFormat = new Intl.NumberFormat('es-CL')

function UsageBlock({ title, usage }: { title: string; usage: AiTokenUsage }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-1 rounded-lg border border-border p-3">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <span className="text-lg font-semibold tabular-nums">{numberFormat.format(usage.totalTokens)} tokens</span>
      <span className="text-xs tabular-nums text-muted-foreground">
        Entrada: {numberFormat.format(usage.inputTokens)} · Salida: {numberFormat.format(usage.outputTokens)}
      </span>
    </div>
  )
}

export function AiUsage({ lastUsage, accumulatedUsage, aiMode }: AiUsageProps) {
  return (
    <section data-slot="ai-usage" aria-label="Consumo de la mini IA" className="@container/ai-usage">
      <Card>
        <CardHeader>
          <CardTitle>Consumo de la mini IA</CardTitle>
          <CardAction>
            <Badge variant={aiMode === 'mock' ? 'warning' : 'secondary'}>
              {aiMode === 'mock' ? 'IA simulada' : 'IA externa'}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            Tokens gastados por la mini IA (separado del ahorro estimado hacia Claude).
          </p>
          <div className="grid grid-cols-1 gap-3 @lg/ai-usage:grid-cols-2">
            <UsageBlock title="Última operación" usage={lastUsage} />
            <UsageBlock title="Acumulado de la imagen" usage={accumulatedUsage} />
          </div>
          <p className="text-xs text-muted-foreground">
            {aiMode === 'live'
              ? 'Resultado generado con servicio externo de IA (el contenido salió del equipo)'
              : 'IA en modo simulado: los resultados de IA son de prueba y no salen del equipo'}
          </p>
        </CardContent>
      </Card>
    </section>
  )
}
