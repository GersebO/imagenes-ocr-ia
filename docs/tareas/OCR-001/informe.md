# Informe — OCR-001 — MVP: OCR para ahorrar tokens

Estado final: **LISTA PARA REVISIÓN** (tercera revisión independiente: APROBADO)
Rama: `feature/OCR-001-mvp` (local, sin push)
Plan: `docs/tareas/OCR-001/plan.md` (versión 1, aprobado 2026-12-02)

## Resumen
Se construyeron `api/` (OCR local con `sharp` y `tesseract.js`, sin BD ni login) y `front-ocr/` (Next.js, pantalla «Convertir imagen» y sistema de diseño con Storybook). El flujo funciona en la prueba de punta a punta. El fallo de carga del motor que bloqueaba la tarea quedó corregido.

## Fallo corregido (era el bloqueo)
Si la carga de los datos de idioma fallaba, el motor de OCR no respondía nunca. Al probar la corrección apareció además una excepción no capturable de `tesseract.js` con datos defectuosos.
Corrección (`68893f0`): los archivos se comprueban antes de cargar el motor (existen, se descomprimen y su cabecera es válida) y la carga tiene un límite de 60 s. Un archivo con cabecera válida y contenido corrupto podría no detectarse.

## Criterios de aceptación
| ID | Resultado | Evidencia |
|---|---|---|
| CA-1 | ✅ | historias de `image-dropzone`; `OcrConverter.test.tsx` |
| CA-2 | ✅ | `api/tests/integration/routes/ocr.test.ts`; `imageFile.test.ts`; `ocr.store.test.ts` |
| CA-3 | ✅ | `imageProcessor.test.ts` |
| CA-4 | ✅ | `ocrEngine.test.ts` |
| CA-5 | ✅ | `cleanText.test.ts` |
| CA-6 | ✅ | `OcrConverter.test.tsx`; copia comprobada en Chromium |
| CA-7 | ✅ | `tokens.test.ts` |
| CA-8 | ✅ | historia de `token-savings` |
| CA-9 | ✅ | `services/ocr.test.ts`; historias de `token-savings` y `ocr-result` |
| CA-10 | ⚠️ Parcial | prueba automática con la red bloqueada y navegador con peticiones externas bloqueadas (ninguna intentada). **No** se probó con el equipo desconectado |
| CA-11 | ✅ | prueba de logs y revisión |
| CA-12 | ⚠️ Parcial | `typecheck`, `lint`, `test`, cobertura y `build` pasan. `docker build` **no** se ejecutó: Docker no estaba en ejecución |
| CA-13 | ✅ | revisión |
| CA-14 | ✅ | prueba de `/health`; sin `pg` ni migraciones |

## Commits
- `0274470` OCR-001: docs — estándares, specs y plan
- `ff4d674` OCR-001: api — base y utilidades
- `1cff255` OCR-001: api — conversión OCR
- `d5a1411` OCR-001: ui — sistema de diseño
- `547018d` OCR-001: front — conversión
- `ca0f560` OCR-001: calidad — verificación
- `cefb42c` OCR-001: calidad — correcciones de la revisión
- `561f625` OCR-001: docs — informe
- `68893f0` OCR-001: api — fallo de carga del motor de OCR
- `698caf1` OCR-001: docs — desviaciones aprobadas
- y el commit de esta actualización

## Archivos
| Capa | Ruta | Acción |
|---|---|---|
| BD | — | sin cambios |
| API | `api/` | nuevo |
| Front y sistema de diseño | `front-ocr/` | nuevo |
| Raíz | `README.md`, `AGENTS.md`, `.gitignore`, `desviaciones.md` | modificados |

