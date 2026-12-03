import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Step {
  /** Identificador del paso. */
  id: string
  /** Nombre corto del paso. */
  label: string
  /** Ayuda bajo el nombre. */
  hint: string
  /** Avance del paso. */
  status: 'done' | 'current' | 'pending'
}

interface StepsProps {
  /** Pasos en orden. */
  steps: readonly Step[]
}

export function Steps({ steps }: StepsProps) {
  return (
    <div data-slot="steps" className="@container/steps">
      <ol aria-label="Pasos" className="grid grid-cols-3 gap-2">
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={step.status === 'current' ? 'step' : undefined}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1 rounded-lg border border-border bg-card p-2 text-center @xl/steps:flex-row @xl/steps:gap-3 @xl/steps:px-3 @xl/steps:text-left',
              step.status === 'current' && 'border-primary ring-1 ring-primary',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-sm font-semibold text-muted-foreground',
                step.status !== 'pending' && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {step.status === 'done' ? <Check className="size-4" /> : index + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-xs font-medium @xl/steps:text-sm">
                {step.label}
                {step.status === 'done' && <span className="sr-only"> (completado)</span>}
              </span>
              <span className="hidden text-xs text-muted-foreground @xl/steps:block">{step.hint}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
