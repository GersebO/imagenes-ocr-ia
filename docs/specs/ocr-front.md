# Spec de Front — OCR para ahorrar tokens (OCR-001 / V2 Mini IA)

> **Versión:** 1.3 · 2026-12-03 · Estado: **APROBADO** · 2026-12-03 (la §10 prevalece sobre §3, §5 y el comportamiento descrito antes)
> **Deriva de:** `ocr-functional.md` v1.3 (aprobada). **Compañera:** `ocr-api.md` v1.2 (aprobada).
> **Norma:** `docs/guias/frontend-guide.md` 2.4 y `storybook-guide.md` 1.0. **Desviaciones:** `desviaciones.md`.

---

## 1. Aplicación
`front-ocr/` (DV-05): Next.js (16.5.0), TypeScript, Zustand, Axios, Tailwind v4, shadcn/ui (`--base radix --preset nova`), Storybook 10, Vitest. Puerto 3000. Sin login (DV-02).

## 2. Capas
```
OCR: page → functional/ocr/OcrConverter → useOcr → useOcrStore → ocrService → api
IA:  page → functional/ocr/OcrConverter → useAi  → useAiStore  → aiService  → api
```
Se mantienen estrictamente las fronteras de `frontend-guide.md` §1: `OcrConverter` solo consume hooks (`useOcr` y `useAi`); stores y services no importan React; los componentes de `components/ui/` son 100 % presentacionales.

## 3. Rutas y pantalla
| Ruta | Contenido |
|---|---|
| `/` | Redirige a `/convert` |
| `/convert` | `<OcrConverter />`, dentro de `app-shell` |
| `*` (404) | `not-found.tsx` con organism `not-found` en español (DV-13) |

Menú con una opción: **«Convertir imagen»**. Sin grupo `(public)`, `auth-layout` ni `AuthGuard`.

Propuesta de distribución en `/convert`:
```
┌────────┬───────────────────────────────────────────────────────────────┐
│ Logo   │ Convertir imagen                                              │
│        │ ┌───────────────────────────────────────────────────────────┐ │
│ ▸ Con- │ │ Arrastra, pega (Ctrl+V) o selecciona                      │ │
│  vertir│ │ [Seleccionar imagen]             (vista previa)           │ │
│        │ └───────────────────────────────────────────────────────────┘ │
│        │ ┌ Mini IA ──────────────────────────────────────────────────┐ │
│        │ │ [Mejorar texto (IA externa)] [Describir imagen (IA ext.)] │ │
│        │ │ (aviso si IA no configurada o en modo simulado)           │ │
│        │ └───────────────────────────────────────────────────────────┘ │
│        │ Ahorro de la versión elegida (estimado):                      │
│        │ [Imagen: 1.944] [Texto: 590] [Ahorro: 70 %]                   │
│        │ Consumo de IA (separado del ahorro, solo tras usar IA):       │
│        │ Última: ent. 620 · sal. 540 · tot. 1.160 | Acum.: 2.310       │
│        │ ┌ Resultado ─── [OCR] [Mejorado] [Descripción]  [Copiar] ───┐ │
│        │ │ (aviso «IA externa» / «Simulada» si corresponde)          │ │
│        │ │ …                                                         │ │
│        │ └───────────────────────────────────────────────────────────┘ │
└────────┴───────────────────────────────────────────────────────────────┘
```
En móvil, una columna, botones apilados y cifras en bloque vertical mediante **container queries** (`@container/...`, sin media queries).

## 4. Contratos y datos

### 4.1 Interfaces sincronizadas
- `src/store/interfaces/ocr.interface.ts` (`IOcrResult`): **sin cambios**, sincronizada con `api/src/interfaces/ocr.ts`.
- `src/store/interfaces/ai.interface.ts`: sincronizada con `api/src/interfaces/ai.ts`:

```typescript
// src/store/interfaces/ai.interface.ts
// Sincronizar con: api/src/interfaces/ai.ts
export type AiMode = 'live' | 'mock' | 'disabled'

export type ResultVersion = 'ocr' | 'improved' | 'description'

export interface IAiStatus {
  enabled: boolean
  mode: AiMode
}

export interface IAiUsage {
  inputTokens: number
  outputTokens: number
  totalTokens: number
}

export interface IAiImproveResult {
  text: string
  textTokens: number
  savingPercent: number
  aiUsage: IAiUsage
  aiMode: 'live' | 'mock'
}

export interface IAiDescribeResult {
  text: string
  imageWidth: number
  imageHeight: number
  resizedWidth: number
  resizedHeight: number
  imageTokens: number
  textTokens: number
  savingPercent: number
  aiUsage: IAiUsage
  aiMode: 'live' | 'mock'
}
```