## Verificación ejecutada (sobre `698caf1`; `front-ocr` no cambió desde `cefb42c`)
| Comando | Proyecto | Resultado |
|---|---|---|
| `node scripts/check-standards.mjs` | raíz | 0 errores, 0 avisos |
| `yarn typecheck` | api | OK |
| `yarn test:coverage` | api | 60 pasan; líneas 99,48 %, ramas 92 % |
| Arranque con la carpeta de idiomas vacía | api | termina con error (código 1) |
| `yarn build` | api | OK |
| `yarn typecheck` · `yarn lint` | front-ocr | OK |
| `yarn test` | front-ocr | 66 pasan (unitarias e historias en Chromium) |
| `yarn test:coverage` | front-ocr | líneas 92,85 %, ramas 90,47 % |
| `yarn build` · `yarn build-storybook` | front-ocr | OK |
| Páginas Docs de Storybook sin red externa | front-ocr | 14 sin errores |
| `docker build` | ambos | **no ejecutado** |

## Prueba de punta a punta y medición (sobre `547018d`, antes de las correcciones)
En Chromium: seleccionar, pegar con Ctrl+V, pegar sin imagen, copiar y archivo no válido funcionaron; sin peticiones externas ni datos en el almacenamiento del navegador.

Muestras **sintéticas** (texto limpio generado por programa, no capturas reales):

| Muestra | Tamaño | Tiempo | Tokens imagen → texto | Ahorro | Palabras correctas |
|---|---|---|---|---|---|
| Documento | 1500×1000 | 1,2 s | 1.944 → 344 | 82 % | 100 % de 238 |
| Código sobre fondo oscuro | 1200×800 | 1,5 s | 1.247 → 161 | 87 % | 97,5 % de 80 |
| Texto pequeño | 1920×1080 | 1,2 s | 2.691 → 624 | 77 % | 100 % de 432 |
| Pantalla 4K | 3840×2160 | 2,0 s | 4.784 → 468 | 90 % | 100 % de 324 |
| Sin texto | 1200×800 | 0,05 s | 1.247 → — | — | — |

La precisión con fotos o capturas reales sigue sin medirse.

## Revisión independiente

### Primera revisión: CAMBIOS REQUERIDOS
Sin críticos. Importantes y su resolución (commit `cefb42c`):
| Hallazgo | Resolución |
|---|---|
| Fuentes desde `next/font/google`, contra storybook-guide §2.2 | Autoalojadas con `@fontsource-variable` |
| Faltaba `foundations.mdx` | Agregada |
| `token-savings` sin historia `Mobile` | Agregada con prueba |

Menores corregidos: mensaje de tiempo agotado en el cliente, detalle del error del motor en logs, `ts-node` sin declarar, 404 en inglés, prueba de `fieldErrors`, textos, JSDoc y `play` de historias.
Menores no corregidos: la cola de conversiones no tiene tope y la espera no cuenta en los 60 s; un archivo con otro nombre de campo responde «Solo se procesa una imagen por vez».

La segunda revisión se lanzó, se interrumpió al cerrarse la sesión y se repitió con un revisor nuevo, con autorización del usuario.

### Segunda revisión: CAMBIOS REQUERIDOS (texto del revisor)

> **Críticos:** ninguno.
>
> **Importantes:**
> - `api/src/engines/ocrEngine.ts:19-40` y `:62-63` (afecta a `api/src/server.ts:8-13`): si la carga de los datos de idioma falla, la promesa de `createWorker` nunca se resuelve ni se rechaza.
>   - En tesseract.js 7.0.0, `src/createWorker.js:212-213` y `:239-243` solo rechazan si falla la acción `load`. Un fallo de `loadLanguage` o `initialize` se traga con `.catch(() => {})`.
>   - Lo reproduje con un `langPath` vacío: se llamó a `errorHandler` (ENOENT) y 15 s después la promesa seguía `pending`.
>   - Efecto al arrancar (falta `tessdata/` o está dañada, por ejemplo tras instalar con `--ignore-scripts`): `initialize()` queda colgado, la API nunca escucha y el `logger.fatal` con `process.exit(1)` es inalcanzable. Solo queda el aviso genérico «El motor de OCR informó un error».
>   - Efecto tras un timeout: si el worker de reemplazo falla al cargar, `run()` espera `getWorker()` fuera del `Promise.race`. La cola queda bloqueada para siempre, sin 500 ni 503, y `workerPromise` nunca se limpia.
>   - Incumple `ocr-api.md` §3.1 (fallo del motor 500; más de 60 s, 503) y §4.2.
>   - La rama de rechazo (`:34-35`) aparece sin cubrir y no hay prueba de fallo de inicialización.
>
> **Menores:**
> - `organisms/not-found.tsx`, su historia y `app/not-found.tsx`: no figuran en el plan ni en la spec de front §5.
> - `ts-node` y `vite` (api) y `@fontsource-variable/*` (front) no están en la lista de `ocr-api.md` §8 ni anotados en `desviaciones.md`.
> - `front-ocr/public/vercel.svg`: archivo sin versionar, al parecer un resto de `create-next-app`.
> - Historias con textos o datos escritos a mano en lugar de venir de `fixtures/ocr.ts` (`stat-card.stories.tsx`, `textarea.stories.tsx`, `token-savings.stories.tsx`).

