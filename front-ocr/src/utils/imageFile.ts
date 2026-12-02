// Validación previa en el navegador. La API valida además el contenido del archivo.
export const MAX_FILE_BYTES = 10 * 1024 * 1024
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export interface IImageSelection {
  file: File | null
  error: string | null
  notice: string | null
}

function validate(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Formato no admitido. Usa PNG, JPG o WEBP'
  if (file.size > MAX_FILE_BYTES) return 'La imagen supera el máximo de 10 MB'
  return null
}

/** De los archivos recibidos elige la primera imagen válida; si había varios, lo avisa. */
export function selectImage(files: File[]): IImageSelection {
  if (files.length === 0) return { file: null, error: null, notice: null }

  const file = files.find((candidate) => validate(candidate) === null)
  if (!file) return { file: null, error: validate(files[0]), notice: null }

  return { file, error: null, notice: files.length > 1 ? 'Solo se procesa una imagen por vez' : null }
}
