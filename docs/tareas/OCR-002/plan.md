# OCR-002 — Versión 2: Mini IA con MiniMax (cliente simulado y configuración por entorno)

Estado: APROBADO · 2026-12-03 · versión 1 (incluye Q-1, Q-2 y Q-3)
Versión: 1
Fecha: 2026-12-03
Documentos de entrada: `docs/specs/requerimiento-ocr-tokens.md` (v1.2) · `docs/specs/ocr-functional.md`, `ocr-db.md`, `ocr-api.md`, `ocr-front.md` (v1.2 aprobadas) · `desviaciones.md`

## Objetivo
Sumar a la aplicación local de OCR una **mini IA externa** (MiniMax, modelo `MiniMax-M3.1-Flash` vía endpoint compatible con Anthropic) para **mejorar el texto del OCR en Markdown** sin alterar contenido y **describir imágenes** (gráficos, fotos y diagramas), con tres versiones independientes por imagen (**OCR**, **Mejorado**, **Descripción**), consumo de IA visible (última operación y acumulado), IA opcional sin clave, tolerancia a fallas y desacople interno detrás de `OcrEngine` y `AiClient`. Mientras no llegue la clave real, se construye y prueba con un cliente simulado (`MockAiClient`) y variables de entorno.

## Contexto actual
Existe el MVP (`OCR-001`) en `main` (`6f9e725`), siguiendo `api-guide.md` 3.3, `db-guide.md` 2026-11 (no aplica BD), `frontend-guide.md` 2.4 y `storybook-guide.md` 1.0, con desviaciones aprobadas `DV-01` a `DV-21`.
- `api/`: Express 5 + TypeScript 6.0.3 (`POST /api/v1/ocr/convert`, `GET /health`), sin `zod`, sin `validateRequest`, sin interfaces `OcrEngine`/`AiClient`, `express.json({ limit: "10kb" })` global, `cors.ts` con `PUT/PATCH/DELETE` y `credentials: true`, `docker-compose.yml` con `API_HOST: 0.0.0.0`.
- `front-ocr/`: Next.js 16.5 + Zustand + Axios + Tailwind v4 + shadcn/ui + Storybook 10 (`OcrConverter` con una única versión `ocrResult`, sin módulo `ai`, sin atom `badge`).
- BD: sin migraciones ni `pg` (`ocr-db.md` v1.2 aprobada).

## Requisitos
| ID | Requisito |
|---|---|
| REQ-1 | Privacidad actualizada y aislamiento de la IA: OCR 100 % local; IA externa solo por acción explícita con botones «(IA externa)» y aviso visible; texto e imagen tratados estrictamente como datos, nunca instrucciones, y sin herramientas; sin guardar ni loguear imágenes ni textos (RQ-11, DV-21) |
| REQ-2 | Mejorar texto con IA en Markdown sin agregar ni quitar contenido, partiendo siempre de la versión OCR y guardando en versión **Mejorado** con su propio ahorro (RQ-12, S-4) |
| REQ-3 | Describir imagen con IA (copia en color) incluso si el OCR no detectó texto, guardando en versión **Descripción** con su propio ahorro y selector entre las 3 versiones (RQ-13, S-4) |
| REQ-4 | IA opcional sin `MINIMAX_API_KEY` (arranque y `/health` en 200, botones deshabilitados con aviso) y cliente simulado `MockAiClient` (`AI_MODE=mock`, bloqueado en `NODE_ENV=production`) (RQ-14, DE-6, DV-17) |
| REQ-5 | Acceso a MiniMax con API key, modelo y URL por variables de entorno del backend; nunca en front, respuestas, logs, repo ni Docker; endurecimiento `127.0.0.1` también en Docker y CORS solo hacia el front (RQ-15, DE-2, DE-4, DV-08, DV-16) |
| REQ-6 | Consumo de tokens de la IA (entrada, salida, total desde `usage`) separado del panel de ahorro, mostrando **última operación** y **acumulado por imagen** (RQ-16, P-13, S-5) |
| REQ-7 | Tolerancia a fallas: ante error o timeout de IA, mensaje claro, sin bloqueo y conservando intactas las versiones existentes del OCR (RQ-17) |
| REQ-8 | Protección del gasto: límite de tamaño de texto (`413`), límite de imagen y `aiLimiter` por minuto (`429`), todos configurables y marcados `[por confirmar]` hasta P-8 (RQ-18, DV-18, DV-20) |
| REQ-9 | Desacople detrás de interfaces `OcrEngine` y `AiClient` dentro de `api` sin romper `/ocr/convert` ni el front (RQ-19, DE-5, DV-16) |

