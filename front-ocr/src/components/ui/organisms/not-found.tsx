import Link from 'next/link'
import { Button } from '@/components/ui/atoms/button'

interface NotFoundProps {
  /** Destino del enlace de regreso. */
  href: string
}

export function NotFound({ href }: NotFoundProps) {
  return (
    <main data-slot="not-found" className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-heading text-xl font-semibold">Página no encontrada</h1>
      <Button asChild>
        <Link href={href}>Volver al inicio</Link>
      </Button>
    </main>
  )
}
