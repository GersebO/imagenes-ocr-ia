'use client'

import { ImageUp } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/atoms/button'
import { Card, CardContent } from '@/components/ui/atoms/card'
import { Spinner } from '@/components/ui/atoms/spinner'
import { cn } from '@/lib/utils'

interface ImageDropzoneProps {
  /** Vista previa de la imagen cargada. */
  preview?: { url: string; name: string } | null
  /** Muestra «Convirtiendo imagen…» y no acepta imágenes. */
  loading?: boolean
  /** Deshabilita la carga de nuevas imágenes sin mostrar el mensaje de OCR (p. ej. mientras corre IA). */
  disabled?: boolean
  /** Archivos soltados, pegados o seleccionados. La validación la hace quien recibe. */
  onFiles: (files: File[]) => void
  /** Se pegó algo que no contiene archivos. */
  onEmptyPaste: () => void
}

export function ImageDropzone({
  preview,
  loading = false,
  disabled = false,
  onFiles,
  onEmptyPaste,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const blocked = loading || disabled

  // Ctrl+V funciona en cualquier parte de la pantalla, no solo con la zona enfocada
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      event.preventDefault()
      if (blocked) return
      const files = Array.from(event.clipboardData?.files ?? [])
      if (files.length > 0) onFiles(files)
      else onEmptyPaste()
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [blocked, onFiles, onEmptyPaste])

  const emit = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (!blocked && files.length > 0) onFiles(files)
  }

  return (
    <Card data-slot="image-dropzone">
      <CardContent>
        <div
          role="region"
          aria-label="Zona para cargar la imagen"
          aria-busy={loading}
          onDragOver={(event) => {
            event.preventDefault()
            if (!blocked) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            emit(event.dataTransfer.files)
          }}
          className={cn(
            'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border p-6 text-center transition-colors',
            dragging && !blocked && 'border-primary bg-muted',
          )}
        >
          {preview ? (
            <figure className="flex flex-col items-center gap-1">
              <Image
                src={preview.url}
                alt={`Vista previa de ${preview.name}`}
                width={320}
                height={180}
                unoptimized
                className="h-auto max-h-48 w-auto max-w-full object-contain"
              />
              <figcaption className="text-xs break-all text-muted-foreground">{preview.name}</figcaption>
            </figure>
          ) : (
            <ImageUp aria-hidden className="size-10 text-muted-foreground" />
          )}

          {loading ? (
            <div className="flex items-center gap-2">
              <Spinner />
              <p>Convirtiendo imagen…</p>
            </div>
          ) : (
            <p className="text-muted-foreground">Arrastra una imagen, pégala con Ctrl+V o selecciónala</p>
          )}

          <Button variant="outline" disabled={blocked} onClick={() => inputRef.current?.click()}>
            Seleccionar imagen
          </Button>
          <input
            ref={inputRef}
            type="file"
            aria-label="Archivo de imagen"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={blocked}
            className="hidden"
            onChange={(event) => {
              emit(event.target.files)
              // Permite volver a elegir el mismo archivo
              event.target.value = ''
            }}
          />
        </div>
      </CardContent>
    </Card>
  )
}
