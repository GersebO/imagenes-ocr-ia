import { cva, type VariantProps } from 'class-variance-authority'
import { Card, CardContent } from '@/components/ui/atoms/card'
import { cn } from '@/lib/utils'

const valueVariants = cva('text-2xl font-semibold tabular-nums', {
  variants: {
    tone: {
      default: 'text-foreground',
      success: 'text-success',
      warning: 'text-warning',
    },
  },
  defaultVariants: { tone: 'default' },
})

interface StatCardProps extends VariantProps<typeof valueVariants> {
  /** Rótulo de la cifra. */
  label: string
  /** Cifra ya formateada. */
  value: string
  /** Marca bajo la cifra, por ejemplo «estimado». */
  note: string
  /** Clases adicionales. */
  className?: string
}

export function StatCard({ label, value, note, tone, className }: StatCardProps) {
  return (
    <Card data-slot="stat-card" role="group" aria-label={label} size="sm" className={className}>
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn(valueVariants({ tone }))}>{value}</span>
        <span className="text-xs text-muted-foreground">{note}</span>
      </CardContent>
    </Card>
  )
}
