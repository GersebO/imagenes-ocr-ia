# Informe — OCR-002 — Versión 2: Mini IA con MiniMax

Estado final: LISTA PARA REVISIÓN
Rama: `feature/OCR-002-mini-ia`
Plan: `docs/tareas/OCR-002/plan.md` (versión 1, aprobado 2026-12-03, incluye Q-1, Q-2 y Q-3)

## Resumen
Se actualizaron las cuatro especificaciones de `docs/specs/` a **v1.2** (aprobadas una por una), se archivaron los requerimientos v1.0 y v1.1 en `docs/legacy/`, se registraron y aprobaron las desviaciones `DV-16` a `DV-21` (y ajustes en `DV-01`, `DV-08`, `DV-10`) en `desviaciones.md`, y se implementó la **Versión 2 (Mini IA con MiniMax)** en `api/` y `front-ocr/` usando cliente simulado (`MockAiClient`) y variables de entorno del backend, sin escribir ni leer `.env` ni incluir ninguna clave en el repositorio.

## Criterios de aceptación
*(Todos los criterios y pruebas del MVP `CA-1` a `CA-13`, `CA-DB-1` y `CA-DB-2` siguen pasando sin regresiones.)*

| ID | Resultado | Evidencia |
|---|---|---|
| CA-14 | ✅ | `api/tests/unit/utils/config.test.ts` · `api/tests/integration/routes/ai.test.ts` · `front-ocr/src/components/ui/organisms/ai-actions.stories.tsx` (`play`) · `front-ocr/tests/unit/store/ai.store.test.ts` · `front-ocr/tests/unit/functional/OcrConverter.test.tsx` |
| CA-15 | ✅ | `api/tests/integration/routes/ai.test.ts` · `api/tests/unit/services/ai.test.ts` · `api/tests/unit/engines/minimaxAiClient.test.ts` · `api/tests/unit/engines/mockAiClient.test.ts` · `ai.store.test.ts` · `OcrConverter.test.tsx` |
| CA-16 | ✅ | `api/tests/integration/routes/ai.test.ts` · `api/tests/integration/engines/imageProcessor.test.ts` (`prepareForAi`) · `ocr-result.stories.tsx` (`play`) · `ai-actions.stories.tsx` (`play`) · `OcrConverter.test.tsx` |
| CA-17 | ✅ | `ai-usage.stories.tsx` (`play`: última operación + acumulado + desglose Entrada/Salida) · `ai.store.test.ts` · `OcrConverter.test.tsx` (acumulación, desglose y reinicio al cargar una segunda imagen) |
| CA-18 | ✅ | `api/tests/integration/routes/ai.test.ts` (`502`/`504`) · `api/tests/unit/services/ai.test.ts` · `minimaxAiClient.test.ts` · `ai.store.test.ts` · `OcrConverter.test.tsx` (conserva OCR y copia tras `502`) |
| CA-19 | ✅ | `api/tests/integration/routes/ai.test.ts` (Zod `400` con `details`, `AI_MAX_TEXT_CHARS`/`100kb` → `413`, `aiLimiter` → `429`) · `ai.service.test.ts` · `ai.store.test.ts` (`fieldErrors`) |
| CA-20 | ✅ | `config.test.ts` (`AI_MODE=mock` bloqueado en producción) · `minimaxAiClient.test.ts` (prompts de datos, sin `tools`) · `ai.test.ts` (logger espiado, `REDACT_PATHS`, CORS sin `credentials`) · revisión estática sin claves en repo/front/Docker |
| CA-21 | ✅ | `api/src/interfaces/engines.ts` (`OcrEngine`, `AiClient`, `OcrTimeoutError`) · `api/tests/unit/services/ocr.test.ts` · `api/tests/unit/services/ai.test.ts` |
| CA-22 | ✅ | `README.md` (privacidad actualizada con IA activa y tabla de variables sin valores) · `api/.env.example` · `AGENTS.md` |
| CA-23 | ⏳ Pendiente de clave real | Diferido explícitamente según plan (DE-4, DE-6): requiere colocar `MINIMAX_API_KEY` en `api/.env` local y probar 3 imágenes de muestra (texto, gráfico/diagrama y mixta) para confirmar el modelo (`P-14`) y fidelidad |