## Criterios de aceptación
*(Se conservan y ejecutan todas las pruebas vigentes `CA-1` a `CA-13`, `CA-DB-1` y `CA-DB-2` del MVP.)*

| ID | Criterio verificable | REQ | Prueba que lo demuestra |
|---|---|---|---|
| CA-14 | Sin `MINIMAX_API_KEY` (y sin `AI_MODE=mock`), `api` arranca, `/health` da 200 (`ai: "disabled"`), `/ai/status` da `{ enabled: false, mode: "disabled" }`, `/ai/improve` y `/ai/describe` dan `503`, y en front los botones «Mejorar texto (IA externa)» y «Describir imagen (IA externa)» están deshabilitados con aviso | 4 | `api/tests/integration/routes/ai.test.ts` · `front-ocr/src/components/ui/organisms/ai-actions.stories.tsx` (`play`) · `front-ocr/tests/unit/functional/OcrConverter.test.tsx` |
| CA-15 | «Mejorar texto (IA externa)» parte siempre del texto OCR, devuelve Markdown sin alterar contenido, lo guarda en versión **Mejorado** sin sobrescribir **OCR** y calcula el ahorro de esa versión | 2 | `api/tests/integration/routes/ai.test.ts` · `api/tests/unit/services/ai.test.ts` · `api/tests/unit/engines/minimaxAiClient.test.ts` · `front-ocr/tests/unit/store/ai.store.test.ts` · `OcrConverter.test.tsx` |
| CA-16 | «Describir imagen (IA externa)» funciona incluso cuando el OCR no detectó texto, guarda en **Descripción** sin sobrescribir las demás, el selector alterna entre versiones actualizando texto y ahorro, y «Copiar texto» copia la versión elegida | 3 | `api/tests/integration/routes/ai.test.ts` · `api/tests/integration/engines/imageProcessor.test.ts` (`prepareForAi`) · `ocr-result.stories.tsx` (`play`) · `OcrConverter.test.tsx` |
| CA-17 | Los tokens gastados por la IA (entrada, salida, total) se muestran separados del ahorro para la **última operación** y el **acumulado por imagen**, junto al aviso visible de IA externa (o simulada), y se reinician al cargar otra imagen | 1, 6 | `front-ocr/src/components/ui/organisms/ai-usage.stories.tsx` (`play`) · `ai.store.test.ts` · `OcrConverter.test.tsx` |
| CA-18 | Ante error de proveedor (`502`) o timeout (`504`/`ECONNABORTED`), se muestra mensaje claro, la app no se bloquea y las versiones existentes del OCR permanecen intactas y copiables | 7 | `api/tests/integration/routes/ai.test.ts` · `api/tests/unit/engines/minimaxAiClient.test.ts` · `ai.store.test.ts` · `OcrConverter.test.tsx` |
| CA-19 | Textos que excedan `AI_MAX_TEXT_CHARS` o `100kb` devuelven `413`; payload JSON inválido devuelve `400` con `details`; exceso de solicitudes de IA/min devuelve `429` | 8 | `api/tests/integration/routes/ai.test.ts` |
| CA-20 | La clave no aparece en front, respuestas, logs (`redact`), repo ni Docker; `AI_MODE=mock` en `NODE_ENV=production` aborta el arranque; CORS restringido al front sin `credentials`; prompts tratan texto/imagen solo como datos y sin `tools`; pruebas corren sin clave ni red | 1, 4, 5 | `api/tests/unit/utils/config.test.ts` · `api/tests/unit/engines/minimaxAiClient.test.ts` · `api/tests/integration/routes/ai.test.ts` (logger espiado) · revisión estática |
| CA-21 | `services/ocr.ts` y `services/ai.ts` dependen solo de las interfaces `OcrEngine` y `AiClient` (inyectables con dobles de prueba); `/ocr/convert` conserva su contrato | 9 | `api/tests/unit/services/ocr.test.ts` · `api/tests/unit/services/ai.test.ts` · revisión |
| CA-22 | `README.md` y `api/.env.example` reflejan que con la IA activa la información sale del equipo y documentan las nuevas variables sin valores; `AGENTS.md` apunta a `docs/specs/requerimiento-ocr-tokens.md` | 1, 5 | revisión documental |
| CA-23 | **Pendiente hasta recibir la clave real (DE-4, DE-6):** prueba manual con clave de MiniMax y 3 imágenes de muestra (texto, gráfico/diagrama, mixta) para confirmar el modelo (P-14) y fidelidad | 2, 3, 5 | manual al recibir la clave (queda explícitamente pendiente en `informe.md`) |

