import { AxiosError, AxiosHeaders } from 'axios'
import { parseApiError } from '@/utils/apiError'

const apiError = (status: number, data: unknown) =>
  new AxiosError('failed', 'ERR', undefined, {}, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  })

describe('parseApiError', () => {
  it('uses the message of the API', () => {
    expect(parseApiError(apiError(413, { error: 'La imagen supera el máximo de 10 MB' })).message).toBe(
      'La imagen supera el máximo de 10 MB',
    )
  })

  it('maps field errors', () => {
    const parsed = parseApiError(apiError(400, { error: 'Datos', details: [{ field: 'image', message: 'Falta' }] }))
    expect(parsed.fieldErrors).toEqual({ image: 'Falta' })
  })

  it('reports an unreachable API', () => {
    expect(parseApiError(new AxiosError('Network Error', 'ERR_NETWORK', undefined, {})).message).toBe(
      'No se pudo conectar con el servidor',
    )
  })

  it('uses the fallback for anything else', () => {
    expect(parseApiError(new Error('x'), 'respaldo').message).toBe('respaldo')
    expect(parseApiError(apiError(500, ''), 'respaldo').message).toBe('respaldo')
  })
})
