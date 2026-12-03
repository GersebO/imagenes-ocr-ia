// Subconjunto de Markdown que devuelve la mini IA. Produce datos, nunca HTML: lo que no se
// reconoce (incluidas etiquetas y enlaces) queda como texto plano.
export type Inline =
  | { type: 'text' | 'code'; value: string }
  | { type: 'strong' | 'em'; children: Inline[] }

export interface IListItem {
  /** Nivel de anidación, desde 0. */
  depth: number
  /** Número escrito en listas ordenadas; null en viñetas. */
  number: number | null
  content: Inline[]
}

export type Block =
  | { type: 'heading' | 'paragraph'; content: Inline[] }
  | { type: 'list'; items: IListItem[] }
  | { type: 'code'; value: string }

// Tres comillas seguidas de otra comilla en la línea son código en línea, no un bloque
const FENCE = /^\s*(```|~~~)[^`]*$/
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/
const LIST_ITEM = /^(\s*)(?:[-*+•]|(\d{1,3})[.)])\s+(.*)$/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/
const TABLE_DIVIDER = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*(:?-{3,}:?)?\s*$/

// Orden: código, **negrita**, *cursiva*, _cursiva_. No se interpreta __x__: borraría nombres como __init__
const INLINE =
  /`([^`\n]+)`|(?<![*/])\*\*(?=[^\s*/])([\s\S]*?[^\s*/])\*\*(?![*/])|(?<![\p{L}\p{N}*/])\*(?=[^\s*/.])([^*\n]*?[^\s*/])\*(?![\p{L}\p{N}*/])|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\p{L}\p{N}_])/gu

// Negrita sin pareja (respuesta cortada): solo pegada a una palabra. «********» o «src/**/» no se tocan
const STRAY_BOLD = /(?<=^|\s)\*\*(?=\p{L})|(?<=\p{L})\*\*(?=\s|$)/gu

function parseInline(source: string): Inline[] {
  const nodes: Inline[] = []
  const pushText = (value: string) => {
    const clean = value.replace(STRAY_BOLD, '')
    if (clean) nodes.push({ type: 'text', value: clean })
  }

  let last = 0
  for (const match of source.matchAll(INLINE)) {
    pushText(source.slice(last, match.index))
    const [whole, code, strong, emStar, emLine] = match
    if (code !== undefined) nodes.push({ type: 'code', value: code })
    else if (strong !== undefined) nodes.push({ type: 'strong', children: parseInline(strong) })
    else nodes.push({ type: 'em', children: parseInline(emStar ?? emLine) })
    last = match.index + whole.length
  }
  pushText(source.slice(last))
  return nodes
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let paragraph: string[] = []
  let items: IListItem[] = []

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', content: parseInline(paragraph.join('\n')) })
    if (items.length > 0) blocks.push({ type: 'list', items })
    paragraph = []
    items = []
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const fence = FENCE.exec(line)
    if (fence) {
      flush()
      const body: string[] = []
      for (index += 1; index < lines.length && !lines[index].trim().startsWith(fence[1]); index += 1) {
        body.push(lines[index])
      }
      blocks.push({ type: 'code', value: body.join('\n') })
      continue
    }

    if (!line.trim() || RULE.test(line) || TABLE_DIVIDER.test(line)) {
      // El separador de una tabla no corta el párrafo: las filas quedan juntas
      if (!TABLE_DIVIDER.test(line) || RULE.test(line)) flush()
      continue
    }

    const heading = HEADING.exec(line)
    if (heading) {
      flush()
      blocks.push({ type: 'heading', content: parseInline(heading[1]) })
      continue
    }

    const item = LIST_ITEM.exec(line)
    if (item) {
      if (paragraph.length > 0) flush()
      const [, indent, number, text] = item
      items.push({
        depth: Math.min(Math.floor(indent.length / 2), 3),
        number: number === undefined ? null : Number(number),
        content: parseInline(text),
      })
      continue
    }

    if (items.length > 0) flush()
    paragraph.push(line.trim().replace(/^>\s?/, ''))
  }

  flush()
  return blocks
}

function inlineText(nodes: Inline[]): string {
  return nodes.map((node) => ('children' in node ? inlineText(node.children) : node.value)).join('')
}

function blockText(block: Block): string {
  if (block.type === 'code') return block.value
  if (block.type === 'list') {
    return block.items
      .map((item) => `${'  '.repeat(item.depth)}${item.number === null ? '-' : `${item.number}.`} ${inlineText(item.content)}`)
      .join('\n')
  }
  return inlineText(block.content)
}

/** Texto sin marcas de formato, para copiar. */
export function toPlainText(source: string): string {
  return parseMarkdown(source).map(blockText).join('\n\n').trim()
}