### 4.2 Servicios, stores y hooks
| Archivo | Contenido |
|---|---|
| `store/interfaces/response.interface.ts` | `IDataResponse<T>`, `IFieldError` (sin `UserRole`, sin cambios) |
| `store/services/ocr.service.ts` | `ocrService.convert(file)`: `POST /ocr/convert` (multipart, timeout 90 s, sin cambios) |
| `store/services/ai.service.ts` | `aiService.getStatus()`: `GET /ai/status` · `aiService.improve(text, imageTokens)`: `POST /ai/improve` (JSON, timeout 90 s) · `aiService.describe(file)`: `POST /ai/describe` (`FormData` campo `image`, `Content-Type: multipart/form-data`, timeout 90 s; DV-03, DV-18) |
| `store/zustand/ocr.store.ts` | `useOcrStore`: **sin cambios** en sus acciones y pruebas vigentes del MVP |
| `store/zustand/ai.store.ts` | `useAiStore`: `aiStatus` (`IAiStatus`, por defecto `{ enabled: false, mode: 'disabled' }`), `isStatusLoading`, `improvedResult`, `descriptionResult`, `lastAiUsage`, `accumulatedAiUsage`, `loadingAction: 'improve' \| 'describe' \| null`, `hasError`, `errorMessage`, `fieldErrors`. Acciones: `aiFetchStatus()`, `aiImprove(text, imageTokens): Promise<boolean>`, `aiDescribe(file): Promise<boolean>`, `aiReset()`, `aiClearError()`. Ignora nuevas llamadas mientras `loadingAction !== null`; acumula `accumulatedAiUsage` por imagen (S-5); ante error, conserva intactos los resultados previos (RQ-17) y usa `parseApiError` (más `ECONNABORTED` → mensaje de timeout de IA) |
| `store/hooks/useOcr.hook.ts` | Un selector por campo (sin cambios) |
| `store/hooks/useAi.hook.ts` | Un selector por campo (`frontend-guide.md` §12) |
| `utils/config.ts`, `utils/apiError.ts`, `utils/api.ts`, `utils/imageFile.ts` | Sin cambios |

**Variables de entorno:** únicamente `NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1`. **No** se agrega ninguna variable de IA ni prefijo `NEXT_PUBLIC_` para claves o modelo (RQ-15).

## 5. Componentes (Atomic Design y Storybook)

| Nivel | Componente | Responsabilidad |
|---|---|---|
| atoms (shadcn) | `button`, `card`, `alert`, `textarea`, `badge` *(nuevo)* | `badge` para rotular el origen («IA externa», «Simulada») o versión activa |
| atoms propios | `spinner`, `logo` | Sin cambios |
| molecules | `stat-card` | Sin cambios |
| organisms | `image-dropzone` | Sin cambios de contrato; se deshabilita mientras corre OCR o IA (`loading={isOcrLoading \|\| isAiLoading}`) |
| organisms | `ai-version-panel` *(reemplaza a `ai-actions`, §10)* | Botones **«Mejorar texto (IA externa)»** y **«Describir imagen (IA externa)»**; estados deshabilitados por contexto (IA no configurada, sin texto OCR, sin imagen, operación en curso); mensaje de carga («Mejorando texto con IA…» / «Describiendo imagen con IA…»); aviso de IA no configurada (RQ-14) o modo simulado (DE-6) |
| organisms | `token-savings` | Muestra las 3 cifras «estimado» de la **versión elegida** y la advertencia si el ahorro es ≤ 0 % |
| organisms | `ai-usage` *(nuevo)* | Panel separado del ahorro (RQ-16, P-13, S-5) que muestra los tokens de la **última operación** y el **acumulado de la imagen** (entrada, salida y total), con etiqueta visible de origen («IA externa» o «Simulada») |
| organisms | `ocr-result` *(actualizado)* | Incorpora el **selector de versiones** (**OCR**, **Mejorado**, **Descripción**) mostrando habilitadas las disponibles para la imagen actual (S-4), aviso visible cuando la versión elegida proviene de IA externa/simulada (RQ-11), texto de solo lectura de la versión elegida y botón «Copiar texto» (copia la versión elegida) |
| organisms | `app-sidebar`, `not-found` | Sin cambios |
| templates | `app-shell` | Sin cambios |
| pages (solo historias) | `ocr` *(actualizado)* | Estados del MVP + IA deshabilitada, modo simulado, mejorando texto, describiendo imagen, 3 versiones con selector, sin texto OCR + descripción lista, y fallo de IA conservando el OCR |

