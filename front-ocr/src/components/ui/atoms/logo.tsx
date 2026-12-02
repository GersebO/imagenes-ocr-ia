// Átomo propio. Solo lo usan los templates de página.
import { ScanText } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

export interface LogoBrand {
  /** Nombre del producto. */
  name: string
  /** Imagen para fondo claro. Sin ella se muestra un ícono. */
  src?: string
  /** Imagen para fondo oscuro. */
  srcDark?: string
  /** Destino del enlace. Sin él, el logo no es enlace. */
  href?: string
}

interface LogoProps extends LogoBrand {
  /** Tono según el fondo. */
  tone?: 'light' | 'dark'
  /** Clases adicionales. */
  className?: string
}

export function Logo({ name, src, srcDark, href, tone = 'light', className }: LogoProps) {
  const image = tone === 'dark' ? (srcDark ?? src) : src
  const content = (
    <span data-slot="logo" className={cn('flex items-center gap-2 font-semibold', className)}>
      {image ? (
        <Image src={image} alt="" width={28} height={28} unoptimized />
      ) : (
        <ScanText aria-hidden className="size-7" />
      )}
      {name}
    </span>
  )

  return href ? <Link href={href}>{content}</Link> : content
}
