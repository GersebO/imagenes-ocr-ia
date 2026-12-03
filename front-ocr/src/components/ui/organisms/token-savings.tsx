import { TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { StatCard } from '@/components/ui/molecules/stat-card'

interface TokenSavingsProps {
  /** Tokens estimados de enviar la imagen. */
  imageTokens: number
  /** Tokens estimados del texto; null si no hay texto. */
  textTokens: number | null
  /** Porcentaje de ahorro; puede ser cero o negativo; null si no hay texto. */
  savingPercent: number | null
  /** El texto es ilegible: la cifra de ahorro no se destaca. */
  unreliable?: boolean
}

const NOTE = 'estimado'
const UNRELIABLE_NOTE = 'no confiable: texto ilegible'
const NOT_AVAILABLE = '—'
const numberFormat = new Intl.NumberFormat('es-CL')

export function TokenSavings({ imageTokens, textTokens, savingPercent, unreliable = false }: TokenSavingsProps) {
  const noSaving = !unreliable && savingPercent !== null && savingPercent <= 0

  return (
    <section data-slot="token-savings" aria-label="Ahorro de tokens" className="@container/savings flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 @md/savings:grid-cols-3">
        <StatCard label="Tokens de la imagen" value={numberFormat.format(imageTokens)} note={NOTE} />
        <StatCard
          label="Tokens del texto"
          value={textTokens === null ? NOT_AVAILABLE : numberFormat.format(textTokens)}
          note={NOTE}
        />
        <StatCard
          label="Ahorro"
          value={savingPercent === null ? NOT_AVAILABLE : `${numberFormat.format(savingPercent)} %`}
          note={unreliable ? UNRELIABLE_NOTE : NOTE}
          tone={unreliable || savingPercent === null ? 'default' : noSaving ? 'warning' : 'success'}
        />
      </div>
      {noSaving && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertDescription>El texto no ahorra tokens: conviene enviar la imagen</AlertDescription>
        </Alert>
      )}
    </section>
  )
}
