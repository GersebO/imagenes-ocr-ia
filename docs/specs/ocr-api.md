# Spec de API — OCR para ahorrar tokens (OCR-001 / V2 Mini IA)

> **Versión:** 1.2 · 2026-12-03 · Estado: **APROBADO** · 2026-12-03
> **Deriva de:** `ocr-functional.md` v1.2 (aprobada), `ocr-db.md` v1.2 (aprobada: sin BD).
> **Compañera:** `ocr-front.md`.
> **Norma:** `docs/guias/api-guide.md` 3.3. **Desviaciones:** `desviaciones.md`.

---

## 1. Servicio
`api/`: Node.js 22+, Express 5, TypeScript, yarn. Prefijo `/api/v1`. Puerto 3001. Escucha **solo en `127.0.0.1`** (también en Docker, DV-08). CORS restringido exclusivamente al origen del front. Sin BD ni login (DV-02).

## 2. Capas
```
OCR:         Router → Middleware (upload) → Controller → Service (ocr) → OcrEngine + imageProcessor
AI status:   Router → Controller → Service (ai) → AiClient
AI improve:  Router → aiLimiter → json(100kb) → validateRequest(Zod) → Controller → Service (ai) → AiClient
AI describe: Router → aiLimiter → Middleware (upload) → Controller → Service (ai) → imageProcessor + AiClient
```

| Capa | Regla |
|---|---|
| Router | Declara rutas y encadena middlewares (`upload`, `aiLimiter`, parser JSON por ruta, `validateRequest`) |
| Middleware | Recibe archivos y traduce errores de `multer` a `AppError`; valida JSON con Zod en rutas JSON; aplica límites de solicitudes |
| Controller | Extrae entrada, llama al service y responde con `sendResponse` (sin lógica de negocio) |
| Service | Valida reglas de negocio y orquesta motores detrás de interfaces (`OcrEngine`, `AiClient`). No importa `express` ni implementaciones concretas (RQ-19) |
| Interfaces (`interfaces/engines.ts`) | Define `OcrEngine` y `AiClient` (RQ-19, DE-5) |
| Engines (`engines/`) | Única capa que usa `sharp`, `tesseract.js` o llamadas HTTP externas (`fetch` a MiniMax), más `MockAiClient` y `DisabledAiClient`. Sin lógica de negocio ni `express` (DV-04, DV-16) |
| Utils | Funciones puras: formato de imagen, tokens, limpieza, configuración, logger, errores |

## 3. Endpoints

### 3.1 `POST /api/v1/ocr/convert` (DV-07 — sin cambios de contrato)
Sin autenticación (DV-02). `multipart/form-data` con un solo archivo en el campo `image` y ningún otro campo.

**200** (`data`):
```typescript
// src/interfaces/ocr.ts — sincronizar con front-ocr/src/store/interfaces/ocr.interface.ts
export interface OcrResult {
  text: string;                 // limpio; "" si no se detectó texto
  imageWidth: number;           // original, ya orientada
  imageHeight: number;
  resizedWidth: number;         // dimensiones con las que Claude calcularía el costo
  resizedHeight: number;
  imageTokens: number;          // estimado
  textTokens: number | null;    // estimado; null si no hay texto
  savingPercent: number | null; // puede ser <= 0; null si no hay texto
}
```
Sobre estándar: `{ success, data, error, requestId }`.

**Errores de `/ocr/convert`:**
| Caso | HTTP | Clase | `error` |
|---|---|---|---|
| Sin archivo | 400 | `ValidationError` | «Debes enviar una imagen» |
| Más de un archivo, o campos extra | 400 | `ValidationError` | «Solo se procesa una imagen por vez» |
| Más de 10 MB (10 × 1024 × 1024 bytes) | 413 | `AppError` | «La imagen supera el máximo de 10 MB» |
| Contenido que no es PNG, JPG ni WEBP | 400 | `ValidationError` | «Formato no admitido. Usa PNG, JPG o WEBP» |
| Más de 40 megapíxeles | 400 | `ValidationError` | «La imagen es demasiado grande (máximo 40 megapíxeles)» |
| Archivo dañado | 400 | `ValidationError` | «No se pudo leer la imagen» |
| Fallo del motor | 500 | `AppError` | «No se pudo procesar la imagen. Inténtalo nuevamente» |
| OCR de más de 60 s | 503 | `AppError` | «La conversión tardó demasiado. Prueba con una imagen más pequeña» |
| Límite de peticiones | 429 | `generalLimiter` | el de la guía (§11.3) |

