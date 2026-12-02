import { Copy } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { Button } from '@/components/ui/atoms/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'
import { Textarea } from '@/components/ui/atoms/textarea'

interface OcrResultProps {
  /** Texto extraído; vacío si no se detectó texto. */
  text: string
  /** Resultado del último intento de copia. */
  copyStatus: 'idle' | 'copied' | 'failed'
  /** Se pidió copiar el texto. */
  onCopy: () => void
}

export function OcrResult({ text, copyStatus, onCopy }: OcrResultProps) {
  return (
    <Card data-slot="ocr-result">
      <CardHeader>
        <CardTitle>Texto extraído</CardTitle>
        <CardAction>
          <Button onClick={onCopy} disabled={!text}>
            <Copy aria-hidden />
            Copiar texto
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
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
