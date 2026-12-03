# Instrucciones para agentes de IA

Este proyecto sigue los estándares del equipo. Léelos antes de cambiar una capa:

| Guía | Versión | Capa |
|---|---|---|
| `docs/guias/db-guide.md` | 2026-11 | PostgreSQL: schema `app`, stored functions jsonb, soft delete, errores SQLSTATE |
| `docs/guias/api-guide.md` | 3.3 | Node.js + Express + TypeScript: router → controller → service → model → query |
| `docs/guias/frontend-guide.md` | 2.4 | Next.js + Zustand + Axios: page → functional → hook → store → service |
| `docs/guias/storybook-guide.md` | 1.0 | Sistema de diseño en atomic design con Storybook |

> Ajusta esta tabla si el proyecto sigue una versión anterior de alguna guía.

## Cómo trabajar
- **Todo desarrollo nuevo usa la skill `desarrollar-tarea`:** analizar → plan → **esperar aprobación** → implementar → verificar → revisión independiente → informe.
- Skills por capa: `crear-entidad-db`, `crear-entidad-api`, `crear-entidad-front`, `componente-ui`.
- Subagentes: `analista` (solo lectura, antes de planificar) y `revisor` (revisión independiente al final).
- Checklists de revisión: `docs/estandares/checklists/`.

## Reglas que no se rompen
1. **Ninguna capa se salta a otra** (API: el service nunca importa express, el controller nunca toca la BD. Front: el functional nunca importa un service, el store nunca importa React, `ui` nunca usa store).
2. **Migraciones:** nunca editar una ya integrada; los cambios van en una migración nueva con el siguiente número.
3. **BD:** funciones `RETURNS jsonb` con `SECURITY DEFINER` + `SET search_path = app, pg_temp`; errores con `RAISE EXCEPTION ... USING ERRCODE = 'APxxx'`; prohibido `EXCEPTION WHEN OTHERS`; soft delete.
4. **Contratos sincronizados:** jsonb ↔ interface API ↔ schema Zod ↔ interface front; `UserRole` igual en BD, API y front.
5. **Código en inglés; textos visibles al usuario en español.**
6. **Nunca:** push, merge, despliegues, migraciones contra bases no locales, leer o editar `.env`, modificar hooks / `quality-gate.json` / `check-standards.mjs` / workflows de CI, debilitar una prueba para que pase.

## Verificación
- Raíz: `node scripts/check-standards.mjs` (0 errores).
- API: `yarn typecheck` · `yarn test`.
- Front: `yarn typecheck` · `yarn lint` · `yarn test` · `yarn build-storybook` (si tocaste ui).

## Mapa del proyecto
- Requerimiento: `docs/specs/requerimiento-ocr-tokens.md` · Specs: `docs/specs/` · Legado: `docs/legacy/`
- API: `api/`
- Front: `front-ocr/`
- Migraciones: no hay; el MVP no usa BD (ver `desviaciones.md`, DV-02)
- Desviaciones de las guías: `desviaciones.md`. Nada fuera de guía se implementa sin preguntar.
- Módulos sensibles (requieren aprobación explícita para tocarlos): ninguno todavía
