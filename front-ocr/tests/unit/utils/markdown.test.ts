import { parseMarkdown, toPlainText } from '@/utils/markdown'

describe('markdown', () => {
  it('turns headings, bold, italics, code and lists into clean text', () => {
    const source = '## Título\n\nUn **gráfico** con *tres* barras y `T4`.\n\n* Uno\n  - Dos\n1. Tres\n\n---\n\n**Fin**'
    expect(toPlainText(source)).toBe('Título\n\nUn gráfico con tres barras y T4.\n\n- Uno\n  - Dos\n1. Tres\n\nFin')
  })

  it('keeps HTML and links as plain text', () => {
    const source = '<script>alert(1)</script> [sitio](javascript:alert(1))'
    expect(parseMarkdown(source)).toEqual([{ type: 'paragraph', content: [{ type: 'text', value: source }] }])
  })

  it('drops unpaired bold marks and code fences without altering expressions', () => {
    expect(toPlainText('**Título sin cierre')).toBe('Título sin cierre')
    expect(toPlainText('2**3 = 8, a * b * c, nombre_de_archivo')).toBe('2**3 = 8, a * b * c, nombre_de_archivo')
    expect(toPlainText('```\nls **\n```')).toBe('ls **')
  })

  it('does not delete literal asterisks or underscores', () => {
    const literal = 'Contraseña: ******** en src/**/*.ts y lib/**/*.js con __init__'
    expect(toPlainText(literal)).toBe(literal)
  })

  it('does not lose a line that starts with inline triple backticks', () => {
    expect(toPlainText('```inline``` texto\n**a**')).toContain('texto\na')
  })

  it('keeps table rows together without the divider', () => {
    expect(toPlainText('| A | B |\n|---|---|\n| 1 | 2 |')).toBe('| A | B |\n| 1 | 2 |')
  })
})
