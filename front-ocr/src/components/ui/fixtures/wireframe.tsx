// Zonas vacías para los templates. Solo para historias.
import type { ComponentType } from 'react'

export function Slot({ name, className = '' }: { name: string; className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted p-4 text-sm text-muted-foreground ${className}`}
    >
      {name}
    </div>
  )
}

/** Marco de pantalla con un tamaño fijo. */
export function frame(width: number, height: number) {
  return function Frame(Story: ComponentType) {
    return (
      <div style={{ width, height }} className="overflow-hidden rounded-xl shadow-lg">
        <Story />
      </div>
    )
  }
}
