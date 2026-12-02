// PreToolUse (Bash): bloquea comandos peligrosos y pide confirmación para los sensibles.
// Las instrucciones de CLAUDE.md orientan al agente; este hook es lo que realmente lo impide.
import { readInput, decide } from './lib.mjs'

const DENY = [
  [/\bgit\s+push\b/, 'git push requiere tu autorización: el agente deja los cambios en la rama local.'],
  [/\bgh\s+pr\s+merge\b|\bgh\s+release\b/, 'Merge y publicación requieren tu autorización.'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard puede borrar trabajo sin respaldo.'],
  [/\bgit\s+clean\s+-[a-zA-Z]*f/, 'git clean -f borra archivos sin respaldo.'],
  [/\bgit\s+branch\s+-D\b/, 'Borrar ramas a la fuerza requiere tu autorización.'],
  [/--no-verify\b/, 'No se saltan los hooks de git (--no-verify).'],
  [/\brm\s+-[a-zA-Z]*[rR][a-zA-Z]*\s+(-[a-zA-Z]+\s+)*(\/|~|\$HOME|\.\.?\/?|\*)(\s|$)/, 'rm recursivo sobre una ruta amplia está bloqueado.'],
  [/\bdb:rollback\b|\bdbmate\b[^\n;&|]*\b(rollback|down|drop)\b/, 'Revertir o borrar la base de datos requiere tu autorización.'],
  [/\bDROP\s+(TABLE|SCHEMA|DATABASE|FUNCTION)\b/i, 'DROP desde la terminal está bloqueado: los cambios de esquema van en una migración nueva.'],
  [/\b(cat|less|more|head|tail|bat|type|grep|rg|sed|awk|cp|scp|base64)\b[^\n;&|]*\.env(\.(local|production|development|staging|test))?(?![.\w])/, 'Los archivos .env contienen secretos: no se leen ni se copian.'],
  [/\b(npm|yarn|pnpm)\s+publish\b|\bdocker\s+push\b|\bkubectl\b|\bterraform\s+(apply|destroy)\b|\bvercel\b/, 'Publicar o desplegar requiere tu autorización.'],
]

const ASK = [
  [/\bgit\s+(merge|rebase)\b/, '¿Autorizas el merge/rebase?'],
  [/\bdb:migrate\b|\bdbmate\b[^\n;&|]*\b(up|migrate)\b/, 'Aplicar migraciones modifica una base de datos. ¿Es una BD local de desarrollo y lo autorizas?'],
  [/\bpsql\b/, 'psql ejecuta SQL directo en una base de datos. ¿Lo autorizas?'],
  [/\bTRUNCATE\b|\bDELETE\s+FROM\b/i, 'Borrado de datos en la base. ¿Lo autorizas?'],
  [/\bcurl\b[^\n]*\s-X\s*(POST|PUT|PATCH|DELETE)\b/i, 'Petición que modifica un servicio externo. ¿La autorizas?'],
]

try {
  const input = await readInput()
  const command = String(input?.tool_input?.command ?? '')
  for (const [re, reason] of DENY) if (re.test(command)) decide('deny', `Bloqueado por política del proyecto: ${reason}`)
  for (const [re, reason] of ASK) if (re.test(command)) decide('ask', reason)
  process.exit(0)
} catch (err) {
  // Ante un error interno, no dejar pasar en silencio: pedir confirmación.
  decide('ask', `El hook guard-bash falló (${err?.message ?? err}). Revisa el comando antes de aprobarlo.`)
}
