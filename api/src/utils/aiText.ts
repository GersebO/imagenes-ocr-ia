// Limpieza de la respuesta de la IA (ocr-functional §4.16): los modelos envuelven texto corriente
// en bloques de código. Solo se quitan las marcas; el contenido no se toca.
const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^`~]*?)[ \t]*$/;
const TEXT_LANGUAGES = new Set(["text", "txt", "plaintext", "markdown", "md"]);

interface OpenBlock {
  line: number;
  marker: string;
  language: string;
}

export function stripTextFences(raw: string): string {
  const lines = raw.replace(/\r\n?/g, "\n").trim().split("\n");
  const open: OpenBlock[] = [];
  const remove = new Set<number>();

  lines.forEach((line, index) => {
    const match = FENCE.exec(line);
    if (!match) return;

    const [, marker, info] = match;
    const language = info.split(/\s+/)[0].toLowerCase();
    const current = open[open.length - 1];
    const closes = current && !info && marker[0] === current.marker[0] && marker.length >= current.marker.length;

    if (!closes) {
      open.push({ line: index, marker, language });
      return;
    }

    open.pop();
    // Un bloque sin lenguaje solo se quita si envuelve la respuesta completa
    const wrapsAll = !current.language && current.line === 0 && index === lines.length - 1;
    if (TEXT_LANGUAGES.has(current.language) || wrapsAll) {
      remove.add(current.line);
      remove.add(index);
    }
  });

  // Bloques sin cierre: respuesta cortada por el máximo de tokens
  for (const block of open) {
    if (TEXT_LANGUAGES.has(block.language) || (!block.language && block.line === 0)) remove.add(block.line);
  }

  return lines
    .filter((_line, index) => !remove.has(index))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
