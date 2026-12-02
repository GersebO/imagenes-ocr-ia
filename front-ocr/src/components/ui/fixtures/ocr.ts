// Datos de ejemplo de la aplicación. Solo para historias.
import { ImageUp } from 'lucide-react'

export const brand = {
  name: 'OCR Tokens',
  src: '/brand/logo.svg',
  srcDark: '/brand/logo-dark.svg',
  href: '/convert',
}

export const navItems = [{ id: 'convert', href: '/convert', label: 'Convertir imagen', icon: ImageUp }]

export const extractedText = 'Informe trimestral\n\nLas ventas crecieron un 12 % respecto del año anterior.'

export const savings = { imageTokens: 1944, textTokens: 590, savingPercent: 70 }

export const noSavings = { imageTokens: 330, textTokens: 495, savingPercent: -50 }

export const noText = { imageTokens: 1944, textTokens: null, savingPercent: null }

/** Imagen de ejemplo en línea: las historias no dependen de archivos ni de la red. */
export const preview = {
  name: 'captura.png',
  url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="gainsboro"/><text x="20" y="95" font-size="20">Informe trimestral</text></svg>',
}

export const screenTitle = 'Convertir imagen'

export const severalImages = 'Solo se procesa una imagen por vez'

export const connectionError = 'No se pudo conectar con el servidor'

export const actions = { copy: 'Copiar texto', select: 'Seleccionar imagen' }
