# Spec de API — OCR para ahorrar tokens (OCR-001)

> **Versión:** 1.0 · 2026-12-02 · Estado: **APROBADO** · 2026-12-02
> **Deriva de:** `ocr-functional.md` (aprobada), `ocr-db.md` (aprobada: sin BD).
> **Compañera:** `ocr-front.md`.
> **Norma:** `docs/guias/api-guide.md` 3.3. **Desviaciones:** `desviaciones.md`.

---

## 1. Servicio
`api/`: Node.js 22+, Express 5, TypeScript, yarn. Prefijo `/api/v1`. Puerto 3001. Escucha en `127.0.0.1` (DV-08). Sin BD ni login (DV-02).

## 2. Capas
```
Router → Middleware (upload) → Controller → Service → Engine
```
| Capa | Regla |
|---|---|
| Router | Declara la ruta y encadena middlewares |
| Middleware | Recibe el archivo y traduce los errores de `multer` a clases `AppError` |
| Controller | Entrega el buffer al service y responde con `sendResponse` |
| Service | Valida la imagen y orquesta los engines. No importa `express` |
| Engine | Única capa que usa `sharp` o `tesseract.js`. Sin lógica de negocio ni `express` (DV-04) |
| Utils | Funciones puras: formato, tokens, limpieza |

## 3. Endpoints

### 3.1 `POST /api/v1/ocr/convert` (DV-07)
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

**Errores:**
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
| Límite de peticiones | 429 | rate limiter | el de la guía (§11.3) |

La respuesta es **síncrona**. En la prueba de viabilidad, una imagen de 900 × 260 px tomó 0,15 s; las grandes tardan más y se medirán.

### 3.2 `GET /health`
`200 { status: "ok", service, version, timestamp, uptime, ocr: "ready" }` · `503` con `ocr: "not_ready"`.

## 4. Proceso de conversión (`services/ocr.ts`)
1. `utils/imageType`: identificar PNG, JPEG o WEBP por sus primeros bytes, antes de entregar nada a `sharp`.
2. `engines/imageProcessor.readMetadata`: dimensiones (intercambiadas si la orientación EXIF lo exige); rechazar más de 40 MP.
3. `engines/imageProcessor.prepare`: orientar, fondo blanco si hay transparencia, escala de grises, normalizar contraste; reducir solo si supera **12 MP** (por área, para no destruir capturas muy altas). En animaciones, primer cuadro. Valor a calibrar (S-2).
4. `engines/ocrEngine.recognize`: texto en `spa+eng`.
5. `utils/cleanText`: reglas de `ocr-functional.md` §4.4.
6. `utils/tokens`: tokens y ahorro.

### 4.1 Tokens (`utils/tokens.ts`)
Port de la implementación de referencia de Claude, nivel de alta resolución (`MAX_EDGE = 2576`, `MAX_TOKENS = 4784`):
- `countImageTokens(w, h) = ⌈w/28⌉ × ⌈h/28⌉`.
- Cabe si `⌈w/28⌉×28 ≤ MAX_EDGE`, `⌈h/28⌉×28 ≤ MAX_EDGE` y los tokens `≤ MAX_TOKENS`.
- Si no cabe: búsqueda binaria sobre el lado mayor conservando la proporción; el otro lado se redondea **al par más cercano** en los empates (no sirve `Math.round`).
- Texto: `js-tiktoken`, codificación `cl100k_base` (aproximación).

| Prueba | Nivel | Resultado esperado |
|---|---|---|
| 1500 × 1000 | alto | sin reducción, 1.944 tokens |
| 3840 × 2160 | alto | 2576 × 1449, 4.784 tokens |
| 1920 × 1080 | estándar | 1456 × 819 |
| 1075 × 1520 | estándar | 924 × 1307 |

> Fuente: platform.claude.com/docs/en/build-with-claude/vision-coordinates (código de referencia, 2026-12-02). Los límites por nivel se leyeron de un resumen de la página de visión y coinciden con vision-coordinates. Cierra la verificación pendiente de DV-09.

### 4.2 Motor de OCR (`engines/ocrEngine.ts`)
- Un único worker reutilizado; las conversiones se procesan de a una.
- `createWorker(['spa','eng'], 1, { langPath, gzip: true, cacheMethod: 'none', errorHandler })`.
- **`errorHandler` es obligatorio:** sin él, una imagen ilegible tumba el proceso de Node (comprobado).
- `langPath` apunta a `api/tessdata/` (ignorada por git), que llena `scripts/prepare-tessdata.mjs` tras `yarn install`, copiando los datos `4.0.0_best_int` desde `@tesseract.js-data/{spa,eng}`.
- Tiempo máximo 60 s: al vencer se termina el worker y se crea otro.
- `server.ts` inicializa el worker antes de escuchar (ocupa el lugar de `testConnection`) y lo termina en el apagado ordenado.