## Commits
- `a28f479` `OCR-002: docs — specs v1.2 y plan`
- `ec2e8bf` `OCR-002: api — interfaces, configuración y motores`
- `4a22b29` `OCR-002: api — endpoints de mini IA`
- `7e78d45` `OCR-002: ui — componentes de mini IA y versiones`
- `eafdc69` `OCR-002: front — flujo mini IA y documentación`
- `bac1d29` `OCR-002: calidad — correcciones de revisión independiente`
- *(este commit)* `OCR-002: docs — informe de cierre`

## Archivos modificados
| Capa | Archivo | Acción |
|---|---|---|
| Docs / Specs | `docs/specs/{requerimiento-ocr-tokens,ocr-functional,ocr-db,ocr-api,ocr-front}.md`, `desviaciones.md`, `docs/legacy/requerimiento-ocr-tokens*.md`, `docs/tareas/OCR-002/{plan,informe}.md`, `README.md`, `AGENTS.md` | nuevo / modificado / movido |
| BD | Ninguno (`ocr-db.md` v1.2 aprobada) | — |
| API | `api/package.json`, `api/yarn.lock` (`zod`), `api/.env.example`, `api/docker-compose.yml` | modificado |
| API | `api/src/interfaces/{ai,engines}.ts`, `api/src/schemas/ai.ts`, `api/src/middlewares/validateRequest.ts`, `api/src/engines/{index,tesseractOcrEngine,minimaxAiClient,mockAiClient,disabledAiClient}.ts`, `api/src/services/ai.ts`, `api/src/controllers/ai.ts`, `api/src/routers/ai.ts` | nuevo |
| API | `api/src/utils/{config,logger,imageType}.ts`, `api/src/middlewares/{cors,rateLimiter,errorHandler}.ts`, `api/src/engines/{imageProcessor,ocrEngine}.ts`, `api/src/services/ocr.ts`, `api/src/routers/index.ts`, `api/src/app.ts`, `api/src/server.ts` | modificado |
| API Tests | `api/tests/unit/utils/config.test.ts`, `api/tests/unit/engines/{minimaxAiClient,mockAiClient}.test.ts`, `api/tests/unit/services/ai.test.ts`, `api/tests/integration/routes/ai.test.ts` | nuevo |
| API Tests | `api/tests/integration/engines/imageProcessor.test.ts`, `api/tests/unit/services/ocr.test.ts` | ampliado |
| UI / Storybook | `front-ocr/src/components/ui/atoms/badge.{tsx,stories.tsx}`, `front-ocr/src/components/ui/organisms/{ai-actions,ai-usage}.{tsx,stories.tsx}` | nuevo |
| UI / Storybook | `front-ocr/src/components/ui/organisms/{image-dropzone,ocr-result}.{tsx,stories.tsx}`, `front-ocr/src/components/ui/fixtures/ocr.ts`, `front-ocr/src/components/ui/foundations.mdx`, `front-ocr/src/components/ui/pages/ocr.stories.tsx` | modificado |
| Front | `front-ocr/src/store/interfaces/ai.interface.ts`, `front-ocr/src/store/services/ai.service.ts`, `front-ocr/src/store/zustand/ai.store.ts`, `front-ocr/src/store/hooks/useAi.hook.ts`, `front-ocr/tests/unit/services/ai.service.test.ts`, `front-ocr/tests/unit/store/ai.store.test.ts` | nuevo |
| Front | `front-ocr/src/components/functional/ocr/OcrConverter.tsx`, `front-ocr/tests/unit/functional/OcrConverter.test.tsx` | modificado |

## Verificación ejecutada
| Comando | Proyecto | Resultado |
|---|---|---|
| `node scripts/check-standards.mjs` | raíz | 0 errores, 0 avisos |
| `yarn typecheck` | `api` | OK |
| `yarn test:coverage` | `api` | 13 suites / 92 tests pasan (0 fallan) · cobertura ≥ 95 % líneas, ≥ 86 % ramas |
| `yarn build` | `api` | OK |
| `yarn typecheck` | `front-ocr` | OK |
| `yarn lint` | `front-ocr` | OK (0 errores) |
| `yarn test:coverage` | `front-ocr` | 7 suites / 37 tests unitarios pasan (0 fallan) · cobertura ≥ 94 % líneas, ≥ 88 % ramas |
| `yarn test:storybook` | `front-ocr` | 17 suites de historias en Chromium pasan (0 fallan) |
| `yarn build` | `front-ocr` | OK |
| `yarn build-storybook` | `front-ocr` | OK |

