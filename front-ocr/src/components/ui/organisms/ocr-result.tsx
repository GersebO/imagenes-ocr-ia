import { Copy, Eye, TriangleAlert } from 'lucide-react'
import { useRef } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/atoms/alert'
import { Badge } from '@/components/ui/atoms/badge'
import { Button } from '@/components/ui/atoms/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/atoms/tabs'
import { Textarea } from '@/components/ui/atoms/textarea'
import { FormattedText } from '@/components/ui/molecules/formatted-text'
import { type AiRequestState, AiVersionPanel } from './ai-version-panel'

type OcrResultVersion = 'ocr' | 'improved' | 'description'

interface OcrResultProps {
  /** Versión visible (S-4). */
  activeVersion: OcrResultVersion
  /** Cambia la versión visible. */
  onSelectVersion: (version: OcrResultVersion) => void
  /** Texto del OCR; vacío si no se detectó texto; null si la extracción falló. */
  ocrText: string | null
  /** Texto mejorado en Markdown; null si aún no se generó. */
  improvedText: string | null
  /** Descripción en Markdown simple; null si aún no se generó. */
  descriptionText: string | null
  /** Estado de «Mejorar texto». */
  improve: AiRequestState
  /** Estado de «Describir imagen». */
  describe: AiRequestState
  /** El texto del OCR es casi solo ruido. */
  unreadable?: boolean
  /** Origen de la versión visible cuando proviene de la mini IA. */
  aiOrigin?: 'live' | 'mock' | null
  /** Resultado del último intento de copia. */
  copyStatus: 'idle' | 'copied' | 'failed'
  /** Se pidió copiar la versión visible. */
  onCopy: () => void
}

const TEXT_CLASS = 'max-h-[28rem] min-h-40'

export function OcrResult({
  activeVersion,
  onSelectVersion,
  ocrText,
  improvedText,
  descriptionText,
  improve,
  describe,
  unreadable = false,
  aiOrigin = null,
  copyStatus,
  onCopy,
}: OcrResultProps) {
  const descriptionTab = useRef<HTMLButtonElement>(null)
  const activeText = { ocr: ocrText, improved: improvedText, description: descriptionText }[activeVersion]

  return (
    <Card data-slot="ocr-result" className="@container/ocr-result min-w-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>
            <h2>Resultado</h2>
          </CardTitle>
          {aiOrigin === 'live' && <Badge variant="secondary">IA externa</Badge>}
          {aiOrigin === 'mock' && <Badge variant="warning">IA simulada</Badge>}
        </div>
        <Button onClick={onCopy} disabled={!activeText}>
          <Copy aria-hidden />
          Copiar texto
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Tabs value={activeVersion} onValueChange={(value) => onSelectVersion(value as OcrResultVersion)}>
          <TabsList aria-label="Versiones del resultado">
            <TabsTrigger value="ocr">OCR</TabsTrigger>
            <TabsTrigger value="improved">Mejorado</TabsTrigger>
            <TabsTrigger ref={descriptionTab} value="description">
              Descripción
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ocr" className="flex flex-col gap-3">
            {unreadable && (
              <Alert variant="warning">
                <TriangleAlert aria-hidden />
                <AlertTitle>El texto extraído parece ilegible</AlertTitle>
                <AlertDescription className="flex flex-col gap-2">
                  <span>Son casi solo símbolos. Para esta imagen conviene usar «Describir imagen».</span>
                  <Button
                    variant="outline"
                    className="h-auto min-h-9 max-w-full self-start py-1.5 whitespace-normal"
                    onClick={() => {
                      onSelectVersion('description')
                      descriptionTab.current?.focus()
                    }}
                  >
                    <Eye aria-hidden />
                    Ir a Describir imagen
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {ocrText ? (
              <Textarea aria-label="Texto extraído" value={ocrText} readOnly className={TEXT_CLASS} />
            ) : (
              <p className="text-muted-foreground">
                {ocrText === null ? 'No hay texto extraído.' : 'No se detectó texto en la imagen.'} Puedes pedir una
                descripción en la pestaña «Descripción».
              </p>
            )}
          </TabsContent>

          <TabsContent value="improved">
            <AiVersionPanel action="improve" {...improve}>
              {improvedText !== null && (
                <Textarea aria-label="Texto mejorado" value={improvedText} readOnly className={TEXT_CLASS} />
              )}
            </AiVersionPanel>
          </TabsContent>

          <TabsContent value="description">
            <AiVersionPanel action="describe" {...describe}>
              {descriptionText !== null && <FormattedText source={descriptionText} label="Descripción de la imagen" />}
            </AiVersionPanel>
          </TabsContent>
        </Tabs>

        {aiOrigin === 'live' && (
          <p className="text-xs text-muted-foreground">
            Resultado generado con servicio externo de IA (el contenido salió del equipo)
          </p>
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