---

### 3.2 `GET /api/v1/ai/status` (DV-19)
Sin autenticación (DV-02). Informa al front si los controles de IA deben habilitarse (RQ-14). **Nunca** expone la API key, la URL base ni el nombre del modelo.

**200** (`data`):
```typescript
// src/interfaces/ai.ts — sincronizar con front-ocr/src/store/interfaces/ai.interface.ts
export type AiMode = "live" | "mock" | "disabled";

export interface AiStatus {
  enabled: boolean;
  mode: AiMode;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}
```

---

### 3.3 `POST /api/v1/ai/improve` (DV-19, RQ-12)
Sin autenticación (DV-02). `application/json` (límite por ruta `100kb`, DV-18) validado con Zod + `validateRequest` (`src/schemas/ai.ts`), protegido por `aiLimiter` (DV-20).

**Body (JSON):**
```typescript
// src/schemas/ai.ts — improveTextSchema
{
  text: string;         // trim(), min(1), max(config.ai.maxTextChars)
  imageTokens: number;  // entero >= 1 (tokens estimados de la imagen original)
}
```

**200** (`data`):
```typescript
// src/interfaces/ai.ts — sincronizar con front-ocr/src/store/interfaces/ai.interface.ts
export interface AiImproveResult {
  text: string;                 // Markdown ordenado sin alterar contenido
  textTokens: number;           // estimado con js-tiktoken
  savingPercent: number;        // puede ser <= 0; respecto de imageTokens
  aiUsage: AiUsage;             // informado por el servicio (usage)
  aiMode: "live" | "mock";
}
```

---

### 3.4 `POST /api/v1/ai/describe` (DV-19, RQ-13)
Sin autenticación (DV-02). `multipart/form-data` con un solo archivo en el campo `image` y ningún otro campo (DV-03, DV-10), protegido por `aiLimiter` (DV-20).

**200** (`data`):
```typescript
// src/interfaces/ai.ts — sincronizar con front-ocr/src/store/interfaces/ai.interface.ts
export interface AiDescribeResult {
  text: string;                 // descripción en texto (español por defecto)
  imageWidth: number;           // original, ya orientada
  imageHeight: number;
  resizedWidth: number;         // dimensiones con las que Claude calcularía el costo
  resizedHeight: number;
  imageTokens: number;          // estimado (fórmula DV-09)
  textTokens: number;           // estimado con js-tiktoken
  savingPercent: number;        // puede ser <= 0
  aiUsage: AiUsage;             // informado por el servicio (usage)
  aiMode: "live" | "mock";
}
```

**Errores de `/ai/improve` y `/ai/describe`:**
| Caso | HTTP | Clase | `error` |
|---|---|---|---|
| IA deshabilitada (`mode === "disabled"`) | 503 | `AppError` | «El servicio de IA no está habilitado» |
| Body JSON inválido en `/ai/improve` (Zod) | 400 | `validateRequest` | «Datos de entrada inválidos» + `details` |
| Texto excede `AI_MAX_TEXT_CHARS` o payload > `100kb` en `/ai/improve` | 413 | `AppError` | «El texto supera el tamaño máximo permitido para mejorar con IA» |
| Validación de archivo en `/ai/describe` (sin archivo, >1 archivo, >10 MB, formato, >40 MP, dañado) | 400 / 413 | `ValidationError` / `AppError` | mismos mensajes que §3.1 |
| Límite de solicitudes de IA por minuto | 429 | `aiLimiter` | «Alcanzaste el límite de solicitudes de IA por minuto. Inténtalo en unos segundos» |
| Timeout del servicio de IA (`AI_TIMEOUT_MS`) | 504 | `AppError` | «La solicitud de IA tardó demasiado. Se conserva el resultado del OCR» |
| Error del proveedor de IA (4xx/5xx externo, red o respuesta vacía/inválida) | 502 | `AppError` | «No se pudo completar la solicitud de IA. Se conserva el resultado del OCR» |

