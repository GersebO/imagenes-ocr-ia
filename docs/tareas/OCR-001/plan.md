# OCR-001 — MVP: OCR para ahorrar tokens

Estado: APROBADO · 2026-12-02 · versión 1 (incluye DV-11 y Q-2: `_doc/` no se versiona)
Versión: 1
Fecha: 2026-12-02
Documentos de entrada: `requerimiento-ocr-tokens.md` · `docs/specs/ocr-functional.md`, `ocr-db.md`, `ocr-api.md`, `ocr-front.md` (aprobadas) · `desviaciones.md`

## Objetivo
Una app local donde se pega o arrastra una imagen, se obtiene su texto por OCR, se copia y se ve cuántos tokens se ahorran.

## Contexto actual
No existe código: solo requerimiento, specs y estándares. Guías: api 3.3, db 2026-11, frontend 2.4, storybook 1.0.
No se lanzó el subagente `analista`: no hay código que analizar y el análisis se hizo al preparar las specs.

## Requisitos
| ID | Requisito |
|---|---|
| REQ-1 | Cargar una imagen arrastrando, pegando o seleccionando (RQ-01) |
| REQ-2 | Preparar la imagen (RQ-02) |
| REQ-3 | OCR local en español e inglés (RQ-03) |
| REQ-4 | Limpiar el texto (RQ-04) |
| REQ-5 | Copiar el texto (RQ-05) |
| REQ-6 | Tokens antes, después y ahorro, como estimación (RQ-06, DV-09) |
| REQ-7 | Privacidad y funcionamiento sin internet (RQ-11) |
| REQ-8 | Sin base de datos (`ocr-db.md`) |

## Criterios de aceptación
| ID | Criterio verificable | REQ | Prueba |
|---|---|---|---|
| CA-1 | Arrastrar, pegar o seleccionar un PNG/JPG/WEBP inicia la conversión | 1 | `image-dropzone.stories.tsx` (`play`) |
| CA-2 | Formato inválido, >10 MB, >40 MP y archivo dañado muestran su mensaje | 1 | `api/tests/integration/routes/ocr.test.ts`, `front-ocr/tests/unit/{utils,store}` |
| CA-3 | Una imagen rotada por EXIF se lee derecha | 2 | `api/tests/integration/engines/imageProcessor.test.ts` |
| CA-4 | Texto en español (tildes, ñ) e inglés se extrae | 3 | `api/tests/integration/engines/ocrEngine.test.ts` |
| CA-5 | La limpieza cumple `ocr-functional.md` §4.4 sin alterar palabras | 4 | `api/tests/unit/utils/cleanText.test.ts` |
| CA-6 | «Copiar texto» copia exactamente el texto y confirma; informa si falla | 5 | `front-ocr/tests/unit/functional/OcrConverter.test.tsx` |
| CA-7 | 1500×1000 → 1.944; 3840×2160 → 2576×1449 y 4.784; casos del nivel estándar | 6 | `api/tests/unit/utils/tokens.test.ts` |
| CA-8 | Las tres cifras dicen «estimado» | 6 | `token-savings.stories.tsx` |
| CA-9 | Ahorro ≤ 0 % advierte; sin texto no calcula ahorro ni permite copiar | 6 | `tests/unit/services/ocr.test.ts`; historias de `token-savings` y `ocr-result` |
| CA-10 | Convierte con la red bloqueada | 7 | `ocrEngine.test.ts` con red bloqueada + prueba manual |
| CA-11 | Ni texto ni nombre de archivo en logs; nada en disco | 7 | `ocr.test.ts` (logger espiado) + revisión |
| CA-12 | `typecheck`, `lint`, `test` (≥ 70 %), `build` pasan | todos | comandos |
| CA-13 | Textos en español, código en inglés | todos | revisión |
| CA-14 | `api` arranca sin PostgreSQL; sin `pg` ni migraciones | 8 | prueba de `/health` + `package.json` |

## Cambios por capa

### Base de datos
Ninguno.

### API (`api/`, nueva)
| Endpoint | Método | Roles | Errores |
|---|---|---|---|
| `/api/v1/ocr/convert` | POST | sin autenticación (DV-02) | 400, 413, 429, 500, 503 (`ocr-api.md` §3.1) |
| `/health` | GET | sin autenticación | 503 |

Archivos: los de `ocr-api.md` §5.

### Frontend (`front-ocr/`, nuevo)
Rutas `/` y `/convert`. Interface, service, store, hook, `OcrConverter`, page, layout, Sidebar, utils y tests, según `ocr-front.md` §3 a §5.

