import { MAX_FILE_BYTES, selectImage } from '@/utils/imageFile'

const file = (name: string, type: string, size = 10) => {
  const created = new File(['x'], name, { type })
  Object.defineProperty(created, 'size', { value: size })
  return created
}

describe('selectImage', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp'])('accepts %s', (type) => {
    const image = file('a', type)
    expect(selectImage([image])).toEqual({ file: image, error: null, notice: null })
  })

  it('rejects other formats', () => {
    expect(selectImage([file('a.pdf', 'application/pdf')])).toEqual({
      file: null,
      error: 'Formato no admitido. Usa PNG, JPG o WEBP',
      notice: null,
    })
  })

  it('accepts exactly 10 MB and rejects more', () => {
    expect(selectImage([file('a', 'image/png', MAX_FILE_BYTES)]).file).not.toBeNull()
    expect(selectImage([file('a', 'image/png', MAX_FILE_BYTES + 1)]).error).toBe('La imagen supera el máximo de 10 MB')
  })

  it('uses the first valid image and warns when there are several', () => {
    const valid = file('b.png', 'image/png')
    expect(selectImage([file('a.txt', 'text/plain'), valid, file('c.png', 'image/png')])).toEqual({
      file: valid,
      error: null,
      notice: 'Solo se procesa una imagen por vez',
    })
  })

  it('does nothing without files', () => {
    expect(selectImage([])).toEqual({ file: null, error: null, notice: null })
  })
})
