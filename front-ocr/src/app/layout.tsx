import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'OCR Tokens',
  description: 'Convierte imágenes en texto para ahorrar tokens',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="h-full">{children}</body>
    </html>
  )
}
