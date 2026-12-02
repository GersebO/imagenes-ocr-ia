---
name: desarrollar-tarea
description: Flujo completo para desarrollar un requerimiento (nueva funcionalidad, entidad, módulo o cambio) en proyectos que siguen las guías api/db/frontend/storybook del equipo. Úsalo siempre que se pida desarrollar, implementar o construir algo a partir de un prompt o de documentos de requerimientos. Planifica, se detiene a pedir aprobación del plan, y recién entonces implementa, verifica, pide revisión independiente y entrega un informe.
---

# Desarrollar una tarea

Seis fases. **La fase 2 es un punto de detención obligatorio**: sin aprobación explícita del usuario no se escribe código.

## Fase 0 — Identificar la tarea
- **ID:** usa el que entregue el usuario (ej. `NOT-024`). Si no hay, propone uno: `AAAAMMDD-slug-corto`.
- **Carpeta de la tarea:** `docs/tareas/<ID>/`. Ahí viven `plan.md` e `informe.md`.
- **Documentos de entrada:** si el usuario adjunta requerimientos, guárdalos o referencia su ruta en `docs/tareas/<ID>/entrada/`.

## Fase 1 — Analizar y planificar (sin tocar código)
1. Lanza el subagente **`analista`** con el objetivo, los documentos de entrada y las restricciones del usuario.
2. Con su resultado, escribe `docs/tareas/<ID>/plan.md` usando `plantillas/plan.md` (en la carpeta de esta skill). Reglas del plan:
   - Requisitos con ID (`REQ-1`…) y **criterios de aceptación verificables** (`CA-1`…), cada uno con la prueba que lo demostrará.
   - Archivos por capa, según las tablas "archivos a crear por entidad" de las guías (db-guide §14, api-guide §27, frontend-guide §20).
   - Migración nueva con su **número exacto** (siguiente libre). Nunca editar una existente.
   - Roles por endpoint y por pantalla.
   - Riesgos, fuera de alcance y preguntas abiertas.
   - Si los documentos contradicen el código, dilo en el plan; no lo resuelvas por tu cuenta.

## Fase 2 — Aprobación del plan ⛔ DETENTE
- Muestra un resumen corto del plan (alcance, archivos por capa, migraciones, riesgos, preguntas) y la ruta de `plan.md`.
- Pregunta: **"¿Apruebas el plan?"** y **termina tu turno**. No crees ramas, migraciones ni archivos de código.
- Si el usuario pide cambios: actualiza el plan, sube `Versión`, y vuelve a pedir aprobación.
- Con aprobación explícita ("apruebo", "adelante", "sí"): escribe en `plan.md` → `Estado: APROBADO · <fecha> · versión N`.
- **Desviaciones:** si durante la implementación necesitas algo fuera del plan (otro archivo de dominio, una migración no prevista, cambiar un contrato de API, tocar otro módulo), **detente y pide aprobación de la desviación**. Regístrala en el plan.

## Fase 3 — Implementar
- Rama: `feature/<ID>-slug` (si ya estás en un worktree o rama asignada por un orquestador, úsala).
- Orden por capas, cada una con su skill:
  1. BD → skill `crear-entidad-db`
  2. API → skill `crear-entidad-api`
  3. Front (interface, service, store, hook, functional, page, sidebar) → skill `crear-entidad-front`
  4. Componentes de sistema de diseño → skill `componente-ui`
- Escribe primero las pruebas de los criterios de aceptación. **No modifiques pruebas existentes** salvo que el plan lo diga (el hook te pedirá autorización).
- Commits pequeños por capa: `<ID>: <capa> — <qué>`. **Nunca push ni merge.**

## Fase 4 — Verificar
- En cada proyecto tocado ejecuta sus comandos: `yarn typecheck`, `yarn lint` (front), `yarn test`, y `yarn build-storybook` si tocaste ui.
- Ejecuta `node scripts/check-standards.mjs` y deja 0 errores.
- Al terminar tu turno, el hook Stop vuelve a correr los controles. Si fallan, corrige el **código**. Tienes 3 intentos; si no lo logras, la tarea queda **BLOQUEADA**.

## Fase 5 — Revisión independiente
- Lanza el subagente **`revisor`** pasándole **solo el ID de la tarea**. No le pases tu resumen ni tu razonamiento.
- `CAMBIOS REQUERIDOS` → corrige lo que esté dentro del alcance y lánzalo una vez más.
- Si en la segunda revisión persiste un hallazgo crítico o importante, o el veredicto es `BLOQUEADO`, la tarea queda **BLOQUEADA**.

## Fase 6 — Informe y entrega
- Escribe `docs/tareas/<ID>/informe.md` con `plantillas/informe.md`. Incluye el veredicto del revisor tal cual.
- Estado final: **LISTA PARA REVISIÓN** o **BLOQUEADA**.
- Responde al usuario en pocas líneas: estado, rama, commits, ruta del informe y qué necesita decidir. Él hace el push, el PR y el merge.

## Lo que nunca haces
- Implementar sin plan aprobado.
- Editar migraciones ya integradas, `.env`, hooks, `quality-gate.json`, `check-standards.mjs` o workflows de CI.
- Debilitar o borrar una prueba para que pase.
- Push, merge, migraciones contra bases que no sean locales, despliegues.
