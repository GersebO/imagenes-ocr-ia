# <ID> — <Título corto>

Estado: PENDIENTE DE APROBACIÓN
Versión: 1
Fecha: <AAAA-MM-DD>
Documentos de entrada: <rutas o "prompt del usuario">

## Objetivo
<Qué se quiere lograr y para quién, 2-4 líneas.>

## Contexto actual
<Qué existe hoy (según el analista), versión de guías del proyecto.>

## Requisitos
| ID | Requisito |
|---|---|
| REQ-1 | ... |

## Criterios de aceptación
| ID | Criterio verificable | Requisito | Prueba que lo demuestra |
|---|---|---|---|
| CA-1 | Dado ..., cuando ..., entonces ... | REQ-1 | `tests/unit/services/x.test.ts` › "..." |

## Cambios por capa
### Base de datos
- Migración nueva: `migrations/NNN_<nombre>.sql` (última actual: `NNN-1_...`)
- Tabla(s): ...
- Funciones: `app.<entity>_get_all`, `_get_by_id`, `_upsert`, `_delete_by_id` · errores: AP404 / AP409 / ...

### API
| Endpoint | Método | Roles | Errores de negocio |
|---|---|---|---|
| `/<entities>/getAll` | GET | autenticado | — |

Archivos: interfaces/models, schemas, queries, models, services, controllers, routers, routers/index.ts, tests.

### Frontend
- Interface, service, store, hook, `{Entity}List`, `{Entity}Form`, page `src/app/(app)/<entities>/page.tsx`, ítem del Sidebar (roles: ...), test del store.

### Sistema de diseño (ui)
- Componentes nuevos o variantes: ... (nivel atomic) · o "ninguno"

## Contratos a sincronizar
- Claves del jsonb ↔ `interfaces/models/<entity>.ts` (API) ↔ `<entity>.interface.ts` (front)
- Parámetros de `<entity>_upsert` ↔ `upsert<Entity>Schema` ↔ `I<Entity>UpsertPayload`
- Roles: `authorize(...)` ↔ Sidebar/AuthGuard

## Riesgos
- ...

## Fuera de alcance
- ...

## Contradicciones detectadas (documentos vs código)
- ... (o "ninguna")

## Preguntas abiertas
- ... (o "ninguna")

## Desviaciones aprobadas durante la implementación
- (vacío al inicio)
