import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

export interface NavEntry {
  /** Identificador de la opción. */
  id: string
  /** Destino del enlace. */
  href: string
  /** Texto visible. */
  label: string
  /** Ícono junto al texto. */
  icon: LucideIcon
}

const navVariants = cva('flex gap-1', {
  variants: {
    orientation: {
      vertical: 'flex-col',
      horizontal: 'flex-row justify-around',
    },
  },
  defaultVariants: { orientation: 'vertical' },
})

interface AppSidebarProps extends VariantProps<typeof navVariants> {
  /** Opciones del menú. */
  items: NavEntry[]
  /** Opción activa. */
  activeId: string
}

/** Menú de la aplicación: lateral en escritorio y barra inferior en móvil. */
export function AppSidebar({ items, activeId, orientation }: AppSidebarProps) {
  return (
    <nav data-slot="app-sidebar" aria-label="Menú principal" className={cn(navVariants({ orientation }))}>
      {items.map(({ id, href, label, icon: Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={id === activeId ? 'page' : undefined}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium"
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
