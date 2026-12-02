// Stop: antes de dar el trabajo por terminado, ejecuta los controles de .claude/quality-gate.json.
// Si fallan, devuelve a Claude a corregir. Máximo de intentos configurable (por defecto 3).
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { readInput, git } from './lib.mjs'

const input = await readInput()
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()

// Sin cambios en el árbol de trabajo → nada que verificar (preguntas, análisis, planes).
let changes = ''
try { changes = git(['status', '--porcelain', '--untracked-files=normal'], projectDir) } catch { process.exit(0) }
const codeChanges = changes.split('\n').filter((l) => l && !/\s(docs\/tareas\/|\.claude\/\.state\/)/.test(l))
if (codeChanges.length === 0) process.exit(0)

let config = { maxAttempts: 3, commands: [{ name: 'Estándares', run: 'node scripts/check-standards.mjs', timeoutSec: 120 }] }
try { config = { ...config, ...JSON.parse(fs.readFileSync(path.join(projectDir, '.claude', 'quality-gate.json'), 'utf8')) } } catch { /* usa los valores por defecto */ }

const stateDir = path.join(projectDir, '.claude', '.state')
const stateFile = path.join(stateDir, `stop-gate-${String(input.session_id ?? 'default').replace(/[^\w-]/g, '')}.json`)
let state = { attempts: 0 }
try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) } catch { /* primer intento */ }

const failures = []
for (const cmd of config.commands ?? []) {
  try {
    execSync(cmd.run, { cwd: projectDir, stdio: 'pipe', encoding: 'utf8', timeout: (cmd.timeoutSec ?? 300) * 1000 })
  } catch (err) {
    const output = `${err.stdout ?? ''}\n${err.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n')
    failures.push(`▶ ${cmd.name} (${cmd.run}) falló:\n${output || err.message}`)
  }
}

if (failures.length === 0) {
  fs.rmSync(stateFile, { force: true })
  process.exit(0)
}

state.attempts += 1
const max = config.maxAttempts ?? 3

if (state.attempts > max) {
  // Se agotaron los intentos: se permite detener, se reinicia el contador y se avisa al usuario.
  fs.rmSync(stateFile, { force: true })
  process.stdout.write(JSON.stringify({
    systemMessage: `Controles de calidad siguen fallando tras ${max} intentos. La tarea debe quedar BLOQUEADA y revisarse a mano.`,
  }))
  process.exit(0)
}

fs.mkdirSync(stateDir, { recursive: true })
fs.writeFileSync(stateFile, JSON.stringify(state))

const last = state.attempts === max
process.stdout.write(JSON.stringify({
  decision: 'block',
  reason: [
    `Los controles de calidad fallaron (intento ${state.attempts} de ${max}). Corrige el código antes de terminar.`,
    'No modifiques pruebas aprobadas, hooks, quality-gate.json, check-standards.mjs ni workflows para que pasen.',
    last ? 'ÚLTIMO INTENTO: si no logras corregirlo, detente y deja la tarea como BLOQUEADA en el informe, con el error exacto.' : '',
    '',
    ...failures,
  ].filter(Boolean).join('\n'),
}))
process.exit(0)