## Revisión independiente
- **Ronda 1 (`CAMBIOS REQUERIDOS`):** 0 críticos, 1 importante (`CA-17`: faltaba probar en `OcrConverter.test.tsx` el reinicio al cargar una segunda imagen y el desglose `Entrada`/`Salida` visible en `ai-usage.stories.tsx` y `OcrConverter.test.tsx`) y 5 menores (`fieldErrors` en `ai.store.test.ts`, copia explícita tras error `502` en `OcrConverter.test.tsx`, mover `OcrTimeoutError` a `api/src/interfaces/engines.ts`, normalizar barra final en `api/src/app.ts` para el parser `100kb`, y permitir volver a `null` en los controles Storybook de `loadingAction` y `aiOrigin`).
- **Resolución:** se corrigieron el hallazgo importante y los 5 hallazgos menores en el commit `bac1d29` y se volvió a correr la batería completa de 10 comandos en verde.
- **Ronda 2 — Veredicto final del revisor tal cual:**
  > **Veredicto: APROBADO**
  > Críticos: Ninguno. Importantes: Ninguno (hallazgo previo de CA-17 resuelto). Menores: Ninguno (los 5 hallazgos menores de la ronda 1 fueron resueltos). Fuera de alcance detectado: Ninguno. Revisión estática de reglas de `scripts/check-standards.mjs`: 0 errores y 0 avisos.

## Desviaciones del plan
- Ninguna desviación nueva fuera de las ya aprobadas en `desviaciones.md` (`DV-01` a `DV-21`) y en `docs/tareas/OCR-002/plan.md` (`Q-1`, `Q-2`, `Q-3`).
- Nota técnica menor: en `api/src/utils/config.ts` se omitió `dotenv.config()` cuando `NODE_ENV === "test"` para garantizar que las pruebas automatizadas nunca lean el `.env` local (ni una posible clave real).

## Pruebas existentes modificadas
- `api/tests/integration/engines/imageProcessor.test.ts`: solo se agregó una prueba nueva para `prepareForAi` sin modificar ninguna prueba existente.
- `api/tests/unit/services/ocr.test.ts`: solo se agregó una prueba nueva de inyección de `OcrEngine` (CA-21) sin modificar ninguna prueba existente.
- `front-ocr/tests/unit/functional/OcrConverter.test.tsx`: se agregó reset de `useAiStore` y stub de `GET /ai/status` en `beforeEach`/`setup` (previsto en el plan), conservando intactas todas las aserciones del MVP y sumando pruebas de V2 (`CA-14` a `CA-18`).

## Pendientes y riesgos para quien integra
- **CA-23 (prueba manual con clave real):** pendiente hasta recibir `MINIMAX_API_KEY` de Claudio. Para probar en local sin clave antes de recibirla, usar `AI_MODE=mock` en desarrollo (`NODE_ENV=development`).
- **Límites `[por confirmar]` hasta P-8:** `AI_TIMEOUT_MS=60000`, `AI_RATE_LIMIT_MAX_REQUESTS=10`, `AI_MAX_TEXT_CHARS=50000`, `AI_MAX_IMAGE_EDGE=2048` y `MINIMAX_MODEL=MiniMax-M3.1-Flash` (P-14) son todos ajustables por variables de entorno en `api/.env` sin cambiar código.
- **Docker con `API_HOST=127.0.0.1`:** `api/docker-compose.yml` usa `network_mode: host` para Linux; en macOS/Windows (Docker Desktop) ejecutar `api` directo en el host con `yarn dev`. Recordar que `api/Dockerfile` fija `NODE_ENV=production`, por lo que `AI_MODE=mock` aborta el arranque por diseño.

## Decisiones que necesita tomar el usuario
1. **Cuándo probar con clave real (CA-23):** cuando recibas `MINIMAX_API_KEY`, colócala únicamente en tu `api/.env` local (nunca en el repo), arranca `api` (`yarn dev`) y `front-ocr` (`yarn dev`) y prueba 3 imágenes de muestra (texto, gráfico/diagrama y mixta) para confirmar el nombre exacto del modelo (`P-14`), los límites del plan (`P-8`/`P-9`/`P-12`) y que «Mejorar texto (IA externa)» no altera contenido.
2. **Integración git:** revisar la rama `feature/OCR-002-mini-ia` y, si estás conforme, realizar el push, PR y merge a `main`.
