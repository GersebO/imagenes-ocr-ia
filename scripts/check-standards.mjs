#!/usr/bin/env node
/**
 * Controles automáticos de las guías del equipo:
 *   api-guide 3.3 · db-guide 2026-11 · frontend-guide 2.4 · storybook-guide 1.0
 *
 * Uso:
 *   node scripts/check-standards.mjs                 # revisa el repo actual
 *   node scripts/check-standards.mjs --base origin/main   # además compara migraciones contra esa rama
 *   node scripts/check-standards.mjs --root ./otro-repo
 *
 * Sin dependencias: solo Node 22+. Sale con código 1 si hay errores (las advertencias no fallan).
 * Detecta los proyectos por su package.json: "express" → API, "next" → frontend.
 * Las migraciones son los .sql dentro de cualquier carpeta "migrations/".
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const argv = process.argv.slice(2)
const opt = (name) => {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}
const ROOT = path.resolve(opt('--root') ?? process.cwd())
const BASE = opt('--base') ?? process.env.STANDARDS_BASE_REF
const IGNORE_DIRS = new Set([
  'node_modules', 'dist', 'build', '.next', 'storybook-static', 'coverage',
  '.git', '.claude', '.turbo', '.vercel', 'out',
])

// ─── Utilidades ───────────────────────────────────────────────────────────────

const findings = []
const toPosix = (p) => p.split(path.sep).join('/')
const relRoot = (f) => toPosix(path.relative(ROOT, f))
const read = (f) => fs.readFileSync(f, 'utf8')
const lineAt = (text, index) => text.slice(0, index).split('\n').length

function report(level, rule, file, line, msg) {
  findings.push({ level, rule, file: relRoot(file), line, msg })
}

function walk(dir, out = []) {
  let entries = []
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    if (IGNORE_DIRS.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

/** Reemplaza comentarios SQL por espacios, conservando largo y saltos de línea (los índices siguen sirviendo). */
function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, (m) => ' '.repeat(m.length))
}

/** Reemplaza comentarios JS/TS por espacios (aproximado; suficiente para estas reglas). */
function stripJsComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, pre) => pre + ' '.repeat(m.length - pre.length))
}

function eachMatch(text, regex, cb) {
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g')
  let m
  while ((m = re.exec(text)) !== null) {
    cb(m)
    if (m.index === re.lastIndex) re.lastIndex++
  }
}

function git(args, cwd = ROOT) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

// ─── Descubrimiento de proyectos ──────────────────────────────────────────────

const allFiles = walk(ROOT)
const projects = [] // { root, kind: 'api' | 'front' }

for (const f of allFiles.filter((f) => path.basename(f) === 'package.json')) {
  try {
    const pkg = JSON.parse(read(f))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    const root = path.dirname(f)
    if (deps.express) projects.push({ root, kind: 'api' })
    if (deps.next) projects.push({ root, kind: 'front' })
  } catch { /* package.json inválido: se ignora */ }
}

/** Proyecto (del tipo pedido) más cercano que contiene al archivo. */
function ownerProject(file, kind) {
  return projects
    .filter((p) => p.kind === kind && (file === p.root || file.startsWith(p.root + path.sep)))
    .sort((a, b) => b.root.length - a.root.length)[0]
}

const inProject = (p, file) => toPosix(path.relative(p.root, file))

// ─── Base de datos (db-guide) ─────────────────────────────────────────────────

const migrationFiles = allFiles.filter((f) => f.endsWith('.sql') && toPosix(f).includes('/migrations/'))
const apCodesBySqlProject = new Map() // apiRoot | '' → Map(code → [file, line])
const dbRoles = [] // { file, values }

