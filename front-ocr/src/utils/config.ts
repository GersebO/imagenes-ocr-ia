// Next.js solo reemplaza en el bundle los accesos LITERALES a process.env.
function requireValue(key: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Variable de entorno requerida no encontrada: ${key}`)
  }
  return value
}

export const config = {
  apiUrl: requireValue('NEXT_PUBLIC_API_URL', process.env.NEXT_PUBLIC_API_URL),
} as const