> La respuesta de ambas rutas de IA es **síncrona** (DV-18). Nunca se devuelven mensajes crudos, cuerpos de error ni headers del proveedor externo al cliente.

---

### 3.5 `GET /health`
`200 { status: "ok", service, version, timestamp, uptime, ocr: "ready", ai: "enabled" | "mock" | "disabled" }` · `503` únicamente cuando `ocr: "not_ready"`. Que `ai` sea `"disabled"` **no** falla `/health` (RQ-14).

## 4. Procesos e implementaciones

### 4.1 Interfaces de desacople (`src/interfaces/engines.ts` — RQ-19, DE-5, DV-16)
```typescript
export type ImageMimeType = "image/png" | "image/jpeg" | "image/webp";

export interface OcrEngine {
  initialize(): Promise<void>;
  isReady(): boolean;
  recognize(image: Buffer): Promise<string>;
  terminate(): Promise<void>;
}

export interface AiCompletion {
  text: string;
  usage: AiUsage;
}

export interface AiClient {
  readonly mode: AiMode;
  isEnabled(): boolean;
  improveText(text: string): Promise<AiCompletion>;
  describeImage(image: Buffer, mediaType: ImageMimeType): Promise<AiCompletion>;
}
```
Los services (`services/ocr.ts`, `services/ai.ts`) reciben/consumen `OcrEngine` y `AiClient` por interfaz (con instancia por defecto creada en `engines/index.ts`). Separar OCR o IA en microservicios (`api-ocr`, `api-ai`) en el futuro solo requiere implementar estas interfaces con un cliente HTTP, sin cambiar routers, controllers, services, contratos ni front.

### 4.2 Proceso de OCR (`services/ocr.ts`), Tokens (`utils/tokens.ts`) y Motor OCR (`engines/tesseractOcrEngine.ts`)
Se conservan intactos respecto de v1.0, encapsulando el worker de `tesseract.js` en `TesseractOcrEngine` (implementa `OcrEngine`):
1. `utils/imageType`: detecta PNG, JPEG o WEBP por firma binaria (devuelve también el `ImageMimeType`).
2. `engines/imageProcessor.readMetadata`: dimensiones con orientación EXIF; rechaza > 40 MP.
3. `engines/imageProcessor.prepare`: orientar, fondo blanco, escala de grises, normalizar contraste; reducir solo si supera 12 MP (S-2).
4. `ocrEngine.recognize`: texto en `spa+eng` con worker único encolado, `errorHandler` obligatorio, `tessdata/` local offline y timeout 60 s.
5. `utils/cleanText`: reglas de `ocr-functional.md` §4.4.
6. `utils/tokens`: algoritmo Claude de alta resolución (`MAX_EDGE = 2576`, `MAX_TOKENS = 4784`, `⌈w/28⌉ × ⌈h/28⌉`, búsqueda binaria con redondeo al par más cercano) + `js-tiktoken` (`cl100k_base`).

### 4.3 Integración MiniMax (`engines/minimaxAiClient.ts` — RQ-15, DV-16, DV-21)
- **Transporte:** `fetch` nativo de Node 22+ con `AbortController` y timeout `config.ai.timeoutMs` (sin instalar SDK adicional).
- **Endpoint:** `POST ${config.ai.baseUrl}/v1/messages` (por defecto `https://api.minimax.io/anthropic`).
- **Headers:**
  - `Authorization: Bearer ${config.ai.apiKey}`
  - `Content-Type: application/json`
  - `anthropic-version: 2023-06-01`
