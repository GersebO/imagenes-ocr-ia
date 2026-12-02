# Checklist — API (api-guide 3.3)

`[AUTO]` = lo verifica `scripts/check-standards.mjs`. `[REVISIÓN]` = agente revisor o persona.

## Capas
- [AUTO] `pool` solo en `utils/database.ts` y el health check (API001)
- [AUTO] Models solo con `dbQuery`; no importan express/services/controllers (API001, API004)
- [AUTO] Services no importan express, queries ni la BD (API002)
- [AUTO] Controllers no importan models, queries ni la BD (API003)
- [AUTO] Queries sin interpolación `${}` (API006)
- [AUTO] Solo `mapDbError` compara SQLSTATE (API005)
- [REVISIÓN] Controllers sin lógica: extraen, llaman al service, `sendResponse`, `next(err)`
- [REVISIÓN] Services sin chequeos de null ni `getById` previo a update/delete
- [REVISIÓN] Router registrado en `routers/index.ts`

## Contratos
- [REVISIÓN] Interface del model = claves exactas del jsonb; `updatedAt: Date | null`; sin `deletedAt`
- [REVISIÓN] Un solo `upsert{Entity}Schema`; `trim()` antes de `min()`; email `trim().toLowerCase()` antes de `email()`
- [REVISIÓN] Parámetros de la query en el mismo orden que la stored function (`$1` = id)
- [REVISIÓN] Upsert responde 201 al crear y 200 al actualizar
- [REVISIÓN] Formato `{ success, data, error, requestId }` sin cambios; 400 de validación con `details`

## Seguridad
- [REVISIÓN] Toda ruta de datos con `authenticate`; escritura con `authorize(...)` acorde al plan
- [REVISIÓN] `validateRequest` en toda ruta que recibe body/params/query
- [REVISIÓN] Ningún endpoint expone stack traces, mensajes internos ni `passwordHash`
- [REVISIÓN] En auth, AP404/AP409 → 401 genérico (no revelar existencia)
- [REVISIÓN] Logs sin passwords ni tokens
- [AUTO] Sin `console.log` (API007, aviso)
- [AUTO] Roles sincronizados (SYNC001)

## Pruebas
- [REVISIÓN] Test unitario del service (éxito + cada error que puede propagar)
- [REVISIÓN] Código AP nuevo → test en `dbError.test.ts`
- [REVISIÓN] Cada criterio de aceptación del plan tiene una prueba que lo demuestra
- [REVISIÓN] `yarn typecheck` y `yarn test` pasan; cobertura ≥ 70%
