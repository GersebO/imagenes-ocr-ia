# Checklist — Frontend (frontend-guide 2.4)

`[AUTO]` = lo verifica `scripts/check-standards.mjs`. `[REVISIÓN]` = agente revisor o persona.

## Capas
- [AUTO] Functional y pages no importan services, stores ni `utils/api` (FE001)
- [AUTO] Store y services no importan React (FE002)
- [REVISIÓN] Page de una línea (o `AuthGuard` con roles)
- [REVISIÓN] Hook con un selector por campo; el functional solo usa el hook

## Contratos con la API
- [REVISIÓN] `I{Entity}` = interface del backend (fechas `string`, `updatedAt: string | null`)
- [REVISIÓN] `I{Entity}UpsertPayload` = schema Zod del backend
- [REVISIÓN] Rutas del service = rutas del router; URL base única `/api/v1`
- [REVISIÓN] `roles` de Sidebar y `AuthGuard` = `authorize(...)` de la API
- [AUTO] `UserRole` sincronizado (SYNC001)

## Comportamiento
- [REVISIÓN] Escrituras del store retornan `boolean`; el form se cierra con él
- [REVISIÓN] Errores con `parseApiError`: se muestra el mensaje del backend y `fieldErrors` por campo
- [REVISIÓN] Estados de carga y error visibles
- [REVISIÓN] Pantalla nueva dentro de `app-shell` con su opción de menú; solo login en `auth-layout`

## Convenciones y seguridad
- [REVISIÓN] Código en inglés; textos visibles en español
- [REVISIÓN] Naming de archivos, interfaces (`I...`), acciones (`{entity}{Action}`), handlers (`handle...`)
- [REVISIÓN] `'use client'` solo donde corresponde
- [AUTO] `process.env` solo en `utils/config.ts` (FE006)
- [REVISIÓN] Ningún secreto con prefijo `NEXT_PUBLIC_`
- [AUTO] Enlaces internos con `next/link` (FE005)
- [AUTO] Sin `console.log` (FE010, aviso)

## Pruebas
- [REVISIÓN] Test del store de la entidad (éxito, error con mensaje del backend, `fieldErrors`)
- [REVISIÓN] Cada criterio de aceptación con prueba
- [REVISIÓN] `yarn typecheck`, `yarn lint`, `yarn test` y `yarn build` pasan
