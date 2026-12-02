// Utilidades compartidas por los hooks. Sin dependencias: solo Node 22+.
import { execFileSync } from 'node:child_process'
import path from 'node:path'

export async function readInput() {
  let data = ''
  for await (const chunk of process.stdin) data += chunk
  try { return JSON.parse(data || '{}') } catch { return {} }
}

/** Respuesta de un hook PreToolUse: 'deny' bloquea, 'ask' pide confirmación al usuario. */
export function decide(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
  }))
  process.exit(0)
}

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

export function repoTop(cwd) {
  try { return git(['rev-parse', '--show-toplevel'], cwd) } catch { return null }
}

/** Rama de referencia: lo que existe ahí se considera integrado (migraciones, pruebas aprobadas). */
export function protectedRef(cwd) {
  const candidates = []
  if (process.env.STANDARDS_BASE_REF) candidates.push(process.env.STANDARDS_BASE_REF)
  try { candidates.push(git(['rev-parse', '--abbrev-ref', 'origin/HEAD'], cwd)) } catch { /* sin remoto */ }
  candidates.push('origin/main', 'origin/master', 'main', 'master', 'HEAD')
  for (const ref of candidates) {
    try { git(['rev-parse', '--verify', '--quiet', ref], cwd); return ref } catch { /* no existe */ }
  }
  return null
}

export function existsInRef(top, ref, relPath) {
  if (!ref) return false
  try { git(['cat-file', '-e', `${ref}:${relPath}`], top); return true } catch { return false }
}

export const toPosix = (p) => p.split(path.sep).join('/')