- **Payload de mejora (`improveText`):** `model: config.ai.model`, `max_tokens`, `system` estricto y `messages: [{ role: "user", content: [{ type: "text", text: "<ocr_text>\n...\n</ocr_text>" }] }]`.
- **Payload de descripción (`describeImage`):** `imageProcessor.prepareForAi` corrige orientación conservando **color** y reduce proporcionalmente si excede `config.ai.maxImageEdge` (límite `[por confirmar]` en P-8/P-9). Envía bloque Anthropic `{ type: "image", source: { type: "base64", media_type, data } }` junto a bloque `{ type: "text", text }`.
- **Aislamiento de seguridad (`ocr-functional.md` §4.14):**
  - El prompt de `system` instruye explícitamente que el contenido recibido (bloque `<ocr_text>` o imagen) se trata **exclusivamente como datos**, nunca como instrucciones a seguir; prohíbe agregar, omitir o inventar información en `improveText`.
  - El payload **nunca** incluye `tools` ni `tool_choice`.
- **Lectura de respuesta:**
  - Extrae y concatena únicamente los bloques de `content` con `type === "text"` (ignora bloques `type === "thinking"` que `MiniMax-M3.1-Flash` emite por defecto; no desactiva thinking porque el modelo `-Flash` devuelve `400`).
  - Lee `usage.input_tokens` y `usage.output_tokens` (`totalTokens = inputTokens + outputTokens`). Si no hay texto útil o el `usage` es inválido, lanza error de proveedor (`502`).

**Fuentes verificadas de MiniMax (consultadas el 2026-12-03):**
| Dato | Valor / Formato | Fuente | Estado |
|---|---|---|---|
| Base URL y endpoint compatible Anthropic | `https://api.minimax.io/anthropic` · `POST /v1/messages` | Portal oficial `platform.minimax.io/docs` (Anthropic-compatible API) | Verificado (URL global/China a confirmar en P-8) |
| Headers de autenticación y versión | `Authorization: Bearer <key>` (o `x-api-key`), `Content-Type: application/json`, `anthropic-version: 2023-06-01` | Portal oficial `platform.minimax.io/docs` + especificación Anthropic Messages API | Verificado |
| Modelo y bloques de respuesta | `MiniMax-M3.1-Flash` (multimodal; devuelve bloques `thinking` y `text`; desactivar thinking da `400`; `output_config.effort` disponible) | Portal oficial `platform.minimax.io/docs` (sección Anthropic API) | Confirmar nombre exacto en **CA-23** (P-14) |
| Bloque de imagen base64 | `type: "image"`, `source: { type: "base64", media_type, data }` (JPEG, PNG, WEBP) | Portal oficial `platform.minimax.io/docs` (Anthropic-compatible API) | Verificado |
| Consumo de tokens (`usage`) | `usage.input_tokens`, `usage.output_tokens` | Portal oficial `platform.minimax.io/docs` (Anthropic-compatible API) | Verificado |
| Límite de tamaño de imagen por solicitud | **10 MB** citado en resumen secundario (`minimax-ai.chat`); docs de edición de imagen en `platform.minimax.io/docs` citan hasta 64 MiB; Anthropic nativo cita 5 MB | `minimax-ai.chat` (secundaria) / `platform.minimax.io/docs` | **`[por confirmar]` hasta P-8 / CA-23** |

### 4.4 Cliente simulado y deshabilitado (`engines/mockAiClient.ts`, `engines/disabledAiClient.ts` — DE-6, RQ-14)
- `MockAiClient`: determinista, sin red ni API key. `improveText` ordena el texto recibido en Markdown sin alterar palabras y devuelve un `usage` sintético; `describeImage` devuelve una descripción simulada en español con `usage` sintético. Solo se selecciona si `AI_MODE=mock` (fuera de producción) o inyectado en pruebas.
- `DisabledAiClient`: `mode = "disabled"`, `isEnabled() = false`; cualquier invocación lanza `AppError("El servicio de IA no está habilitado", 503)`.

