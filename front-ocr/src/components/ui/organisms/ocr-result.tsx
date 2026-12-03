import { Copy } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { Badge } from '@/components/ui/atoms/badge'
import { Button } from '@/components/ui/atoms/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'
import { Textarea } from '@/components/ui/atoms/textarea'

type OcrResultVersion = 'ocr' | 'improved' | 'description'

interface OcrResultProps {
  /** Texto de la versión elegida; vacío si no se detectó texto en OCR. */
  text: string
  /** Resultado del último intento de copia. */
  copyStatus: 'idle' | 'copied' | 'failed'
  /** Se pidió copiar el texto de la versión elegida. */
  onCopy: () => void
  /** Versión actualmente visible (S-4). */
  activeVersion?: OcrResultVersion
  /** Versiones disponibles para la imagen actual. */
  availableVersions?: readonly OcrResultVersion[]
  /** Cambia la versión seleccionada en el selector. */
  onSelectVersion?: (version: OcrResultVersion) => void
  /** Origen de la versión actual cuando proviene de mini IA. */
  aiOrigin?: 'live' | 'mock' | null
}

const VERSION_OPTIONS: readonly { key: OcrResultVersion; label: string }[] = [
  { key: 'ocr', label: 'OCR' },
  { key: 'improved', label: 'Mejorado' },
  { key: 'description', label: 'Descripción' },
]

export function OcrResult({
  text,
  copyStatus,
  onCopy,
  activeVersion = 'ocr',
  availableVersions = ['ocr'],
  onSelectVersion,
  aiOrigin = null,
}: OcrResultProps) {
  const showExternalNotice = activeVersion !== 'ocr' && aiOrigin === 'live'
  const showMockNotice = activeVersion !== 'ocr' && aiOrigin === 'mock'

  return (
    <Card data-slot="ocr-result" className="@container/ocr-result">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Texto extraído</CardTitle>
          {showExternalNotice && <Badge variant="secondary">IA externa</Badge>}
          {showMockNotice && <Badge variant="warning">IA simulada</Badge>}
        </div>
        <CardAction>
          <Button onClick={onCopy} disabled={!text}>
            <Copy aria-hidden />
            Copiar texto
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {onSelectVersion && (
          <div
            role="tablist"
            aria-label="Versiones del resultado"
            className="flex flex-wrap items-center gap-2"
          >
            {VERSION_OPTIONS.map((option) => {
              const isAvailable = availableVersions.includes(option.key)
              const isSelected = activeVersion === option.key
              return (
                <Button
                  key={option.key}
                  type="button"
                  role="tab"
                  size="sm"
                  aria-selected={isSelected}
                  variant={isSelected ? 'default' : 'outline'}
                  disabled={!isAvailable}
                  onClick={() => onSelectVersion(option.key)}
                >
                  {option.label}
                </Button>
              )
            })}
          </div>
        )}

        {showExternalNotice && (
          <p className="text-xs text-muted-foreground">
            Resultado generado con servicio externo de IA (el contenido salió del equipo)
          </p>
        )}

        {text ? (
          <Textarea aria-label="Texto extraído" value={text} readOnly className="max-h-96 min-h-40" />
        ) : (
          <p className="text-muted-foreground">No se detectó texto en la imagen</p>
        )}
        <p role="status" className="text-success">
          {copyStatus === 'copied' ? 'Texto copiado' : ''}
        </p>
        {copyStatus === 'failed' && (
          <Alert variant="destructive">
            <AlertDescription>No se pudo copiar. Selecciona el texto y cópialo manualmente</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