### Sistema de diseño
Atoms `button`, `card`, `alert`, `textarea`, `spinner`, `logo` · molecule `stat-card` · organisms `image-dropzone`, `token-savings`, `ocr-result`, `app-sidebar` · template `app-shell` · historias de page `ocr` · fixtures.

### Raíz
`.gitignore`, `README.md` (cómo ejecutar), `AGENTS.md` (mapa).

## Contratos a sincronizar
- `api/src/interfaces/ocr.ts` ↔ `front-ocr/src/store/interfaces/ocr.interface.ts`
- `api/src/interfaces/response.ts` ↔ `response.interface.ts`

## Orden de trabajo
| # | Bloque | Commit |
|---|---|---|
| 0 | Rama `feature/OCR-001-mvp`; estándares, specs y plan | `OCR-001: docs — estándares, specs y plan` |
| 1 | API: base de la guía y utils puras con sus pruebas | `OCR-001: api — base y utilidades` |
| 2 | API: engines, service, ruta, Docker y pruebas | `OCR-001: api — conversión OCR` |
| 3 | Front: proyecto, tokens, atoms → template, historias | `OCR-001: ui — sistema de diseño` |
| 4 | Front: interface → page, pruebas, Docker | `OCR-001: front — conversión` |
| 5 | Prueba de punta a punta, imágenes de muestra, medición de ahorro y tiempos | `OCR-001: calidad — verificación` |
| 6 | Revisión independiente (`revisor`) e `informe.md` | `OCR-001: docs — informe` |

Las pruebas de cada criterio se escriben antes que el código. Skills: `crear-entidad-api`, `crear-entidad-front`, `componente-ui`, adaptadas a las desviaciones aprobadas.

## Verificación
- `api`: `yarn typecheck`, `yarn test`, `yarn test:coverage`, `yarn build`, `docker build`.
- `front-ocr`: `yarn typecheck`, `yarn lint`, `yarn test`, `yarn test:coverage`, `yarn build`, `yarn build-storybook`, `docker build`.
- Raíz: `node scripts/check-standards.mjs` con 0 errores.
- Manual en navegador: pegar una captura, ver texto y cifras, copiar; repetir sin internet.

## Riesgos
- TypeScript 7.0.2 (`latest`) rompe `ts-node-dev`, la herramienta de la guía: ver DV-11.
- Precisión del OCR sin medir en capturas reales, fondo oscuro o texto pequeño. El ahorro de 60–90 % se medirá, no se garantiza.
- `multer`, Storybook 10 con Next.js 16.5 y las pruebas en Chromium (requieren descargar Playwright) no están probados.
- Instalar dependencias requiere internet; la ejecución no.

## Fuera de alcance
Modelo de visión (V2), modo automático, PDF y carpetas (V3), Word/Excel y otros formatos (RQ-12), historial, login, despliegue, push y PR.

## Contradicciones detectadas (documentos vs código)
- No hay código. Las del requerimiento con las guías están en `desviaciones.md`.

## Preguntas abiertas
| # | Pregunta | Propuesta |
|---|---|---|
| Q-1 (DV-11) | ¿Se fija TypeScript en 6.0.3 en `api`? Probado: `ts-node-dev` falla con 7.0.2 y funciona con 6.0.3 | Sí. En `front-ocr` se usa la versión que instale `create-next-app` |
| Q-2 | ¿La carpeta `_doc/` entra en el repositorio? Ya está copiada en la raíz | No: queda sin versionar y no se borra |

Storybook se instala en la versión 10 (la de la guía), aunque ya existe la 11.

## Acción manual tuya (el agente no puede editar este archivo)
Cuando existan los proyectos, en `.claude/quality-gate.json` → `commands`, agregar:
```json
{ "name": "API · tipos", "run": "yarn --cwd api typecheck", "timeoutSec": 180 },
{ "name": "API · tests", "run": "yarn --cwd api test", "timeoutSec": 600 },
{ "name": "Front · tipos", "run": "yarn --cwd front-ocr typecheck", "timeoutSec": 180 },
{ "name": "Front · lint", "run": "yarn --cwd front-ocr lint", "timeoutSec": 300 },
{ "name": "Front · tests unitarios", "run": "yarn --cwd front-ocr test:unit", "timeoutSec": 600 }
```

## Desviaciones aprobadas durante la implementación

Aprobadas el 2026-12-02 (detalle en `desviaciones.md`): DV-12 (dependencias), DV-13 (página 404), DV-14 (carga de `js-tiktoken`) y DV-15 (configuración).

Corrección del motor de OCR, aprobada el mismo día: los datos de idioma se comprueban antes de cargar el motor y la carga tiene un límite propio (`config.ocr.loadTimeoutMs`, 60 s).
