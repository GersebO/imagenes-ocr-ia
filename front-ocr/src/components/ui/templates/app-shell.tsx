import type { ReactNode } from 'react'
import { Logo, type LogoBrand } from '@/components/ui/atoms/logo'

interface AppShellProps {
  /** Datos de marca. */
  brand: LogoBrand
  /** Título de la pantalla. */
  title: string
  /** Menú lateral (escritorio). */
  sidebar: ReactNode
  /** Barra inferior (móvil). */
  tabBar: ReactNode
  /** Contenido de la pantalla, en una columna centrada. */
  children: ReactNode
}

/** Estructura de toda la aplicación. Se adapta al ancho disponible con container queries. */
export function AppShell({ brand, title, sidebar, tabBar, children }: AppShellProps) {
  return (
    <div data-slot="app-shell" className="@container/shell h-full min-h-dvh">
      <div className="flex h-full min-h-dvh flex-col bg-background @3xl/shell:flex-row">
        <a
          href="#contenido"
          className="sr-only z-10 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        >
          Saltar al contenido
        </a>

        <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground @3xl/shell:flex">
          <Logo {...brand} />
          {sidebar}
        </aside>

        <div className="border-b border-border p-4 @3xl/shell:hidden">
          <Logo {...brand} />
        </div>

        <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto p-3 @md/shell:p-4 @3xl/shell:p-8">
          <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4">
            <h1 className="font-heading text-xl font-semibold">{title}</h1>
            {children}
          </div>
        </main>

        <div className="border-t border-sidebar-border bg-sidebar p-2 text-sidebar-foreground @3xl/shell:hidden">
          {tabBar}
        </div>
      </div>
    </div>
  )
}