for (const file of migrationFiles) {
  const raw = read(file)
  const sql = stripSqlComments(raw)

  // DB004: bloques de dbmate
  if (!/--\s*migrate:up/.test(raw) || !/--\s*migrate:down/.test(raw)) {
    report('error', 'DB004', file, 1, 'La migración debe tener los bloques "-- migrate:up" y "-- migrate:down" (api-guide §24)')
  }

  // DB001: EXCEPTION WHEN OTHERS prohibido
  eachMatch(sql, /EXCEPTION\s+WHEN\s+OTHERS/i, (m) =>
    report('error', 'DB001', file, lineAt(sql, m.index), 'Prohibido "EXCEPTION WHEN OTHERS": captura una condición específica y relanza con ERRCODE (db-guide §5, §6.4)'))

  // DB002: SECURITY DEFINER + SET search_path en cada función
  eachMatch(sql, /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([\w."]+)\s*\(/i, (m) => {
    const rest = sql.slice(m.index)
    const asMatch = /\bAS\s+\$[A-Za-z_]*\$/i.exec(rest)
    const header = asMatch ? rest.slice(0, asMatch.index) : rest.slice(0, 600)
    const name = m[1]
    if (!/SECURITY\s+DEFINER/i.test(header)) {
      report('error', 'DB002', file, lineAt(sql, m.index), `La función ${name} debe declarar SECURITY DEFINER (db-guide §5)`)
    }
    if (!/SET\s+search_path/i.test(header)) {
      report('error', 'DB002', file, lineAt(sql, m.index), `La función ${name} debe declarar "SET search_path = app, pg_temp" (db-guide §5)`)
    }
    if (/RETURNS\s+(SETOF|TABLE)\b/i.test(header)) {
      report('error', 'DB006', file, lineAt(sql, m.index), `La función ${name} debe retornar jsonb, nunca SETOF ni TABLE (db-guide §5)`)
    }
  })

  // DB003: RAISE EXCEPTION siempre con ERRCODE
  eachMatch(sql, /RAISE\s+EXCEPTION\b/i, (m) => {
    const end = sql.indexOf(';', m.index)
    const stmt = sql.slice(m.index, end === -1 ? undefined : end)
    if (!/ERRCODE/i.test(stmt)) {
      report('error', 'DB003', file, lineAt(sql, m.index), 'RAISE EXCEPTION sin ERRCODE llega como P0001 y no se puede traducir: usa USING ERRCODE = \'APxxx\' (db-guide §6.4)')
    }
  })

  // DB007: envoltorio { status, data } prohibido
  eachMatch(sql, /jsonb?_build_object\s*\(\s*'status'/i, (m) =>
    report('error', 'DB007', file, lineAt(sql, m.index), 'No retornes un envoltorio { status, ... }: el jsonb es el resultado y los errores se lanzan (db-guide §6)'))

  // DB008: fechas sin zona horaria
  eachMatch(sql, /\btimestamp\b(?!\s*with\s+time\s+zone)/i, (m) =>
    report('warn', 'DB008', file, lineAt(sql, m.index), 'Usa timestamptz, nunca timestamp sin zona (db-guide §2)'))

  // Códigos AP usados (para DB005)
  const api = ownerProject(file, 'api')
  const key = api ? api.root : ''
  if (!apCodesBySqlProject.has(key)) apCodesBySqlProject.set(key, new Map())
  eachMatch(sql, /ERRCODE\s*=\s*'(AP\d{3})'/i, (m) => {
    const codes = apCodesBySqlProject.get(key)
    if (!codes.has(m[1])) codes.set(m[1], [file, lineAt(sql, m.index)])
  })

  // Roles en el CHECK de la tabla app.users (para SYNC001)
  eachMatch(sql, /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?app\.users\s*\(/i, (t) => {
    const end = sql.indexOf(');', t.index)
    const body = sql.slice(t.index, end === -1 ? undefined : end)
    const m = /CHECK\s*\(\s*role\s+IN\s*\(([^)]*)\)/i.exec(body)
    if (!m) return
    const values = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
    if (values.length) dbRoles.push({ file, line: lineAt(sql, t.index + m.index), values })
  })
}

// DB005: cada código AP de la BD existe en mapDbError
for (const [apiRoot, codes] of apCodesBySqlProject) {
  if (!apiRoot) continue
  const dbErrorFile = path.join(apiRoot, 'src', 'utils', 'dbError.ts')
  if (!fs.existsSync(dbErrorFile)) continue
  const mapped = new Set([...read(dbErrorFile).matchAll(/case\s+["'](AP\d{3})["']/g)].map((x) => x[1]))
  for (const [code, [file, line]] of codes) {
    if (!mapped.has(code)) {
      report('error', 'DB005', file, line, `El código ${code} no está en mapDbError (src/utils/dbError.ts): agrégalo en el catálogo de db-guide §6.3 y en mapDbError al mismo tiempo`)
    }
  }
}

// MIG001: una migración ya integrada no se modifica ni se borra
function detectProtectedRef() {
  if (BASE) return BASE
  const candidates = []
  try { candidates.push(git(['rev-parse', '--abbrev-ref', 'origin/HEAD'])) } catch { /* sin remoto */ }
  candidates.push('origin/main', 'origin/master', 'main', 'master')
  for (const ref of candidates) {
    try { git(['rev-parse', '--verify', '--quiet', ref]); return ref } catch { /* no existe */ }
  }
  return null
}

try {
  const top = git(['rev-parse', '--show-toplevel'])
  const ref = detectProtectedRef()
  if (ref) {
    const out = git(['diff', '--name-status', '--diff-filter=MDR', ref, '--'], top)
    for (const line of out.split('\n').filter(Boolean)) {
      const [status, oldPath] = line.split('\t')
      if (!/(^|\/)migrations\/[^/]+\.sql$/.test(oldPath)) continue
      const abs = path.join(top, oldPath)
      if (!abs.startsWith(ROOT)) continue
      const what = status.startsWith('D') ? 'eliminada' : status.startsWith('R') ? 'renombrada' : 'modificada'
      report('error', 'MIG001', abs, 1, `Migración ya integrada en ${ref} fue ${what}. Nunca se edita una migración aplicada: crea una nueva con el siguiente número (api-guide §24)`)
    }
  }
} catch { /* no es un repo git: se omite MIG001 */ }

// ─── API (api-guide) ──────────────────────────────────────────────────────────

const apiRoles = []
for (const p of projects.filter((p) => p.kind === 'api')) {
  const srcFiles = allFiles.filter((f) => f.startsWith(path.join(p.root, 'src') + path.sep) && /\.ts$/.test(f) && ownerProject(f, 'api') === p)
  for (const file of srcFiles) {
    const rel = inProject(p, file)
    const src = stripJsComments(read(file))
    const hit = (re, level, rule, msg) => eachMatch(src, re, (m) => report(level, rule, file, lineAt(src, m.index), msg))

    if (!['src/utils/database.ts', 'src/app.ts', 'src/server.ts'].includes(rel)) {
      hit(/\bpool\s*\.\s*(query|connect)\s*\(/, 'error', 'API001', 'Solo utils/database.ts (y el health check de app.ts) usan pool directo: los models llaman dbQuery (api-guide §9, §18)')
    }
    if (rel.startsWith('src/models/')) {
      hit(/\.query\s*\(/, 'error', 'API001', 'Los models no ejecutan queries directas: usan dbQuery (api-guide §18)')
      hit(/from\s+["'](express|[^"']*\/(services|controllers)\/[^"']*)["']/, 'error', 'API004', 'El model no importa express, services ni controllers (api-guide §1, regla estricta)')
    }
    if (rel.startsWith('src/services/')) {
      hit(/from\s+["']express["']/, 'error', 'API002', 'El service nunca importa express (api-guide §1, §17)')
      hit(/from\s+["'][^"']*\/(queries|controllers)\/[^"']*["']|utils\/database["']/, 'error', 'API002', 'El service no usa queries ni la BD directamente: pasa por el model (api-guide §1)')
    }
    if (rel.startsWith('src/controllers/')) {
      hit(/from\s+["'][^"']*\/(models|queries)\/[^"']*["']|utils\/database["']/, 'error', 'API003', 'El controller solo llama al service: nunca a models, queries ni la BD (api-guide §16)')
    }
    if (rel.startsWith('src/queries/')) {
      hit(/\$\{/, 'error', 'API006', 'Las queries no interpolan valores: solo parámetros posicionales $1, $2… (api-guide §11.6)')
    }
    if (rel !== 'src/utils/dbError.ts') {
      hit(/\.code\s*[!=]==?\s*["'][0-9A-Z]{5}["']|case\s+["']AP\d{3}["']/, 'error', 'API005', 'Solo mapDbError compara SQLSTATE; fuera de ahí se usan las clases de error (api-guide §21)')
    }
    hit(/\bconsole\.(log|debug|info)\s*\(/, 'warn', 'API007', 'Usa el logger (pino), no console (api-guide §8)')

    if (rel === 'src/interfaces/response.ts') {
      const m = /export\s+type\s+UserRole\s*=\s*((?:\s*\|?\s*["'][^"']+["'])+)/.exec(src)
      if (m) apiRoles.push({ file, line: lineAt(src, m.index), values: [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]) })
    }
  }
}

// ─── Frontend (frontend-guide + storybook-guide) ──────────────────────────────

const frontRoles = []
for (const p of projects.filter((p) => p.kind === 'front')) {
  const srcFiles = allFiles.filter((f) => f.startsWith(path.join(p.root, 'src') + path.sep) && /\.(ts|tsx)$/.test(f) && ownerProject(f, 'front') === p)
  for (const file of srcFiles) {
    const rel = inProject(p, file)
    const src = stripJsComments(read(file))
    const hit = (re, level, rule, msg) => eachMatch(src, re, (m) => report(level, rule, file, lineAt(src, m.index), msg))
    const isStory = /\.stories\.tsx?$/.test(rel)
    const inUi = rel.startsWith('src/components/ui/')
    const isUiComponent = inUi && !isStory && !rel.includes('/fixtures/') && !rel.includes('/pages/')

    if (rel.startsWith('src/components/functional/') || /^src\/app\/.*page\.tsx$/.test(rel)) {
      hit(/from\s+["'][^"']*store\/(services|zustand)\/[^"']*["']|from\s+["'][^"']*utils\/api["']/, 'error', 'FE001', 'Functional y pages solo consumen hooks (store/hooks): nunca services, stores ni utils/api (frontend-guide §1)')
    }
    if (/^src\/app\/.*page\.tsx$/.test(rel)) {
      hit(/from\s+["'][^"']*store\/hooks\/[^"']*["']/, 'warn', 'FE001', 'La page solo invoca el componente functional; los hooks van dentro del functional (frontend-guide §1, §17)')
    }
    if (rel.startsWith('src/store/zustand/') || rel.startsWith('src/store/services/')) {
      hit(/from\s+["']react(-dom)?["']/, 'error', 'FE002', 'El store y los services nunca importan React (frontend-guide §1)')
    }
    if (isUiComponent) {
      hit(/from\s+["'][^"']*\/store\/[^"']*["']|from\s+["']@\/store[^"']*["']|from\s+["'][^"']*utils\/api["']|from\s+["']next\/navigation["']/, 'error', 'FE003', 'Los componentes ui son presentacionales: sin store, services, utils/api ni next/navigation (frontend-guide §14)')
      hit(/#[0-9a-fA-F]{3,8}\b/, 'warn', 'FE007', 'Color hex suelto: usa los tokens de globals.css (storybook-guide §10)')
      const level = rel.split('/')[3]
      if (['molecules', 'organisms'].includes(level)) {
        hit(/from\s+["'][^"']*atoms\/logo["']/, 'error', 'FE008', 'Organisms y molecules no incluyen el logo: solo los templates de página (storybook-guide §4.2)')
      }
      if (['molecules', 'organisms', 'templates'].includes(level)) {
        hit(/(^|[\s"'`])(sm|md|lg|xl|2xl):[a-z-]/, 'warn', 'FE009', 'Para diseño adaptativo usa container queries (@container/…, @3xl/…:), no media queries (storybook-guide §7)')
      }
      if (['atoms', 'molecules', 'organisms', 'templates'].includes(level) && rel.endsWith('.tsx')) {
        const story = file.replace(/\.tsx$/, '.stories.tsx')
        if (!fs.existsSync(story)) report('warn', 'FE004', file, 1, 'Todo componente de ui/ tiene su historia al lado ({component}.stories.tsx) (frontend-guide §14)')
      }
    }
    if (rel.startsWith('src/components/')) {
      hit(/<a\s[^>]*href=\{?\s*["'`]\//, 'error', 'FE005', 'Enlaces internos con next/link, nunca <a> suelto: se pierde el estado y el access token (frontend-guide §14)')
    }
    if (rel !== 'src/utils/config.ts' && !isStory) {
      hit(/process\.env\./, 'error', 'FE006', 'Las variables de entorno solo se leen en src/utils/config.ts (frontend-guide §24)')
    }
    if (!isStory) hit(/\bconsole\.(log|debug)\s*\(/, 'warn', 'FE010', 'Sin console.log de depuración (frontend-guide §24)')

    if (rel === 'src/store/interfaces/response.interface.ts') {
      const m = /export\s+type\s+UserRole\s*=\s*((?:\s*\|?\s*["'][^"']+["'])+)/.exec(src)
      if (m) frontRoles.push({ file, line: lineAt(src, m.index), values: [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]) })
    }
  }
}

// ─── Sincronización entre capas ───────────────────────────────────────────────

const roleSources = [
  ...apiRoles.map((r) => ({ ...r, layer: 'API (UserRole)' })),
  ...frontRoles.map((r) => ({ ...r, layer: 'Frontend (UserRole)' })),
  ...dbRoles.map((r) => ({ ...r, layer: 'BD (CHECK role)' })),
]
if (roleSources.length > 1) {
  const norm = (v) => [...new Set(v)].sort().join(', ')
  const reference = norm(roleSources[0].values)
  if (roleSources.some((r) => norm(r.values) !== reference)) {
    for (const r of roleSources) {
      report('error', 'SYNC001', r.file, r.line, `Roles desincronizados. ${r.layer}: [${norm(r.values)}]. Deben coincidir en API, frontend y BD (api-guide §10, db-guide §13.1)`)
    }
  }
}

// ─── Salida ───────────────────────────────────────────────────────────────────

const errors = findings.filter((f) => f.level === 'error')
const warns = findings.filter((f) => f.level === 'warn')
findings.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1) || a.file.localeCompare(b.file) || a.line - b.line)

if (projects.length === 0 && migrationFiles.length === 0) {
  console.log('check-standards: no se encontraron proyectos (package.json con express/next) ni migraciones.')
}
for (const f of findings) {
  console.log(`${f.level === 'error' ? 'ERROR' : 'AVISO'}  ${f.rule}  ${f.file}:${f.line}  ${f.msg}`)
}
console.log(`\ncheck-standards: ${errors.length} error(es), ${warns.length} aviso(s) · proyectos: ${projects.map((p) => `${p.kind}:${relRoot(p.root) || '.'}`).join(', ') || 'ninguno'} · migraciones: ${migrationFiles.length}`)
process.exit(errors.length ? 1 : 0)