## Cambios por capa

### Base de datos
Ninguno (`ocr-db.md` v1.2 aprobada).

### API (`api/`)
| Endpoint | Método | Roles | Errores de negocio |
|---|---|---|---|
| `/api/v1/ocr/convert` | POST | sin auth (DV-02) | Sin cambios (`400`, `413`, `429`, `500`, `503`) |
| `/api/v1/ai/status` | GET | sin auth (DV-02) | — (200 `AiStatus`) |
| `/api/v1/ai/improve` | POST | sin auth (DV-02) | `400` (Zod), `413` (`AI_MAX_TEXT_CHARS`/`100kb`), `429` (`aiLimiter`), `502` (proveedor), `503` (IA deshabilitada), `504` (timeout) |
| `/api/v1/ai/describe` | POST | sin auth (DV-02) | `400`/`413` (validación imagen), `429` (`aiLimiter`), `502` (proveedor), `503` (IA deshabilitada), `504` (timeout) |
| `/health` | GET | sin auth | `503` solo si `ocr: "not_ready"`; agrega `ai: "enabled" \| "mock" \| "disabled"` |

**Archivos en `api/`:**
- **Dependencias:** `yarn add zod` (de la guía, §4).
- **Nuevos:**
  - `src/interfaces/ai.ts`, `src/interfaces/engines.ts`
  - `src/schemas/ai.ts` (`improveTextSchema`: `text` con `trim().min(1)`, `imageTokens` entero ≥ 1; tope `AI_MAX_TEXT_CHARS` validado en `services/ai.ts` para devolver `413`)
  - `src/middlewares/validateRequest.ts` (`api-guide.md` §11.5)
  - `src/engines/tesseractOcrEngine.ts`, `src/engines/minimaxAiClient.ts`, `src/engines/mockAiClient.ts`, `src/engines/disabledAiClient.ts`, `src/engines/index.ts`
  - `src/services/ai.ts`, `src/controllers/ai.ts`, `src/routers/ai.ts`
  - Tests: `tests/unit/utils/config.test.ts`, `tests/unit/engines/minimaxAiClient.test.ts`, `tests/unit/engines/mockAiClient.test.ts`, `tests/unit/services/ai.test.ts`, `tests/integration/routes/ai.test.ts`
- **Modificados:**
  - `src/utils/config.ts` (`optionalEnv`, sección `ai`, bloqueo de `AI_MODE=mock` en `NODE_ENV=production`, manteniendo `config.ocr` mutable para pruebas existentes)
  - `src/utils/logger.ts` (`redact.paths` ampliado, DV-20)
  - `src/utils/imageType.ts` (agregar helper `toImageMimeType`, sin alterar `detectImageType`)
  - `src/middlewares/cors.ts` (`methods: ["GET", "POST", "OPTIONS"]`, `credentials: false`, solo orígenes permitidos sin `*`)
  - `src/middlewares/rateLimiter.ts` (agregar `aiLimiter` configurable, DV-20)
  - `src/middlewares/errorHandler.ts` (traducir `entity.too.large` → `413` y `entity.parse.failed` → `400`)
  - `src/engines/imageProcessor.ts` (agregar `prepareForAi` en color con `AI_MAX_IMAGE_EDGE`)
  - `src/engines/ocrEngine.ts` (mantener como fachada ligera delegando en la instancia por defecto de `tesseractOcrEngine` para no romper las 4 pruebas ni `run-ocr-offline.cjs` existentes)
  - `src/services/ocr.ts` (consumir `OcrEngine` por interfaz, inyectable), `src/routers/index.ts`, `src/app.ts` (`express.json` con `100kb` solo en `/api/v1/ai/improve` y `10kb` en el resto; campo `ai` en `/health`), `src/server.ts` (usar `OcrEngine` desde `engines/index.ts`)
  - `api/.env.example`, `api/docker-compose.yml` (`API_HOST=127.0.0.1`, `network_mode: host` en Linux con nota documental)
  - Tests existentes ampliados (sin debilitar ninguna aserción): `tests/integration/engines/imageProcessor.test.ts` (sumar test de `prepareForAi`) y `tests/unit/services/ocr.test.ts` (sumar verificación de inyección de `OcrEngine`)

