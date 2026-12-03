import type { ReactNode } from 'react'

interface WorkspaceProps {
  /** Avance del flujo, a todo el ancho. */
  header: ReactNode
  /** Columna de la imagen de origen. */
  source: ReactNode
  /** Columna de resultados; sin ella el origen ocupa todo el ancho. */
  result?: ReactNode
}

/** Imagen y resultado lado a lado cuando hay espacio; en una columna cuando no. */
export function Workspace({ header, source, result }: WorkspaceProps) {
  return (
    <div data-slot="workspace" className="@container/workspace flex min-w-0 flex-col gap-4">
      {header}
      <div
        className={
          result
            ? 'grid grid-cols-1 items-start gap-4 @4xl/workspace:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
            : 'grid grid-cols-1'
        }
      >
        <div data-slot="workspace-source" className="flex min-w-0 flex-col gap-4 @4xl/workspace:sticky @4xl/workspace:top-0">
          {source}
        </div>
        {result && (
          <div data-slot="workspace-result" className="flex min-w-0 flex-col gap-4">
            {result}
          </div>
        )}
      </div>
    </div>
  )
}
