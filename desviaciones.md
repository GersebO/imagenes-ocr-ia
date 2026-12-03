# Desviaciones — OCR para ahorrar tokens

Todo lo que no calza con las guías (api-guide 3.3, db-guide 2026-11, frontend-guide 2.4, storybook-guide 1.0) se anota aquí. Lo **pendiente** se pregunta antes de seguir; no se improvisa.

| ID | Desviación | Guía | Estado |
|---|---|---|---|
| DV-01 | El requerimiento (v1.0 y v1.2) cita guías v5.0 / v2.2 y reglas (API-6, API-19, API-20, API-31, DB-1, `callService`, `deleteById`, límite 100kb, `api-auth`) que no existen en las disponibles | todas | Aprobada (2026-12-02): mandan las guías de `docs/guias/` |
| DV-02 | Sin BD ni login: sin `pg`, JWT, auth, migraciones ni `testConnection`; `/health` sin BD; rutas sin `authenticate`; front sin `AuthGuard`, login ni interceptores de sesión. Uso solo local | api §9, §12, §22; front §11, §13 | Aprobada (2026-12-02) |
| DV-03 | `multer` dentro de `api`, en memoria, solo en la ruta de OCR; el service Axios envía multipart | api §4, §11.6 | Aprobada (2026-12-02) |
| DV-04 | Capa `engines/` en lugar de `model` + `query`; las interfaces del resultado quedan fuera de `interfaces/models/` | api §1, §6; db §1 | Aprobada (2026-12-02) |
| DV-05 | El front vive en `front-ocr/` (el paquete de estándares usa `app/`) | AGENTS.md | Aprobada (2026-12-02) |
| DV-06 | Dependencias fuera de la guía: `sharp@0.35.6`, `tesseract.js@7.0.0`, `js-tiktoken@1.0.21`, `multer@2.5.0`, `@tesseract.js-data/{spa,eng}@1.0.0` | api §4 | Aprobada (2026-12-02) |
| DV-07 | Ruta `POST /ocr/convert` (responde 200): verbo que no está en la tabla CRUD | api §15 | Aprobada (2026-12-02) |
| DV-08 | La API escucha solo en `127.0.0.1` (variable `API_HOST`), también en Docker, como compensación por no tener login | api §22 | Aprobada (2026-12-02; endurecida a Docker el 2026-12-03) |
| DV-09 | Tokens de imagen: se usa `⌈ancho/28⌉ × ⌈alto/28⌉` con la reducción del nivel de alta resolución (2576 px / 4784 tokens), en vez de `ancho × alto ÷ 750` | requerimiento RQ-06, §1 | Aprobada (2026-12-02). Algoritmo verificado en el paso 3 (`ocr-api.md` §4.1) |
| DV-10 | Las rutas multipart (`/ocr/convert` y `/ai/describe`) no usan `validateRequest` ni Zod: validan el archivo en el middleware de subida y en el service; no leen `body`, `params` ni `query` (`POST /ai/improve`, JSON, sí usa Zod + `validateRequest`) | api §11.5 | Aprobada (2026-12-02; acotada a multipart el 2026-12-03) |
| DV-11 | Fijar `typescript@6.0.3` en `api`: la versión `latest` (7.0.2) rompe `ts-node-dev`, la herramienta de desarrollo de la guía (comprobado) | api §3, §4, §26 | Aprobada (2026-12-02), al aprobar el plan de OCR-001 |
| DV-12 | Dependencias fuera de la lista de la spec: `vite` y `ts-node` (api, desarrollo) y `@fontsource-variable/geist` y `geist-mono` (front; la guía de Storybook pide fuentes autoalojadas) | `ocr-api.md` §8, storybook §2.2 | Aprobada (2026-12-02), después de implementada, al aprobar el plan de cierre de OCR-001 |
| DV-13 | Página 404 en español (organism `not-found` y `app/not-found.tsx`), no prevista en la spec | `ocr-front.md` §5 | Aprobada (2026-12-02), después de implementada, al aprobar el plan de cierre de OCR-001 |
| DV-14 | `js-tiktoken` se carga con `require`: sus tipos no admiten `import` con el TypeScript de la guía | api §4 | Aprobada (2026-12-02), después de implementada, al aprobar el plan de cierre de OCR-001 |
| DV-15 | Ajustes de configuración: `types: ["node"]` (api); en front, `.next/dev` excluido de `tsconfig.json`, `agentRules`, `agentUpgrade` y telemetría desactivados, y `src/lib` e interfaces fuera de la cobertura | api §4, front | Aprobada (2026-12-02), después de implementada, al aprobar el plan de cierre de OCR-001 |
| DV-16 | Integración con servicio externo de IA (MiniMax `POST /v1/messages` vía `fetch` nativo de Node 22+ con `Authorization: Bearer`) y abstracción detrás de interfaces `OcrEngine` y `AiClient` (RQ-19, DE-5) en `engines/` | api §1, §4, §6 | Aprobada (2026-12-03) |
| DV-17 | Variables de IA opcionales (`MINIMAX_API_KEY` con `optionalEnv`, sin detener el arranque si falta, RQ-14) y soporte de modo simulado `AI_MODE=mock` bloqueado en producción (`NODE_ENV=production`, DE-6) | api §7 (`requireEnv`) | Aprobada (2026-12-03) |
| DV-18 | Límite de JSON por ruta de `100kb` solo en `POST /api/v1/ai/improve` (manteniendo `10kb` global) y timeout síncrono largo configurable (`AI_TIMEOUT_MS`, `[por confirmar]` en P-8) para llamadas a IA | api §11.6 (`10kb`) | Aprobada (2026-12-03) |
| DV-19 | Rutas no CRUD de IA: `GET /api/v1/ai/status`, `POST /api/v1/ai/improve` (200) y `POST /api/v1/ai/describe` (200), sin autenticación (hereda DV-02) | api §15 | Aprobada (2026-12-03) |
| DV-20 | Rate limiter específico de IA por minuto (`aiLimiter`, RQ-18, límites `[por confirmar]` en P-8/P-12) y `redact` ampliado en `logger.ts` para secretos de terceros y contenido enviado/recibido (`*.apiKey`, `*.x-api-key`, `*.description`, `*.image`, `*.data`) | api §8, §11.3 | Aprobada (2026-12-03) |
| DV-21 | Excepción controlada a la ejecución 100 % offline del MVP: al invocar «Mejorar texto (IA externa)» o «Describir imagen (IA externa)», la API envía el texto o la imagen (en base64) al servicio externo de IA configurado (MiniMax), con aviso visible al usuario y sin persistir ni registrar datos (RQ-11 v1.2, DE-3). El OCR sigue siendo 100 % local | `ocr-functional` v1.0 §4.8 | Aprobada (2026-12-03) |

## Instalación del paquete de estándares
Copiados a la raíz: `AGENTS.md`, `CLAUDE.md`, `scripts/`, `docs/`, `.github/`.
`.claude/` (hooks, skills, agentes): el control de permisos de Claude Code bloqueó la copia automática; ya está presente en la raíz (verificado el 2026-12-02).
