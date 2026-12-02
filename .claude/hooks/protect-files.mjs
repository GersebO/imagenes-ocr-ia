// PreToolUse (Edit|Write|MultiEdit|NotebookEdit): protege migraciones aplicadas, controles y secretos.
import path from 'node:path'
import fs from 'node:fs'
import { readInput, decide, repoTop, protectedRef, existsInRef, toPosix } from './lib.mjs'

try {
  const input = await readInput()
  const filePath = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path
  if (!filePath) process.exit(0)

  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd()
  const abs = path.resolve(cwd, filePath)
  const top = repoTop(path.dirname(fs.existsSync(abs) ? abs : cwd)) ?? cwd
  const rel = toPosix(path.relative(top, abs))
  const base = path.basename(rel)

  // 1. Secretos
  if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') {
    decide('deny', 'Los archivos .env contienen secretos: el agente no los edita. Si falta una variable, agrégala a .env.example y avisa.')
  }

  // 2. Controles de calidad: solo los cambia una persona
  if (
    rel === '.claude/settings.json' ||
    rel.startsWith('.claude/hooks/') ||
    rel === '.claude/quality-gate.json' ||
    rel === 'scripts/check-standards.mjs' ||
    rel.startsWith('.github/workflows/')
  ) {
    decide('deny', `"${rel}" es parte de los controles de calidad: solo lo modifica una persona. Si crees que hay que cambiarlo, explícalo en el informe.`)
  }

  const ref = protectedRef(top)

  // 3. Migraciones ya integradas: nunca se editan
  if (/(^|\/)migrations\/[^/]+\.sql$/.test(rel) && existsInRef(top, ref, rel)) {
    decide('deny', `La migración ${rel} ya existe en ${ref}: nunca se edita una migración aplicada. Crea una nueva con el siguiente número libre (api-guide §24).`)
  }

  // 4. Pruebas existentes: cambiarlas requiere aprobación (evita "arreglar" el test en vez del código)
  const isTest = /(^|\/)tests?\//.test(rel) || /\.(test|spec)\.(ts|tsx|js|mjs)$/.test(rel)
  if (isTest && existsInRef(top, ref, rel)) {
    decide('ask', `Vas a modificar una prueba que ya existe (${rel}). Si el código falla, corrige el código. ¿Autorizas cambiar la prueba?`)
  }

  process.exit(0)
} catch (err) {
  decide('ask', `El hook protect-files falló (${err?.message ?? err}). Revisa el cambio antes de aprobarlo.`)
}