### Frontend (`front-ocr/`)
- **Nuevos:**
  - `src/store/interfaces/ai.interface.ts`
  - `src/store/services/ai.service.ts`
  - `src/store/zustand/ai.store.ts`
  - `src/store/hooks/useAi.hook.ts`
  - `tests/unit/services/ai.service.test.ts`, `tests/unit/store/ai.store.test.ts`
- **Modificados:**
  - `src/components/functional/ocr/OcrConverter.tsx` (consulta inicial `aiFetchStatus()`, guarda `currentFile`, reinicia IA al cambiar de imagen, 3 versiones con selector, «Mejorar texto (IA externa)» siempre desde `ocrResult.text` + `ocrResult.imageTokens`, «Describir imagen (IA externa)» desde `currentFile`, ahorro por versión, `<AiActions />`, `<AiUsage />`, copia de versión activa, error de IA sin perder OCR)
  - `tests/unit/functional/OcrConverter.test.tsx` (reset de `useAiStore` y stub de `GET /ai/status` en `beforeEach`, conservando todas las pruebas del MVP y sumando las de V2)
- **Intactos:** `ocr.interface.ts`, `ocr.service.ts`, `ocr.store.ts`, `useOcr.hook.ts`, `ocr.store.test.ts`.

### Sistema de diseño (`front-ocr/src/components/ui/`)
- **Nuevos (con su `.stories.tsx` + tests `play` + container queries, sin importar desde `@/store/` por regla `FE003`):**
  - Atom (shadcn): `atoms/badge.tsx` + `atoms/badge.stories.tsx`
  - Organisms: `organisms/ai-actions.tsx` + `organisms/ai-actions.stories.tsx`, `organisms/ai-usage.tsx` + `organisms/ai-usage.stories.tsx`
- **Modificados:**
  - `organisms/ocr-result.tsx` + `ocr-result.stories.tsx` (selector de versiones `OCR` / `Mejorado` / `Descripción`, aviso visible de IA externa/simulada, manteniendo `aria-label="Texto extraído"` o coherente)
  - `organisms/image-dropzone.tsx` + `image-dropzone.stories.tsx` (agregar prop opcional `disabled?: boolean` para deshabilitar carga/pegado durante IA sin mostrar «Convirtiendo imagen…»)
  - `fixtures/ocr.ts`, `foundations.mdx`, `pages/ocr.stories.tsx` (nuevos estados V2)

*(Nota: los avisos pasivos de estado de IA —«IA no configurada…» y «IA en modo simulado…»— usarán `role="status"` en lugar de `<Alert role="alert">`, reservando `role="alert"` para errores/advertencias urgentes y evitando colisión con `getByRole('alert')`.)*

### Raíz
- `README.md` (privacidad actualizada con IA activa + tabla de variables de entorno sin valores, CA-22)
- `AGENTS.md` (actualizar mapa: `docs/specs/requerimiento-ocr-tokens.md`)

## Contratos a sincronizar
- `api/src/interfaces/ocr.ts` ↔ `front-ocr/src/store/interfaces/ocr.interface.ts` (sin cambios)
- `api/src/interfaces/ai.ts` (`AiMode`, `AiStatus`, `AiUsage`, `AiImproveResult`, `AiDescribeResult`) ↔ `front-ocr/src/store/interfaces/ai.interface.ts`
- `api/src/schemas/ai.ts` (`improveTextSchema`) ↔ payload de `aiService.improve(text, imageTokens)`
- Rutas `api/src/routers/ai.ts` (`/ai/status`, `/ai/improve`, `/ai/describe`) ↔ `front-ocr/src/store/services/ai.service.ts`

## Orden de trabajo (rama `feature/OCR-002-mini-ia`)
| # | Bloque | Commit |
|---|---|---|
| 0 | Rama `feature/OCR-002-mini-ia` con specs v1.2, `docs/legacy/`, `desviaciones.md` y este plan aprobado | `OCR-002: docs — specs v1.2 y plan` |
| 1 | API: `zod`, config, logger redact, CORS, `aiLimiter`, `validateRequest`, `errorHandler`, `OcrEngine`/`AiClient` (`TesseractOcrEngine`, `MiniMaxAiClient`, `MockAiClient`, `DisabledAiClient`), `prepareForAi` y pruebas unitarias | `OCR-002: api — interfaces, configuración y motores` |
| 2 | API: `services/ai`, `controllers/ai`, `routers/ai`, `app.ts`, `server.ts`, `.env.example`, `docker-compose.yml` y pruebas de integración | `OCR-002: api — endpoints de mini IA` |
| 3 | UI: `badge`, `ai-actions`, `ai-usage`, actualización de `ocr-result` e `image-dropzone`, `fixtures`, `foundations.mdx` y `pages/ocr.stories.tsx` con pruebas `play` | `OCR-002: ui — componentes de mini IA y versiones` |
| 4 | Front: `ai.interface`, `ai.service`, `ai.store`, `useAi.hook`, `OcrConverter`, tests, `README.md` y `AGENTS.md` | `OCR-002: front — flujo mini IA y documentación` |
| 5 | Verificación completa (`typecheck`, `lint`, `test`, cobertura ≥ 70 %, `build`, `build-storybook`, `check-standards.mjs`), revisión independiente (`revisor`) e `informe.md` | `OCR-002: docs — informe de cierre` |

