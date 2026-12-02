import { Sidebar } from '@/components/layout/Sidebar'
import { AppShell } from '@/components/ui/templates/app-shell'
import { brand } from '@/config/brand'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell brand={brand} title="Convertir imagen" sidebar={<Sidebar />} tabBar={<Sidebar orientation="horizontal" />}>
      {children}
    </AppShell>
  )
}
