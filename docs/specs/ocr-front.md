# Spec de Front — OCR para ahorrar tokens (OCR-001)

> **Versión:** 1.0 · 2026-12-02 · Estado: **APROBADO** · 2026-12-02
> **Deriva de:** `ocr-functional.md` (aprobada). **Compañera:** `ocr-api.md`.
> **Norma:** `docs/guias/frontend-guide.md` 2.4 y `storybook-guide.md` 1.0. **Desviaciones:** `desviaciones.md`.

---

## 1. Aplicación
`front-ocr/` (DV-05): Next.js (versión estable vigente; 16.5.0 al 2026-12-02), TypeScript, Zustand, Axios, Tailwind v4, shadcn/ui (`--base radix --preset nova`), Storybook, Vitest. Puerto 3000. Sin login (DV-02).

## 2. Capas
```
page → functional/ocr/OcrConverter → useOcr → useOcrStore → ocrService → api
```

## 3. Rutas y pantalla
| Ruta | Contenido |
|---|---|
| `/` | Redirige a `/convert` |
| `/convert` | `<OcrConverter />`, dentro de `app-shell` |

Menú con una opción: **«Convertir imagen»**. Sin grupo `(public)`, `auth-layout` ni `AuthGuard`.

No hay prototipo previo; esta es la propuesta de distribución:
```
┌────────┬──────────────────────────────────────────────┐
│ Logo   │ Convertir imagen                             │
│        │ ┌──────────────────────────────────────────┐ │
│ ▸ Con- │ │ Arrastra, pega (Ctrl+V) o selecciona     │ │
│  vertir│ │ [Seleccionar imagen]   (vista previa)    │ │
│        │ └──────────────────────────────────────────┘ │
│        │ [Imagen: 1.944] [Texto: 590] [Ahorro: 70 %]  │
│        │               (estimado)                     │
│        │ ┌ Texto extraído ───────────── [Copiar texto]┐│
│        │ │ …                                         ││
│        │ └───────────────────────────────────────────┘│
└────────┴──────────────────────────────────────────────┘
```
En móvil, una columna y las tres cifras apiladas (container queries).

## 4. Contrato y datos

```typescript
// src/store/interfaces/ocr.interface.ts
// Sincronizar con: api/src/interfaces/ocr.ts
export interface IOcrResult {
  text: string
  imageWidth: number
  imageHeight: number
  resizedWidth: number
  resizedHeight: number
  imageTokens: number
  textTokens: number | null
  savingPercent: number | null
}
```

| Archivo | Contenido |
|---|---|
| `store/interfaces/response.interface.ts` | `IDataResponse<T>`, `IFieldError` (sin `UserRole`) |
| `store/services/ocr.service.ts` | `ocrService.convert(file)`: `POST /ocr/convert` con `FormData` (campo `image`), `Content-Type: multipart/form-data`, timeout 90 s |
| `store/zustand/ocr.store.ts` | `useOcrStore`: `ocrResult`, `isLoading`, `hasError`, `errorMessage`, `fieldErrors`; acciones `ocrConvert(file): Promise<boolean>`, `ocrReject(message)`, `ocrClearError`. Errores con `parseApiError`. Ignora una conversión si hay otra en curso |
| `store/hooks/useOcr.hook.ts` | Un selector por campo |
| `utils/config.ts`, `utils/apiError.ts` | Como en la guía |
| `utils/api.ts` | Instancia Axios sin interceptores de sesión ni `withCredentials` (DV-02) |
| `utils/imageFile.ts` | Validación previa: tipo y tamaño |

Variable: `NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1`.

## 5. Componentes

| Nivel | Componente | Responsabilidad |
|---|---|---|
| atoms (shadcn) | `button`, `card`, `alert`, `textarea` | — |
| atoms propios | `spinner`, `logo` | Los de la guía |
| molecules | `stat-card` | Rótulo, cifra y la marca «estimado» |
| organisms | `image-dropzone` | Arrastrar, pegar y seleccionar; vista previa; estado deshabilitado. Emite `onFiles(files)` y `onEmptyPaste()` |
| organisms | `token-savings` | Tres `stat-card` y la advertencia si el ahorro es ≤ 0 % |
| organisms | `ocr-result` | Texto de solo lectura, botón «Copiar texto», confirmación; mensaje de «sin texto» |
| organisms | `app-sidebar` | Menú |
| templates | `app-shell` | Estructura de la pantalla |
| pages (solo historias) | `ocr` | Estados: inicial, convirtiendo, con resultado, sin ahorro, sin texto, error |

Cada componente con su historia y pruebas `play`; datos en `ui/fixtures/ocr.ts`. Todos presentacionales.

`functional/ocr/OcrConverter.tsx` (`'use client'`) hace: validar el archivo (formato, 10 MB, uno solo), crear y liberar la URL de vista previa, llamar a `ocrConvert`, copiar con `navigator.clipboard.writeText` y manejar el aviso de fallo.

`components/layout/Sidebar.tsx`, `config/brand.ts` (nombre «OCR Tokens» y un logo SVG simple provisional).

## 6. Estados y mensajes
Los de `ocr-functional.md` §5.

| Detecta | Mensajes |
|---|---|
| Front, antes de enviar | formato, 10 MB, varias imágenes, pegado sin imagen, fallo al copiar |
| API (se muestra su `error`) | dimensiones, archivo dañado, fallo del OCR, tiempo excedido, límite de peticiones |
| `parseApiError` | «No se pudo conectar con el servidor» |

## 7. Privacidad
La imagen solo se envía a `NEXT_PUBLIC_API_URL`. Sin analítica, CDNs de ejecución ni almacenamiento en el navegador. Telemetría de Next.js y Storybook desactivada.

## 8. Pruebas
| CA | Prueba |
|---|---|
| CA-1 | `play` de `image-dropzone`: arrastrar, pegar y seleccionar |
| CA-2 | `utils/imageFile` y store: rechazo local y mensaje del backend |
| CA-6 | prueba de `OcrConverter` con portapapeles simulado (éxito y fallo) |
| CA-8, CA-9 | `play` de `token-savings` y `ocr-result` |
| CA-13 | revisión |

Además, test del store (éxito, error con mensaje del backend, conversión en curso). `typecheck`, `lint`, `test` (cobertura ≥ 70 %), `build`, `build-storybook`.