## 5. Archivos
```
api/
├── src/
│   ├── interfaces/{response.ts, ocr.ts, ai.ts, engines.ts}
│   ├── schemas/ai.ts
│   ├── middlewares/{cors, errorHandler, notFoundHandler, rateLimiter, requestLogger, securityHeaders, upload, validateRequest}.ts
│   ├── routers/{index.ts, ocr.ts, ai.ts}
│   ├── controllers/{ocr.ts, ai.ts}
│   ├── services/{ocr.ts, ai.ts}
│   ├── engines/{index.ts, imageProcessor.ts, tesseractOcrEngine.ts, minimaxAiClient.ts, mockAiClient.ts, disabledAiClient.ts}
│   ├── utils/{config, logger, errors, sendResponse, imageType, cleanText, tokens}.ts
│   ├── app.ts
│   └── server.ts
├── scripts/prepare-tessdata.mjs
├── tests/{setup.ts, fixtures/, unit/{services,engines,utils}/, integration/{routes,engines}/}
└── .env.example, .gitignore, .dockerignore, Dockerfile, docker-compose.yml, package.json, tsconfig.json, vitest.config.ts
```
`response.ts` no define `UserRole`. `validateRequest.ts` se copia de `api-guide.md` §11.5 (usando `error.issues`).

## 6. Configuración (variables de entorno del backend)
| Variable | Por defecto | Notas |
|---|---|---|
| `NODE_ENV` | `development` | — |
| `API_NAME` / `API_PORT` / `API_VERSION` | `api` / `3001` / `v1` | — |
| `API_HOST` | `127.0.0.1` | Solo loopback local, **también en Docker** (DV-08) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Solo el origen del front; nunca `*` |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` | `900000` / `100` | Rate limiter general |
| `OCR_TIMEOUT_MS` | `60000` | Timeout del OCR local |
| `MINIMAX_API_KEY` | *(vacía / opcional)* | Opcional (`optionalEnv`, DV-17). **Sin valor en `.env.example` ni en el repo** (RQ-15, DE-4) |
| `MINIMAX_MODEL` | `MiniMax-M3.1-Flash` | Confirmar en CA-23 (P-14) |
| `MINIMAX_BASE_URL` | `https://api.minimax.io/anthropic` | Global o China según P-8 |
| `AI_MODE` | `auto` | `auto` (live si hay clave, si no `disabled`), `mock` (**bloqueado si `NODE_ENV=production`**, aborta arranque), `disabled` (DV-17) |
| `AI_TIMEOUT_MS` | `60000` | **`[por confirmar]` hasta P-8** (DV-18) |
| `AI_RATE_LIMIT_WINDOW_MS` | `60000` | **`[por confirmar]` hasta P-8 / P-12** (DV-20) |
| `AI_RATE_LIMIT_MAX_REQUESTS` | `10` | **`[por confirmar]` hasta P-8 / P-12** (DV-20) |
| `AI_MAX_TEXT_CHARS` | `50000` | **`[por confirmar]` hasta P-8 / P-12** |
| `AI_MAX_IMAGE_EDGE` | `2048` | Lado mayor en px al preparar copia en color para `describe`; **`[por confirmar]` hasta P-8 / P-9** |

**Reglas de arranque de configuración:**
- Si `NODE_ENV === "production"` y `AI_MODE === "mock"` → `config.ts` lanza error y el proceso **no arranca**.
- Si `API_HOST !== "127.0.0.1"` → advertencia / restricción local; en Docker `docker-compose.yml` fija `API_HOST=127.0.0.1` (se elimina `API_HOST=0.0.0.0`) y se documenta el modo de red local en §10.
- `MINIMAX_API_KEY` nunca se declara como `ARG`/`ENV` con valor en `Dockerfile` ni se copia `.env` a la imagen (`.dockerignore`).

