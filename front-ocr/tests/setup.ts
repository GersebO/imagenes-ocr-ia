import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Variables de entorno que config.ts exige
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1'

// Mock del cliente HTTP: los tests no hacen llamadas reales
vi.mock('@/utils/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}))

afterEach(cleanup)
