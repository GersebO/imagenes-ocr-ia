---
name: crear-entidad-db
description: Crea o modifica la capa de base de datos (PostgreSQL, schema app) según db-guide 2026-11 — migración dbmate con tabla y stored functions jsonb, soft delete y errores con SQLSTATE. Úsalo para cualquier tabla, función o migración nueva.
---

# Capa de base de datos

Referencia completa: `docs/guias/db-guide.md`. Plantilla lista para adaptar: `plantilla-migracion.sql` (en esta carpeta).

## Pasos
1. **Número de migración:** mira la carpeta `migrations/` y usa el siguiente número libre con el mismo formato que las existentes (`004_nombre.sql`). Nunca edites ni renombres una migración existente: los cambios a algo ya aplicado van en una migración **nueva**.
2. **Archivo** con bloques `-- migrate:up` y `-- migrate:down` (el `down` revierte en orden inverso: funciones primero, después tabla).
3. **Tabla** en `app.`, `snake_case` singular, con columnas estándar:
   `id uuid PK DEFAULT gen_random_uuid()`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NULL`, `deleted_at timestamptz NULL`.
   Índice único sobre el identificador natural (§2). FKs con `REFERENCES app.<tabla>(id)`.
4. **Funciones** CRUD (§7): `{entity}_get_all`, `_get_by_id`, `_upsert`, `_delete_by_id`; `_get_by_fields` si hay filtros (§7.3).
5. Verifica con `node scripts/check-standards.mjs`.
6. Aplicar la migración (`yarn db:migrate`) **solo contra una BD local** y con autorización (el hook la pedirá).

## Reglas que no se negocian
| Regla | Detalle (db-guide) |
|---|---|
| Retorno | `RETURNS jsonb`. El jsonb **es** el resultado: objeto o array. Nunca `SETOF`, `TABLE` ni `{ status, data }` (§5, §6) |
| Seguridad | `SECURITY DEFINER` **y** `SET search_path = app, pg_temp` en todas (§5) |
| `STABLE` | Solo en lecturas puras (§5) |
| Errores de negocio | `RAISE EXCEPTION '<mensaje en español para el usuario>' USING ERRCODE = 'AP404' \| 'AP409' \| 'AP422', DETAIL = format(...)` (§6.2, §6.3) |
| Errores de integridad | Unique, FK, CHECK: se dejan propagar con su SQLSTATE nativo (§6.2) |
| Prohibido | `EXCEPTION WHEN OTHERS`, `RAISE` sin `ERRCODE`, retornar `NULL`/`{}` para indicar error (§6.4) |
| Captura puntual | Solo una condición específica (`WHEN unique_violation`) y siempre relanzando con `AP409` (§6.4). Preferir `ON CONFLICT` |
| Listas | `COALESCE(jsonb_agg(...), '[]'::jsonb)`: nunca `null`; lista vacía no es error (§7.1) |
| Claves JSON | camelCase con `jsonb_build_object('createdAt', t.created_at)`. Nunca `row_to_json` sin alias (§6.1) |
| Soft delete | Nunca `DELETE` físico en entidades de negocio. Todas las lecturas filtran `deleted_at IS NULL` (§3) |
| Upsert | `p_id` primero (NULL = crear). Al crear, reactiva un registro soft-deleted; si choca con uno activo → `AP409`. Update de id inexistente → `AP404` (§7.4 patrón A) |
| delete_by_id | Soft delete; sin filas → `AP404`; retorna la lista actualizada (`get_all`) (§7.5) |
| Normalización | Códigos/identificadores `UPPER(TRIM())`, email `LOWER(TRIM())`, textos generales tal cual (§11) |
| Nombres | Parámetros `p_`, variables `v_`, funciones `{entity}_{action}` (§2, §5) |
| Código AP nuevo | Se agrega en el catálogo (§6.3) **y** en `mapDbError` del backend al mismo tiempo |

## Patrones especiales
- Filtros opcionales: §7.3 (mínimo un filtro, si no `AP422`).
- Entidad que depende de otra (1:1): §7.4 patrón C y §4.
- Many-to-many: §8. Cabecera + detalle: §9. Ingesta orquestada: §10.

## Al terminar, informa
- Nombre del archivo de migración y funciones creadas, con sus errores posibles (para el model de la API).
- Claves exactas del jsonb que retorna `get_by_id` (para las interfaces).