Cada componente nuevo o actualizado mantiene su historia `{component}.stories.tsx`, JSDoc en props e historias, pruebas `play` con búsqueda por rol/nombre accesible, datos en `ui/fixtures/ocr.ts` y diseño adaptativo con container queries.

### Comportamiento de `functional/ocr/OcrConverter.tsx` (`'use client'`)
1. Al montar, consulta `aiFetchStatus()` (si falla la consulta inicial, la IA queda deshabilitada sin bloquear el OCR local).
2. Mantiene `currentFile` en estado (junto a la vista previa) para poder enviarlo a `aiDescribe(currentFile)`.
3. Al cargar una imagen nueva: llama `aiReset()`, fija `activeVersion = 'ocr'`, limpia `copyStatus` y dispara `ocrConvert(file)`.
4. **«Mejorar texto (IA externa)»:** siempre toma `ocrResult.text` y `ocrResult.imageTokens` (S-4, nunca el texto mejorado ni la descripción); si `aiImprove` retorna `true`, selecciona `activeVersion = 'improved'` y reinicia `copyStatus`.
5. **«Describir imagen (IA externa)»:** envía `currentFile` a `aiDescribe` (habilitado incluso si `ocrResult.text === ''`, RQ-13); si retorna `true`, selecciona `activeVersion = 'description'` y reinicia `copyStatus`.
6. **Selector de versión:** alterna `activeVersion` entre las versiones disponibles (`ocr`, `improved`, `description`), actualizando el texto visible y las cifras de `<TokenSavings />` con el ahorro de esa versión (S-4) y limpiando `copyStatus`.
7. **«Copiar texto»:** copia al portapapeles el texto de la versión elegida en `activeVersion`.
8. **Errores de IA (RQ-17):** se muestran en un `<Alert variant="destructive">` independiente sin limpiar ni ocultar `ocrResult` ni las versiones ya generadas.

## 6. Estados y mensajes
Todos los textos visibles siguen `ocr-functional.md` §5 exactamente:

| Detecta | Mensajes |
|---|---|
| Front, antes de enviar | formato, 10 MB, varias imágenes, pegado sin imagen, fallo al copiar |
| Front, estado de IA | «IA no configurada: solo OCR local disponible», «IA en modo simulado: los resultados de IA son de prueba y no salen del equipo», «Mejorando texto con IA…», «Describiendo imagen con IA…», «Resultado generado con servicio externo de IA (el contenido salió del equipo)» |
| API (se muestra su `error`) | dimensiones, archivo dañado, fallo/timeout OCR, IA deshabilitada, texto excede máximo de IA, límite de solicitudes de IA/min, fallo/timeout de IA conservando el OCR |
| `parseApiError` / `ECONNABORTED` | «No se pudo conectar con el servidor» · timeout OCR · «La solicitud de IA tardó demasiado. Se conserva el resultado del OCR» |

## 7. Privacidad y seguridad
- El navegador solo se comunica con `NEXT_PUBLIC_API_URL` (API local en `127.0.0.1:3001`): **nunca** llama directamente a MiniMax ni conoce claves, URLs externas ni modelo (RQ-15).
- Sin usar los botones «(IA externa)», ninguna información sale del equipo. Al usarlos con IA activa, la interfaz advierte visiblemente que el resultado proviene de un servicio externo (RQ-11).
- Sin analítica, CDNs de ejecución ni almacenamiento persistente en el navegador (`localStorage`/`sessionStorage`/`IndexedDB`): las tres versiones por imagen y el consumo acumulado viven solo en memoria y se descartan al cargar otra imagen o cerrar la pestaña.

