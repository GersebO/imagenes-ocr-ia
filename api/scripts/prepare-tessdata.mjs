// Copia los datos de idioma instalados a tessdata/, para que el OCR funcione sin internet (RQ-11).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "tessdata");
mkdirSync(target, { recursive: true });

for (const language of ["spa", "eng"]) {
  const source = path.dirname(require.resolve(`@tesseract.js-data/${language}/package.json`));
  const file = `${language}.traineddata.gz`;
  copyFileSync(path.join(source, "4.0.0_best_int", file), path.join(target, file));
}