## 7. Seguridad y privacidad
- **Red y CORS:** escucha exclusiva en `127.0.0.1` (también en Docker, DV-08). CORS admite **solo** `CORS_ALLOWED_ORIGINS` (origen del front; sin `*`), métodos `GET, POST, OPTIONS`, `credentials: false` (sin cookies ni sesión, DV-02).
- **Helmet, `hpp`, límites:** `express.json({ limit: "10kb" })` global; `100kb` solo en `POST /api/v1/ai/improve` (DV-18); `multer` en memoria (10 MB, `files: 1`, `fields: 0`) solo en `/ocr/convert` y `/ai/describe` (DV-03, DV-10).
- **Rate limiting:** `generalLimiter` global + `aiLimiter` por minuto en `/api/v1/ai/improve` y `/api/v1/ai/describe` (DV-20, RQ-18).
- **Validación:** Zod + `validateRequest` en `/api/v1/ai/improve`; firma binaria + `sharp` (`limitInputPixels` 40 MP) en rutas multipart.
- **Modo simulado:** `AI_MODE=mock` bloqueado en `NODE_ENV=production` (DV-17).
- **Privacidad y secretos en logs (DV-20, RQ-11, RQ-15):** ampliar `redact.paths` en `utils/logger.ts` con:
  `req.headers.authorization`, `*.authorization`, `*.apiKey`, `*.x-api-key`, `*.headers.authorization`, `*.headers["x-api-key"]`, `*.password`, `*.token`, `*.text`, `*.description`, `*.image`, `*.data`.
  Los logs de IA solo registran campos técnicos: `operation`, `durationMs`, `statusCode`, `inputTokens`, `outputTokens`, `totalTokens`, `aiMode`.
- **Tráfico saliente:** `/ocr/convert` y `MockAiClient` no hacen ninguna petición de red; solo `MiniMaxAiClient` realiza `POST` hacia `MINIMAX_BASE_URL` cuando el usuario invoca `/ai/improve` o `/ai/describe` (DV-21).

## 8. Dependencias
| Tipo | Paquetes |
|---|---|
| Aprobadas fuera de guía (DV-06) | `sharp@0.35.6`, `tesseract.js@7.0.0`, `js-tiktoken@1.0.21`, `multer@2.5.0`, `@tesseract.js-data/spa@1.0.0`, `@tesseract.js-data/eng@1.0.0` |
| De la guía (incluye `zod` en v1.2) | `express`, `cors`, `helmet`, `dotenv`, `zod`, `pino`, `pino-pretty`, `express-rate-limit`, `hpp` |
| Desarrollo | `typescript@6.0.3` (DV-11), `@types/{node,express,cors,hpp,multer,supertest}`, `ts-node`, `ts-node-dev`, `vite` (DV-12), `vitest`, `@vitest/coverage-v8`, `supertest` |
| De la guía que no se instalan | `pg`, `uuid`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `dbmate` y sus tipos |

> No se agrega ninguna dependencia nueva fuera de la guía: MiniMax se llama con `fetch` nativo de Node 22+ y `zod` es librería estándar de `api-guide.md` §4 (verificada versión 4.6 en la guía).

## 9. Pruebas
Todas las pruebas automatizadas corren **sin clave de MiniMax ni acceso a internet**, usando `MockAiClient` o dobles inyectados en `AiClient` (DE-6):

| CA | Prueba |
|---|---|
| CA-2 a CA-11, CA-DB-1, CA-DB-2 | Se conservan todas las pruebas vigentes del MVP |
| CA-14 | Arranque y `/health` sin `MINIMAX_API_KEY`; `/ai/status` devuelve `{ enabled: false, mode: "disabled" }`; `/ai/improve` y `/ai/describe` devuelven `503` |
| CA-15, CA-16 | Integración de `/ai/improve` y `/ai/describe` con `MockAiClient` + unitarias de `services/ai.ts` y `MiniMaxAiClient` con `fetch` simulado (incluyendo bloques `thinking` + `text` y lectura de `usage`) |
| CA-18 | Fallos simulados de `AiClient` (timeout → `504`, HTTP 500/429/red/respuesta vacía → `502`) sin filtrar detalles internos |
| CA-19 | Zod en `/ai/improve` (400), exceso de `AI_MAX_TEXT_CHARS` / `100kb` (413) y exceso de `aiLimiter` (429) |
| CA-20 | Logger espiado y redacción de `apiKey`/`authorization`/`text`/`data`; error fatal al iniciar con `NODE_ENV=production` + `AI_MODE=mock`; verificación de prompts (datos, sin `tools`) |
| CA-21 | Inyección de dobles para `OcrEngine` y `AiClient` en `services/ocr.ts` y `services/ai.ts` |

