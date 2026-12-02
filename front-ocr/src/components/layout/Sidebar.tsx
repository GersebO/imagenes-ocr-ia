'use client'

import { ImageUp } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { AppSidebar, type NavEntry } from '@/components/ui/organisms/app-sidebar'

// Sin roles: la aplicación no tiene login (DV-02)
const navItems: NavEntry[] = [{ id: 'convert', href: '/convert', label: 'Convertir imagen', icon: ImageUp }]

export const Sidebar: React.FC<{ orientation?: 'vertical' | 'horizontal' }> = ({ orientation }) => {
  const pathname = usePathname()
  const activeId = navItems.find((item) => pathname.startsWith(item.href))?.id ?? ''

  return <AppSidebar items={navItems} activeId={activeId} orientation={orientation} />
}