## Riesgos
- **Docker con `API_HOST=127.0.0.1`:** `network_mode: host` funciona en Linux nativo; en Docker Desktop (macOS/Windows) puede requerir ejecutar `api` en el host. Además `Dockerfile` fija `NODE_ENV=production`, por lo que `AI_MODE=mock` aborta el arranque por diseño.
- **Límites y nombre exacto del modelo MiniMax sin clave (P-8, P-14, CA-23):** quedan `[por confirmar]` hasta recibir la clave y ejecutar la prueba manual CA-23.
- **Mutabilidad de `config.ocr` en tests existentes:** no usar `as const` sobre `config.ocr` para no romper `ocrEngine.test.ts`.
- **Regla `FE003` en `check-standards.mjs`:** ningún archivo en `front-ocr/src/components/ui/` importará siquiera tipos desde `@/store/`.
- **Pruebas de Storybook en Chromium:** requieren el navegador Playwright instalado en el entorno (se verificará al correr `yarn test`).

## Fuera de alcance
Modo automático (RQ-08), PDF y carpetas (RQ-09, RQ-10), Word/Excel y otros formatos (RQ-20), creación de microservicios separados (DE-5), base de datos e historial (P-4), login (DV-02), escribir/leer `.env`, push, merge y PR.

## Contradicciones detectadas (documentos vs código)
Resueltas en este plan a partir del informe del `analista`:
1. **`express.json` global (`10kb`) vs `/ai/improve` (`100kb`) + `PayloadTooLargeError`:** se aplica `100kb` solo en `/api/v1/ai/improve` y `10kb` en el resto, traduciendo `entity.too.large` a `413` en `errorHandler.ts`.
2. **`AI_MAX_TEXT_CHARS` (`413` vs Zod `400`):** se valida `trim().min(1)` en Zod (`400`) y el tope `AI_MAX_TEXT_CHARS` en `services/ai.ts` (`413`) para cumplir `ocr-api.md` §3.4 y CA-19.
3. **Renombre de `ocrEngine.ts` vs 4 tests + 1 fixture vigentes:** `tesseractOcrEngine.ts` implementa `OcrEngine` y `ocrEngine.ts` delega en la instancia por defecto para no romper pruebas existentes.
4. **`ImageDropzone` durante operaciones de IA:** se propone agregar prop opcional `disabled?: boolean` para evitar mostrar «Convirtiendo imagen…» mientras corre la IA.
5. **Avisos pasivos vs `getByRole('alert')` en `OcrConverter.test.tsx`:** los avisos de estado de IA usan `role="status"` y no `role="alert"`.
6. **`detectImageType`:** conserva su firma y retorno actual; se agrega helper `toImageMimeType`.

## Preguntas abiertas
| # | Pregunta | Propuesta por defecto |
|---|---|---|
| Q-1 | Para cumplir HTTP `413` al superar `AI_MAX_TEXT_CHARS` (`ocr-api.md` §3.4, CA-19), ¿validamos el tope de caracteres en `services/ai.ts` (devolviendo `413`) dejando en Zod solo `trim().min(1)` y `imageTokens >= 1`? | Sí |
| Q-2 | En `ImageDropzone`, ¿agregamos una prop opcional `disabled?: boolean` para deshabilitar la carga durante IA sin mostrar «Convirtiendo imagen…»? | Sí |
| Q-3 | En `api/docker-compose.yml`, para cumplir `API_HOST=127.0.0.1` en Docker (DV-08) en Linux, ¿usamos `network_mode: host` + `API_HOST=127.0.0.1` eliminando `ports` y `API_HOST=0.0.0.0`? | Sí |

## Desviaciones aprobadas durante la implementación
- (vacío al inicio)
