# Checklist — Base de datos (db-guide 2026-11)

`[AUTO]` = lo verifica `scripts/check-standards.mjs` (regla entre paréntesis). `[REVISIÓN]` = lo revisa el agente revisor o una persona.

## Migración
- [AUTO] Bloques `-- migrate:up` y `-- migrate:down` (DB004)
- [AUTO] Ninguna migración ya integrada fue modificada, renombrada o borrada (MIG001)
- [REVISIÓN] Número = siguiente libre, mismo formato que las existentes
- [REVISIÓN] El `down` revierte todo lo del `up` en orden inverso
- [REVISIÓN] Si altera una tabla con datos: el cambio es seguro con los datos existentes (NOT NULL con default, normalizaciones que pueden chocar con únicos, etc.)

## Tabla
- [REVISIÓN] Schema `app`, `snake_case` singular (excepción documentada: tablas de auth)
- [REVISIÓN] `id uuid` + `created_at` + `updated_at NULL` + `deleted_at NULL`
- [AUTO] Fechas `timestamptz` (DB008, aviso)
- [REVISIÓN] Índice único sobre el identificador natural; FKs declaradas

## Funciones
- [AUTO] `SECURITY DEFINER` + `SET search_path` (DB002)
- [AUTO] Retorna jsonb, no `SETOF`/`TABLE` (DB006) ni envoltorio `{ status }` (DB007)
- [AUTO] Sin `EXCEPTION WHEN OTHERS` (DB001); todo `RAISE EXCEPTION` con `ERRCODE` (DB003)
- [AUTO] Cada código AP existe en `mapDbError` (DB005)
- [REVISIÓN] `STABLE` solo en lecturas
- [REVISIÓN] Mensajes de `RAISE` en español, claros, sin detalles internos; datos técnicos en `DETAIL`; sin emails ni hashes en `DETAIL`
- [REVISIÓN] Claves camelCase con `jsonb_build_object` (sin `row_to_json` sin alias)
- [REVISIÓN] Listas con `COALESCE(..., '[]'::jsonb)`
- [REVISIÓN] Todas las lecturas filtran `deleted_at IS NULL`; sin `DELETE` físico en entidades de negocio
- [REVISIÓN] Upsert: `p_id` primero; reactiva soft-deleted; AP409 si choca con activo; AP404 si actualiza id inexistente
- [REVISIÓN] `delete_by_id` lanza AP404 sin filas y retorna `get_all`
- [REVISIÓN] Normalización: `UPPER(TRIM())` en códigos, `LOWER(TRIM())` en email
- [REVISIÓN] `get_by_fields` exige al menos un filtro (AP422)
- [AUTO] Roles del `CHECK` = `UserRole` de API y front (SYNC001)
