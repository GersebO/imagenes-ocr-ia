import { ocrService } from '@/store/services/ocr.service'
import { api } from '@/utils/api'

describe('ocrService', () => {
  it('sends the file as multipart in the image field, with a long timeout', async () => {
    const file = new File(['x'], 'captura.png', { type: 'image/png' })
    await ocrService.convert(file)

    const [url, body, options] = vi.mocked(api.post).mock.calls[0]
    expect(url).toBe('/ocr/convert')
    expect((body as FormData).get('image')).toBe(file)
    expect(options).toEqual({ headers: { 'Content-Type': 'multipart/form-data' }, timeout: 90_000 })
  })
})