## 5. Archivos
```
api/
├── src/
│   ├── interfaces/{response.ts, ocr.ts}
│   ├── middlewares/{cors, errorHandler, notFoundHandler, rateLimiter, requestLogger, securityHeaders, upload}.ts
│   ├── routers/{index.ts, ocr.ts}
│   ├── controllers/ocr.ts
│   ├── services/ocr.ts
│   ├── engines/{imageProcessor.ts, ocrEngine.ts}
│   ├── utils/{config, logger, errors, sendResponse, imageType, cleanText, tokens}.ts
│   ├── app.ts
│   └── server.ts
├── scripts/prepare-tessdata.mjs
├── tests/{setup.ts, fixtures/, unit/{services,utils}/, integration/{routes,engines}/}
└── .env.example, .gitignore, .dockerignore, Dockerfile, docker-compose.yml, package.json, tsconfig.json, vitest.config.ts
```
`response.ts` no define `UserRole`. `errorHandler`, `sendResponse`, `errors`, `logger` y los demás middlewares se copian de la guía.

## 6. Configuración
| Variable | Por defecto |
|---|---|
| `NODE_ENV` | `development` |
| `API_NAME` / `API_PORT` / `API_VERSION` | `api` / `3001` / `v1` |
| `API_HOST` | `127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` | `900000` / `100` |
| `OCR_TIMEOUT_MS` | `60000` |

En Docker: `API_HOST=0.0.0.0` dentro del contenedor y puerto publicado como `127.0.0.1:3001:3001`.

## 7. Seguridad y privacidad
- Helmet, CORS, `hpp`, rate limit y `express.json({ limit: '10kb' })` como en la guía.
- `multer` en memoria con `fileSize` 10 MB, `files: 1`, `fields: 0`; solo en esta ruta (DV-03).
- La validación del archivo reemplaza a `validateRequest` + Zod: la ruta no lee `body`, `params` ni `query` (DV-10).
- `sharp` con `limitInputPixels` de 40 MP.
- Ni la imagen, ni su nombre, ni el texto se escriben en disco o en logs (RQ-11).
- Ninguna llamada de red saliente en ejecución.

## 8. Dependencias (DV-06 aprobada)
| Tipo | Paquetes |
|---|---|
| Aprobadas | `sharp@0.35.6`, `tesseract.js@7.0.0`, `js-tiktoken@1.0.21`, `multer@2.5.0`, `@tesseract.js-data/spa@1.0.0`, `@tesseract.js-data/eng@1.0.0` |
| De la guía | `express`, `cors`, `helmet`, `dotenv`, `pino`, `pino-pretty`, `express-rate-limit`, `hpp` |
| Desarrollo | `typescript`, `@types/{node,express,cors,hpp,multer,supertest}`, `ts-node-dev`, `vitest`, `@vitest/coverage-v8`, `supertest` |
| De la guía que no se instalan | `pg`, `zod`, `uuid`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `dbmate` y sus tipos |

**Prueba de viabilidad (2026-12-02, Node 26.13, carpeta temporal, conexiones de red bloqueadas):** `sharp` + `tesseract.js` leyeron correctamente tres líneas en español (tildes, ñ, ¿) e inglés, con confianza 95; `js-tiktoken` contó los tokens. No se probaron `multer` ni imágenes reales.

## 9. Pruebas
| CA | Prueba |
|---|---|
| CA-2 | integración de la ruta (supertest): cada fila de errores de §3.1 |
| CA-3 | integración de `imageProcessor` con imagen rotada por EXIF |
| CA-4 | integración con el motor real e imágenes de `tests/fixtures/` |
| CA-5 | unitaria de `cleanText` |
| CA-7, CA-9 | unitarias de `tokens` y del service (engines simulados) |
| CA-10 | integración del motor con la red bloqueada + prueba manual sin internet |
| CA-11 | el logger no recibe texto ni nombre de archivo |
| CA-DB-1, CA-DB-2 | arranque sin BD y revisión de `package.json` |

Cobertura ≥ 70 % (líneas, funciones, ramas). `typecheck`, `test`, `build`.

## 10. Riesgos
- La precisión con fotos, texto pequeño o fondo oscuro no está medida.
- `ts-node-dev` (guía) puede no funcionar con versiones recientes de TypeScript o Node 26. Si ocurre, se detiene y se pregunta.
- `multer` y `ts-node-dev` quedan por probar en la implementación.
