---
name: crear-entidad-api
description: Crea o modifica endpoints y entidades del backend Node.js + Express + TypeScript según api-guide 3.3 — capas router, controller, service, model, query y schema Zod sobre stored functions, con dbQuery y mapDbError. Úsalo para cualquier endpoint, entidad o cambio de lógica en un servicio api-*.
---

# Capa API

Referencia completa con código listo: `docs/guias/api-guide.md` (§27 "Cómo agregar una nueva entidad"). Ahí está el ejemplo `Product` completo: cópialo y adapta.

## Arquitectura (regla estricta, §1)
```
Router → Middleware(s) → Controller → Service → Model → Query → PostgreSQL
```
Ninguna capa se salta a otra. El service nunca importa `express`. El controller nunca toca la BD. El model nunca tiene lógica de negocio.

## Archivos por entidad nueva (§27)
| # | Archivo | Contenido |
|---|---|---|
| 1 | `migrations/NNN_{entity}.sql` | Skill `crear-entidad-db` |
| 2 | `src/interfaces/models/{entity}.ts` | Interface = claves exactas del jsonb (camelCase). `updatedAt: Date \| null`. Sin `deletedAt` (§10) |
| 3 | `src/schemas/{entity}.ts` | Un solo `upsert{Entity}Schema` con `id: z.string().uuid().optional()`. `trim()` antes de `min()`; email `trim().toLowerCase()` antes de `email()` (§20) |
| 4 | `src/queries/{entity}.ts` | Solo `SELECT app.{entity}_{action}($1, ...) AS data`. Sin interpolación (§19) |
| 5 | `src/models/{entity}.ts` | Solo `dbQuery<T>(queries.x, [params])`. Sin try/catch, sin `?? null` (§18) |
| 6 | `src/services/{entity}.ts` | Lógica de negocio. Sin chequeos de null ni `getById` previo: el model ya lanza `NotFoundError` (§17) |
| 7 | `src/controllers/{entity}.ts` | try → `sendResponse(req, res, data, status)` → catch `next(err)`. Upsert: 201 si crea, 200 si actualiza (§16) |
| 8 | `src/routers/{entity}.ts` | `/getAll`, `/getById/:id`, `/upsert`, `/remove/:id` con `authenticate`, `authorize(...)` y `validateRequest(schema)` (§15) |
| 9 | `src/routers/index.ts` | **Modificar:** registrar el router (`router.use('/{entities}', ...)`) |
| 10 | `tests/unit/services/{entity}.test.ts` | Patrón de `area.test.ts` (§25), mockeando el model |

## Reglas clave
- **Errores:** solo clases de `utils/errors.ts`. Solo `mapDbError` compara SQLSTATE. Un service reinterpreta errores por clase (`instanceof NotFoundError`), nunca por código (§21).
- **Código AP nuevo** en la BD → agregarlo en `mapDbError` y en el catálogo de db-guide §6.3.
- **Respuesta estándar** `{ success, data, error, requestId }`; validación 400 con `details` (§10, §11.5). No cambiar el formato sin coordinar con el frontend.
- **Roles:** `UserRole` de `src/interfaces/response.ts`. Por defecto: lectura `authenticate`; upsert `authorize('admin', 'editor')`; remove `authorize('admin')` (§12.3, §15).
- **Seguridad:** nunca exponer stack traces ni mensajes internos; nunca loguear passwords/tokens (redact de pino); nunca `pool.query` fuera de `utils/database.ts` (§11, §14, §28).
- **Auth:** en auth, AP404/AP409 se convierten en 401 genérico; nunca revelar si un email existe (§12.4).
- **Logs:** logger de pino, no `console.log` (§8).
- **Código en inglés**; mensajes al usuario en español.

## Pruebas (§25)
- Service: mockea el model; prueba éxito y la propagación de cada error (AP404 → NotFoundError, AP409 → ConflictError).
- Si agregas un código AP: prueba en `tests/unit/utils/dbError.test.ts`.
- Integración de rutas con supertest, mockeando services y `AuthService.isTokenRevoked`.

## Verificación
`yarn typecheck` · `yarn test` · `node scripts/check-standards.mjs`

## Al terminar, informa
Endpoints con método, roles y errores posibles; forma del payload de upsert (para `I{Entity}UpsertPayload` del front).