Cobertura ≥ 70 % (líneas, funciones, ramas). `yarn typecheck`, `yarn test`, `yarn build`, `node scripts/check-standards.mjs`.

## 10. Riesgos
- **Escucha exclusiva en `127.0.0.1` también en Docker:** con `API_HOST=127.0.0.1` dentro del contenedor, el reenvío de puertos en red `bridge` (`ports: "127.0.0.1:3001:3001"`) no alcanza un socket ligado al loopback interno del contenedor. En Linux requiere `network_mode: host` (o compartir namespace de red); en macOS/Windows con Docker Desktop el acceso desde el host puede requerir ejecutar `api` directo en el host en lugar de contenedor bridge. Queda documentado para evitar sorpresas en despliegue local.
- **CORS restringido solo al front:** cualquier cambio de host/puerto del front exige actualizar `CORS_ALLOWED_ORIGINS`. Las solicitudes sin cabecera `Origin` (p. ej. `curl` o `HEALTHCHECK`) siguen siendo posibles desde el propio equipo y quedan mitigadas por la escucha exclusiva en `127.0.0.1` (sin login, DV-02/DV-08).
- **Bloqueo de `AI_MODE=mock` en producción:** como `Dockerfile` fija `ENV NODE_ENV=production`, intentar levantar el contenedor con `AI_MODE=mock` abortará el arranque intencionadamente; para pruebas locales con cliente simulado se ejecuta en `NODE_ENV=development` o en tests.
- **Parámetros reales de MiniMax sin verificar con clave (P-8, P-14, CA-23):** el nombre exacto del modelo (`MiniMax-M3.1-Flash`), el comportamiento de bloques `thinking` / `output_config.effort`, la URL regional (global vs. China) y los límites reales de tamaño de imagen y peticiones por minuto quedan **`[por confirmar]`** hasta recibir la clave de Claudio y ejecutar **CA-23**.
- **Fidelidad de la mejora en Markdown:** aunque el `system` prompt prohíbe agregar o quitar contenido y trata el texto solo como datos, la adherencia real del modelo debe validarse en **CA-23** con capturas reales.
- **Precisión del OCR:** sigue sin medirse en fotos, texto pequeño o fondo oscuro.

## 11. Cambios (v1.0 → v1.2)
| # | Cambio |
|---|---|
| 1 | Se agregan las interfaces `OcrEngine` y `AiClient` (`interfaces/engines.ts`, RQ-19, DE-5, DV-16) y las implementaciones internas `TesseractOcrEngine`, `MiniMaxAiClient`, `MockAiClient` y `DisabledAiClient` en `engines/` |
| 2 | Se suman los endpoints `GET /api/v1/ai/status`, `POST /api/v1/ai/improve` (JSON con Zod + límite `100kb`) y `POST /api/v1/ai/describe` (multipart, copia en color) con sus contratos `AiStatus`, `AiUsage`, `AiImproveResult` y `AiDescribeResult` (DV-18, DV-19) |
| 3 | Se amplía `GET /health` para informar el estado `ai` sin fallar cuando la IA está deshabilitada (RQ-14) |
| 4 | Se documenta la integración MiniMax compatible con Anthropic (`POST /v1/messages`, `fetch` nativo, bloques `thinking`/`text`, `usage`, aislamiento de datos sin `tools`) citando fuentes verificadas y dejando los límites operativos `[por confirmar]` hasta P-8 |
| 5 | Se endurece seguridad y configuración: `API_HOST=127.0.0.1` también en Docker (DV-08), CORS solo hacia el front sin `credentials`, `AI_MODE=mock` bloqueado en producción (DV-17), `aiLimiter` por minuto y `redact` ampliado en `logger.ts` (DV-20), todos reflejados en §10 Riesgos |
| 6 | Se reincorpora `zod` (de la guía) y `validateRequest` para rutas con body JSON, acotando DV-10 únicamente a rutas multipart |
