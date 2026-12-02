---
name: crear-entidad-front
description: Crea o modifica pantallas y entidades del frontend Next.js + TypeScript + Zustand según frontend-guide 2.4 — interface, service Axios, store, hook, componentes functional, page y Sidebar. Úsalo para cualquier pantalla, módulo o consumo de API en el frontend.
---

# Capa Frontend

Referencia completa con código listo: `docs/guias/frontend-guide.md` (§20 "Cómo agregar una nueva entidad"; §16 para `AreaList` / `AreaForm`; §22 para tests).

## Arquitectura (regla estricta, §1)
```
Page → Functional → Hook → Zustand Store → Service (Axios) → API
```
El functional nunca importa un service. El store nunca importa React. Los componentes `ui` no usan store.

## Archivos por entidad nueva (§20)
| # | Archivo | Contenido |
|---|---|---|
| 1 | `src/store/interfaces/{entity}.interface.ts` | `I{Entity}` (fechas `string`, `updatedAt: string \| null`) y `I{Entity}UpsertPayload`. Comentario "Sincronizar con: api/src/interfaces/models/{entity}.ts" |
| 2 | `src/store/services/{entity}.service.ts` | `{entity}Service` con `getAll`, `getById`, `upsert`, `remove` sobre `api` de `utils/api`, tipado `IDataResponse<T>` |
| 3 | `src/store/zustand/{entity}.store.ts` | `use{Entity}Store`: `{entity}List`, `selected{Entity}`, `isLoading`, `hasError`, `errorMessage`, `fieldErrors`; acciones `{entity}GetAll/Upsert/Remove/Select/ClearError`. Escrituras retornan `boolean`. Errores con `parseApiError` |
| 4 | `src/store/hooks/use{Entity}.hook.ts` | `use{Entity}` con un selector por campo |
| 5 | `src/components/functional/{entity}/{Entity}List.tsx` | Patrón de `AreaList` (§16) |
| 6 | `src/components/functional/{entity}/{Entity}Form.tsx` | Patrón de `AreaForm`: se cierra con el `boolean` de upsert, muestra `fieldErrors` por campo y `errorMessage` del backend |
| 7 | `src/app/(app)/{entities}/page.tsx` | Una línea: `return <{Entity}List />`. Con roles: `<AuthGuard roles={[...]}>` (§17) |
| 8 | `src/components/layout/Sidebar.tsx` | **Modificar:** agregar ítem (`roles` si aplica) |
| 9 | `tests/unit/store/{entity}.store.test.ts` | Patrón §22 |

## Sincronización con la API (obligatorio)
- Claves de `I{Entity}` = claves del jsonb de la stored function = interface del backend.
- `I{Entity}UpsertPayload` = `upsert{Entity}Schema` del backend.
- Rutas del service = rutas del router (`/{entities}/getAll`…). Una sola URL base `/api/v1`.
- `roles` del Sidebar y de `AuthGuard` = `authorize(...)` del router.
- `UserRole` igual en front, API y CHECK de la BD.

## Reglas clave
- **Naming (§19):** código en inglés; textos visibles en español. Interfaces `I...`, payloads `I{Entity}{Action}Payload`, handlers `handle...`, archivos `{entity}.service.ts`, `use{Entity}.hook.ts`.
- **`'use client'`** solo donde hay hooks, eventos o store; la page no la necesita (§19).
- **Variables de entorno** solo en `src/utils/config.ts`, leídas de forma literal; ningún secreto con `NEXT_PUBLIC_` (§24).
- **Enlaces internos** con `next/link`, nunca `<a>` (§14).
- **Errores:** mostrar el mensaje del backend, no "Request failed with status code…" (§24).
- **Pantallas nuevas** son contenido de `app-shell` (opción del menú); solo el login usa `auth-layout`.
- **UI:** usa componentes de `src/components/ui/`. Si falta uno o una variante, créalo con la skill `componente-ui`; no escribas markup con estilos sueltos en el functional.
- **Sin `middleware.ts`**: la protección es `AuthGuard` (§13).

## Verificación
`yarn typecheck` · `yarn lint` · `yarn test` · `node scripts/check-standards.mjs`