## 8. Pruebas
| CA | Prueba |
|---|---|
| CA-1, CA-2, CA-6, CA-8, CA-9, CA-13 | Se conservan todas las pruebas vigentes del MVP |
| CA-14 | `play` de `ai-version-panel` (IA deshabilitada con aviso) + test de `OcrConverter` y `ai.store` sin IA habilitada |
| CA-15, CA-16 | Tests unitarios de `ai.service`, `ai.store` y `OcrConverter` verificando: 3 versiones sin sobrescribirse, «Mejorar texto (IA externa)» siempre parte de `ocrResult.text`, «Describir imagen (IA externa)» funciona sin texto OCR, selector cambia texto y ahorro, «Copiar texto» copia la versión elegida; `play` de `ocr-result` y `ai-version-panel` |
| CA-17 | `play` de `ai-usage` (última operación + acumulado + aviso IA externa/simulada) + test de acumulación y reinicio al cargar otra imagen en `ai.store` y `OcrConverter` |
| CA-18 | Test de `ai.store` y `OcrConverter`: ante fallo o timeout de IA se muestra el mensaje claro y `ocrResult` permanece intacto y copiable |
| CA-20 | Verificación estática de que no existen claves ni variables de IA en `front-ocr` |

Comandos: `yarn typecheck`, `yarn lint`, `yarn test`, `yarn test:coverage` (≥ 70 %), `yarn build`, `yarn build-storybook`, `node scripts/check-standards.mjs` (0 errores).

## 9. Cambios (v1.0 → v1.2)
| # | Cambio |
|---|---|
| 1 | Se agrega el módulo de capa IA (`ai.interface.ts`, `ai.service.ts`, `ai.store.ts`, `useAi.hook.ts`) sincronizado con `ocr-api.md` v1.2, manteniendo `ocr.store.ts` y las pruebas del MVP intactos |
| 2 | Se incorporan en pantalla los botones **«Mejorar texto (IA externa)»** y **«Describir imagen (IA externa)»** (`ai-version-panel`), estado deshabilitado con aviso sin clave (RQ-14) y aviso de modo simulado (DE-6) |
| 3 | Se implementa el soporte de tres versiones por imagen (**OCR**, **Mejorado**, **Descripción**) con selector en `ocr-result`, ahorro por versión en `token-savings`, «Mejorar texto (IA externa)» siempre desde OCR y copia de la versión elegida (S-4) |
| 4 | Se suma el organism `ai-usage` separado del panel de ahorro para mostrar consumo de IA de la **última operación** y **acumulado por imagen** (RQ-16, P-13, S-5) más aviso visible de IA externa (RQ-11) |
| 5 | Se garantiza tolerancia a fallas en `useAiStore` y `OcrConverter` conservando intactas las versiones del OCR ante error o timeout de IA (RQ-17) y se documenta la política de privacidad sin claves en el navegador (RQ-15) |

## 10. Cambios (v1.2 → v1.3, OCR-003)

### Distribución
Pasos a todo el ancho y, desde 56 rem de contenido, imagen a la izquierda (fija al desplazar) y resultado a la derecha (resultado, ahorro y consumo de IA). Bajo ese ancho, una columna; sin desplazamiento horizontal desde 360 px. Contenido de hasta 1280 px y enlace «Saltar al contenido».

### Componentes
| Nivel | Componente | Cambio |
|---|---|---|
| atoms | `tabs` | Nuevo (Radix; navegable con flechas) |
| molecules | `steps`, `formatted-text` | Nuevos |
| organisms | `ai-version-panel` | Nuevo; reemplaza a `ai-actions` |
| organisms | `ocr-result` | Pestañas con contenido, carga, error y reintento; aviso de texto ilegible |
| organisms | `image-dropzone` | Prop `error` con reintento |
| organisms | `token-savings` | Prop `unreliable` |
| templates | `workspace` | Nuevo |
| templates | `app-shell` | Más ancho y enlace de salto |

### Utilidades
`utils/markdown.ts` (`parseMarkdown`, `toPlainText`) y `utils/textQuality.ts` (`isUnreadableText`). Stores, services y contratos sin cambios.

### Reglas
Las de `ocr-functional.md` §4.16 a §4.19.