### Tercera revisión: APROBADO (texto del revisor, abreviado)

> **Críticos:** ninguno. **Importantes:** ninguno.
>
> **Menores:**
> - `api/.env.example` con `api/src/utils/config.ts:6`: todas las variables están vacías y `requireEnv` usa `??`, así que una cadena vacía no toma el valor por defecto. Si alguien copia el ejemplo a `.env`, el puerto, el timeout y el rate limit quedan en `NaN` y host, versión y CORS quedan vacíos. Deducido del código, no ejecutado.
> - `ocrEngine.ts:128-137`: si el timeout vence mientras el motor aún carga, el `job` abandonado sigue y llama a `recognize` cuando la carga termina, mientras la cola ya avanzó.
> - `ocrEngine.ts:55-75`: si vence el límite de carga y `createWorker` nunca se resuelve, ese worker no se puede terminar y cada reintento puede dejar un hilo vivo.
> - Historias de `image-dropzone`, `ocr-result` y `app-sidebar`: el decorator de tamaño está en el meta y no por historia.
> - Historias de `app-shell`, `token-savings` y `textarea`: textos literales en lugar de `fixtures/ocr.ts`.
> - No hay `front-ocr/scripts/check-docs.mjs`; las páginas Docs quedan sin control automático.
>
> **Fuera de alcance:** el `.svg` sobrante de la plantilla, sin versionar.
>
> **No verificado por el revisor:** `yarn build`, `yarn build-storybook`, `docker build`, la prueba manual en navegador y sin internet, y la medición de ahorro y tiempos.

Ninguno de estos menores se corrigió.

## Desviaciones del plan
Aprobadas el 2026-12-02, después de implementadas: DV-12 a DV-15 (`desviaciones.md`). La carga del motor usa un límite propio (`loadTimeoutMs`) en vez de `timeoutMs`, como decía el plan de cierre.

Para instalar hubo que fijar temporalmente versiones de Babel, porque el registro de npm tenía una publicación incompleta. La fijación se retiró de ambos `package.json`; los `yarn.lock` conservan las versiones resueltas.

## Pruebas existentes modificadas
Ninguna previa a la tarea. En `cefb42c` y `68893f0` se ampliaron pruebas e historias creadas en esta misma tarea.

## Pendientes y riesgos para quien integra
- No copiar `api/.env.example` a `.env` sin completar los valores: las variables vacías no toman el valor por defecto.
- Hallazgos menores de la tercera revisión y la cola de conversiones sin tope.
- Sin probar con el equipo desconectado ni con capturas reales o fotos.
- `front-ocr/public/vercel.svg` quedó sin versionar: un hook del proyecto bloquea los comandos que lo nombran. Bórralo a mano.
- Docker sin verificar. Además, `next start` advierte que con `output: standalone` se debe usar `node .next/standalone/server.js` (el Dockerfile ya lo hace).
- Agregar en `.claude/quality-gate.json` los comandos de `api` y `front-ocr` (bloque en `plan.md`).
- No hay migraciones.

## Decisiones que necesitas tomar
Ninguna para cerrar la tarea. Quedan en tus manos el push, el PR y el merge.
