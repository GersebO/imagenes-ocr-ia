// Átomo propio (no es de shadcn)
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SpinnerProps {
  /** Clases adicionales para el ícono. */
  className?: string
}

export function Spinner({ className }: SpinnerProps) {
  return (
    <div data-slot="spinner" role="status" aria-label="Cargando" className="flex items-center justify-center py-2">
      <Loader2 className={cn('h-6 w-6 animate-spin text-muted-foreground', className)} />
    </div>
  )
}
