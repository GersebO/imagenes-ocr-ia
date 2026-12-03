// Detecta resultados de OCR que son casi solo ruido (ocr-functional §4.17). Es una heurística:
// ante la duda, el texto se considera legible.
const ALPHANUMERIC = /[\p{L}\p{N}]/gu
const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu
const VOWEL = /[aeiouáéíóúüàèìòùâêîôûäëïö]/i
const SHORT_SAMPLE = 12
const MIN_ALPHANUMERIC_RATIO = 0.5
const MIN_PLAUSIBLE_RATIO = 0.4

const countAlphanumeric = (value: string) => value.match(ALPHANUMERIC)?.length ?? 0

function isPlausibleWord(word: string): boolean {
  if (/\p{N}/u.test(word)) return countAlphanumeric(word) / word.length >= 0.5
  if (word.length === 1) return VOWEL.test(word) || word.toLowerCase() === 'y'
  // Siglas cortas en mayúsculas (PDF, SQL) no llevan vocal
  if (/^\p{Lu}{2,5}$/u.test(word)) return true
  return VOWEL.test(word) && countAlphanumeric(word) / word.length >= 0.7 && !/(\p{L})\1{3}/u.test(word)
}

export function isUnreadableText(text: string): boolean {
  if (!text.trim()) return false // «Sin texto» tiene su propio mensaje

  const alphanumeric = countAlphanumeric(text)
  if (alphanumeric === 0) return true
  // Los bordes y separadores de tabla no cuentan como ruido
  const compact = text.replace(/\s|\||:?-{3,}:?/g, '')
  if (compact.length < SHORT_SAMPLE) return false
  if (alphanumeric / compact.length < MIN_ALPHANUMERIC_RATIO) return true

  const words = text
    .split(/\s+/)
    .map((token) => token.replace(EDGES, ''))
    .filter(Boolean)
  return words.filter(isPlausibleWord).length / words.length < MIN_PLAUSIBLE_RATIO
}
