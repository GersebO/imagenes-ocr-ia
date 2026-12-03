import { isUnreadableText } from '@/utils/textQuality'

describe('isUnreadableText', () => {
  it.each(['~ | = ) _ ¢ & ; : ~~ | « ° } {', '| — _', 'ie ) = ee _ ¢ & 4 | ~ ; }', 'xq Zt rw llp fgh ptk wq'])(
    'flags noise: %s',
    (text) => expect(isUnreadableText(text)).toBe(true),
  )

  it.each([
    '',
    'OK',
    'Informe trimestral\n\nLas ventas crecieron un 12 % respecto del año anterior.',
    '| 2024 | 1.200 | 35 % |\n| 2025 | 1.450 | 41 % |',
    '| 5 | 8 | 3 | 9 | 2 | 7 |',
    '| 1 | 2 | 3 |\n|---|---|---|\n| 4 | 5 | 6 |\n| 7 | 8 | 9 |',
    'Total: $ 45.990 - IVA incluido',
    'const x = () => { return 1; }',
    'x = a[0] + b[1];',
    'The quick brown fox jumps over the lazy dog',
    'Manual PDF y SQL: sección 4.2',
  ])('accepts readable text: %s', (text) => expect(isUnreadableText(text)).toBe(false))
})
