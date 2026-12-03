// Limpieza de la respuesta de la IA (ocr-functional §4.16): los modelos envuelven texto corriente
// en bloques de código. Solo se quitan las marcas; el contenido no se toca.
const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^`~]*?)[ \t]*$/;
const TEXT_LANGUAGES = new Set(["text", "txt", "plaintext", "markdown", "md"]);

const languageOf = (info: string) => info.split(/\s+/)[0].toLowerCase();

interface OpenBlock {
  line: number;
  marker: string;
  language: string;
}

const isBareFence = (line: string) => FENCE.exec(line)?.[2] === "";

/** Un envoltorio de texto que empieza y termina la respuesta, con sus bloques internos en pares. */
function isWrappedAnswer(lines: string[]): boolean {
  const first = FENCE.exec(lines[0]);
  if (lines.length < 2 || !first || !TEXT_LANGUAGES.has(languageOf(first[2]))) return false;
  if (!isBareFence(lines[lines.length - 1])) return false;

  let inside = false;
  for (const line of lines.slice(1, -1)) {
    const match = FENCE.exec(line);
    if (!match) continue;
    if (inside && match[2]) return false;
    inside = !inside;
  }
  return !inside;
}

function removeFences(lines: string[], allowBareWrapper: boolean): string[] {
  const open: OpenBlock[] = [];
  const remove = new Set<number>();

  lines.forEach((line, index) => {
    const match = FENCE.exec(line);
    if (!match) return;

    const [, marker, info] = match;
    const language = languageOf(info);
    const current = open[open.length - 1];
    const closes = current && !info && marker[0] === current.marker[0] && marker.length >= current.marker.length;

    if (!closes) {
      open.push({ line: index, marker, language });
      return;
    }

    open.pop();
    // Un bloque sin lenguaje solo se quita si envuelve la respuesta completa
    const wrapsAll = allowBareWrapper && !current.language && current.line === 0 && index === lines.length - 1;
    if (TEXT_LANGUAGES.has(current.language) || wrapsAll) {
      remove.add(current.line);
      remove.add(index);
    }
  });

  // Bloques sin cierre: respuesta cortada por el máximo de tokens
  for (const block of open) {
    const bareWrapper = allowBareWrapper && !block.language && block.line === 0;
    if (TEXT_LANGUAGES.has(block.language) || bareWrapper) remove.add(block.line);
  }

  return lines.filter((_line, index) => !remove.has(index));
}

export function stripTextFences(raw: string): string {
  const lines = raw.replace(/\r\n?/g, "\n").trim().split("\n");
  const kept = isWrappedAnswer(lines) ? removeFences(lines.slice(1, -1), false) : removeFences(lines, true);
  return kept.join("\n").trim();
}
