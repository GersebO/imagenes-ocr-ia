# Requerimiento: OCR para ahorrar tokens

> **Versión:** 1.2 (consolidada: reemplaza a la v1.0 y a la adenda v1.1) · 2026-12-03 · Estado: **borrador** (los puntos de §12 no bloquean)
> **Deriva de:** propuesta «OCR para ahorrar tokens» (PDF), requerimiento v1.0, adenda v1.1 y lo definido el 2026-12-03 (API key de MiniMax y modelo `MiniMax-M3.1-Flash`).
> **Siguiente documento:** actualizar las specs de `docs/specs/` a v1.2.
> **Normas:** `db-guide.md` v5.0, `api-guide.md` v5.0, `frontend-guide.md` v2.2. Donde difieran, mandan las v5.0.

---

## 1. Problema

Una imagen cuesta bastante más tokens que su texto. Según la propuesta, el cálculo aproximado de una imagen es **ancho × alto ÷ 750**. Ejemplo: una captura de 1500 × 1000 px son ≈ 2.000 tokens; una página de texto equivalente son ≈ 600 tokens.

## 2. Objetivo

Una aplicación local que **convierte imágenes en texto antes de enviarlas a Claude** y muestra cuántos tokens se ahorran. El texto sale de un **OCR local** y, de forma opcional, de una **mini IA** que ordena el texto y describe lo que el OCR no puede leer (gráficos, fotos y diagramas).

Resultado esperado según la propuesta: **60 a 90 % menos tokens** en documentos y capturas con texto. En gráficos y fotos el ahorro es menor, porque la descripción pierde algo de detalle. Es una estimación que hay que validar con la app.

## 3. Alcance por etapas

| Etapa | Incluye |
|---|---|
| **MVP** | Pegar una imagen, aplicar OCR, copiar el texto y ver el ahorro de tokens |
| **Versión 2** | Mini IA: mejorar el texto del OCR y describir gráficos, fotos y diagramas |
| **Versión 3** | Modo automático (elige entre OCR, descripción o ambos); suma PDFs y carpetas |

**No incluye:**
- Enviar el texto a Claude (supuesto): la app solo prepara el texto y el usuario lo copia.
- Crear microservicios ahora: OCR e IA viven dentro de `api` y quedan preparados para separarse después (RQ-19).

## 4. Flujo

| Paso | Qué ocurre |
|---|---|
| 1. Entrada | Arrastrar o pegar la imagen |
| 2. Preparar | Reducir y ordenar la imagen |
| 3. Convertir | OCR si hay texto; descripción con la mini IA si es un gráfico o una foto |
| 4. Limpiar | Dejar el texto ordenado; opcionalmente, mejorarlo con la mini IA |
| 5. Salida | Copiar el texto y ver el ahorro de tokens (y lo que gastó la IA) |

## 5. Modo automático (Versión 3)

La app primero mide cuánto texto tiene la imagen:

| Caso | Qué hace | Efecto |
|---|---|---|
| Mucho texto | OCR a Markdown | El mayor ahorro de tokens |
| Poco texto | Descripción con la mini IA | Gráficos, fotos y diagramas pasan a texto |
| Mixto | OCR + descripción | Ambos resultados se juntan en un solo texto |

## 6. Requisitos

| # | Requisito | Etapa |
|---|---|---|
| **RQ-01** | Cargar una imagen arrastrándola o pegándola desde el portapapeles | MVP |
| **RQ-02** | Preparar la imagen (reducir y ordenar) antes de convertirla | MVP |
| **RQ-03** | Extraer el texto de la imagen con OCR local | MVP |
| **RQ-04** | Limpiar el texto resultante para dejarlo ordenado | MVP |
| **RQ-05** | Copiar el texto al portapapeles | MVP |
| **RQ-06** | Mostrar los tokens antes (imagen: ancho × alto ÷ 750) y después (texto, estimado) y el porcentaje de ahorro | MVP |
| **RQ-08** | Modo automático: medir la cantidad de texto y elegir OCR, descripción o ambos | V3 |
| **RQ-09** | Aceptar PDFs como entrada | V3 |
| **RQ-10** | Aceptar carpetas con varias imágenes o PDFs | V3 |
| **RQ-11** | **Privacidad:** el OCR es local. La mini IA es un servicio externo, así que lo que se le envía (texto o imagen) **sale del equipo** y el usuario puede ver cuándo se usó. La app **no guarda ni registra** imágenes ni texto: los logs solo llevan datos técnicos (duración, tokens, código de estado) | Todas |
| **RQ-12** | **Mejorar el texto con IA:** a partir del texto del OCR, devolverlo ordenado en Markdown y con los errores evidentes de lectura corregidos, **sin agregar ni quitar contenido** | V2 |
| **RQ-13** | **Describir la imagen con IA:** para gráficos, fotos y diagramas, devolver una descripción en texto | V2 |
| **RQ-14** | **La IA es opcional:** sin clave configurada, la app funciona completa como en el MVP (OCR, copiar, ahorro de tokens) y los controles de IA aparecen deshabilitados con un aviso | V2 |
| **RQ-15** | **Acceso con API key:** el backend se autentica ante MiniMax con una **API key** y usa el modelo **`MiniMax-M3.1-Flash`**. La clave, el modelo y la URL base se leen de variables de entorno **del backend**. La clave nunca llega al navegador, a las respuestas de la API, a los logs, al repositorio ni a la imagen de Docker | V2 |
| **RQ-16** | **Consumo de la IA a la vista:** mostrar por separado los tokens que gastó la mini IA (los informa la respuesta del servicio), junto al ahorro, para que se vea el ahorro real | V2 |
| **RQ-17** | **Tolerancia a fallas:** si el servicio de IA falla o demora, el usuario conserva el resultado del OCR, ve un mensaje claro y la app no se bloquea | V2 |
| **RQ-18** | **Protección del gasto:** límite de tamaño de lo que se envía y límite de solicitudes de IA por minuto (valores en P-12) | V2 |
| **RQ-19** | **Preparado para evolucionar:** OCR e IA se acceden desde `api` a través de interfaces propias (`OcrEngine`, `AiClient`). Hoy tienen una implementación interna; después se pueden mover a microservicios (`api-ocr`, `api-ai`) **sin cambiar los endpoints, los contratos ni el front** | Todas |
| **RQ-20** | **Otros tipos de archivo (futuro):** admitir además Word, Excel, PDF y la mayoría de los tipos de archivo (requiere su propia spec: Word y Excel usan extracción directa, no OCR) | Posterior a V3 |

> No existe RQ-07: la descripción de imágenes pasó a RQ-13.

## 7. Decisiones tomadas

| # | Decisión |
|---|---|
| **DE-1** | La mini IA hace **ambas** funciones: mejorar el texto y describir imágenes |
| **DE-2** | Modelo: **`MiniMax-M3.1-Flash`**. Acceso mediante **API key** |
| **DE-3** | Se permite que información salga del equipo hacia el servicio de IA |
| **DE-4** | La clave la entrega Claudio por un canal seguro. **No se escribe en este archivo, en las specs ni en el repositorio** |
| **DE-5** | OCR e IA se hacen como **llamadas dentro de `api`** y no como microservicios. La separación queda como mejora futura, y RQ-19 la deja preparada. El costo ahora es mínimo (dos interfaces) y evita reescribir después |
| **DE-6** | El plan de uso y los límites del servicio los define Claudio. Mientras tanto se construye con un cliente simulado |

## 8. Stack

| Capa | Decisión |
|---|---|
| Interfaz | `front-ocr` con Next.js, TypeScript, Zustand, Axios, Tailwind y shadcn/ui (`frontend-guide.md`) |
| Backend | `api` con Node.js, Express 5 y TypeScript (`api-guide.md`) |
| OCR, imagen y tokens | Candidatas en Node, a verificar su viabilidad y versión (api-guide §1.7): `tesseract.js`, `sharp`, `pdfjs-dist`, `js-tiktoken` |
| Mini IA | `MiniMax-M3.1-Flash`, llamado desde el backend. MiniMax ofrece un endpoint compatible con Anthropic (el que recomienda) en `https://api.minimax.io/anthropic` y otro compatible con OpenAI en `https://api.minimax.io/v1`. La autenticación es `Authorization: Bearer <clave>`. **Verificar en la documentación vigente** |

**Variables de entorno del backend** (nombres propuestos; sin valores en `.env.example`):

| Variable | Contenido |
|---|---|
| `MINIMAX_API_KEY` | La API key. Opcional: sin ella, la IA queda desactivada (RQ-14) |
| `MINIMAX_MODEL` | Por defecto `MiniMax-M3.1-Flash` |
| `MINIMAX_BASE_URL` | Por defecto el endpoint compatible con Anthropic de arriba |

Si el backend en Node no alcanza para algún motor de OCR, se permite un microservicio interno en Python. Se registra en `desviaciones.md`.

## 9. Lo que las guías no cubren (la IA debe resolverlo y registrarlo en `desviaciones.md`)

- **Subida de archivos.** La guía fija `express.json({ limit: '100kb' })` y no define multipart. Proponer subida en `api` o un microservicio de archivos.
- **Operaciones sin base de datos.** La guía asume que todo pasa por funciones de BD (DB-1). Definir qué hacen `model` y `query` cuando el trabajo lo hace un motor de OCR o la IA.
- **Servicio de IA externo.** La guía solo prevé microservicios internos llamados con `X-API-Key` (API-6, API-31). Definir dónde vive la integración y cómo se llama.
- **Timeout.** `callService` tiene 10 s (API-31); la descripción de imágenes puede tardar más. Decidir el tiempo máximo y si la respuesta es síncrona.
- **Clave opcional.** En `config.ts` las variables requeridas detienen el arranque si faltan (API-19). La clave debe ser **opcional** (RQ-14).
- **Secreto de terceros en logs.** Agregar la clave y los encabezados de autorización al `redact` del logger (API-20).
- **Envío de imágenes al servicio.** Definir el formato de envío (por ejemplo, en base64) y el tamaño máximo. Verificar en la documentación vigente.
- **Sesión y permisos.** Decidir si la herramienta va sin login o con `api-auth` (P-3).
- **Versiones y modelos.** Verificar el nombre del modelo y las versiones vigentes antes de usarlos. No asumirlos de memoria.

## 10. Criterios de aceptación

**MVP**
- [ ] Pego una captura con texto y obtengo el texto extraído.
- [ ] Veo los tokens estimados antes y después, y el porcentaje de ahorro, marcados como estimación.
- [ ] El botón de copiar deja el texto en el portapapeles.

**Mini IA**
- [ ] **Sin clave**, la app se comporta igual que el MVP y los controles de IA están deshabilitados con un aviso.
- [ ] **Con clave**, «Mejorar texto» devuelve el texto en Markdown sin agregar ni quitar contenido.
- [ ] **Con clave**, «Describir imagen» devuelve una descripción en texto.
- [ ] Se ven los tokens que gastó la IA, separados del ahorro.
- [ ] La clave **no aparece** en el bundle del front, en las respuestas de la API, en los logs, en el repositorio ni en la imagen de Docker.
- [ ] Si el servicio de IA falla, el usuario conserva el texto del OCR y ve un mensaje claro.
- [ ] OCR e IA están detrás de las interfaces `OcrEngine` y `AiClient`; el resto del código no depende de las implementaciones.

**Generales**
- [ ] Las pruebas usan un **cliente de IA simulado**: no hacen llamadas reales ni necesitan la clave.
- [ ] `typecheck`, `lint`, `test` (cobertura ≥ 70 %), `build` y `node scripts/check-standards.mjs` pasan en front y backend.
- [ ] Los textos que ve el usuario están en español y el código en inglés.
- [ ] El README refleja que, con la IA activa, la información sale del equipo, y documenta las variables nuevas.

## 11. Cambios

| Versión | Cambio |
|---|---|
| v1.0 → v1.1 | Se suma la mini IA (RQ-12 a RQ-18). RQ-11 pasa de «nada sale del equipo» a «el OCR es local, la IA es externa». La «Versión 2» (descripciones) se resuelve con el servicio de IA y no con un modelo local |
| v1.1 → v1.2 | Se consolida en un solo documento. Se fija el acceso con API key y el modelo `MiniMax-M3.1-Flash` (RQ-15, DE-2). Se suma RQ-19 y DE-5 (preparado para microservicios, sin crearlos). Se suma RQ-20 (soporte futuro de Word, Excel, PDF y otros formatos, antes anotado como RQ-12 en la spec funcional v1.0). Se cierra P-7 (modelo de visión) |

## 12. Puntos abiertos (no bloquean)

| # | Punto | Propuesta por defecto |
|---|---|---|
| **P-1** | Idiomas del OCR | Español e inglés [por confirmar] |
| **P-2** | Tamaño máximo de imagen o PDF | 10 MB [por confirmar] |
| **P-3** | Usuarios y login | Sin login, un usuario local |
| **P-4** | Historial de conversiones (requeriría BD) | No; evaluar en V3 |
| **P-5** | Cómo estimar los tokens del texto | `js-tiktoken` como aproximación, rotulada «estimado» (no es el tokenizador exacto de Claude) |
| **P-6** | Umbral de «mucho», «poco» y «mixto» texto | Calibrar con imágenes de muestra en V3 |
| **P-8** | Plan de uso, límites y URL base (global o China) del servicio | Los entrega Claudio. Mientras tanto, variables de entorno y un cliente simulado |
| **P-9** | Tamaño máximo de imagen para describir | Según el modelo [por confirmar] |
| **P-10** | Idioma de la descripción y del texto mejorado | Español [por confirmar] |
| **P-11** | ¿La mejora se aplica sola tras el OCR o con un botón? | Botón explícito, para controlar el gasto |
| **P-12** | Límite de solicitudes de IA por minuto y tamaño máximo enviado | [por confirmar] según el plan |
| **P-13** | Dónde se muestra el consumo de tokens de la IA | Junto al resultado, en el panel de ahorro |
| **P-14** | Nombre exacto del modelo: algunos ejemplos de la documentación de MiniMax usan `MiniMax-M3.1-Flash-Preview` y la lista de modelos muestra `MiniMax-M3.1-Flash` | Usar `MiniMax-M3.1-Flash` y confirmar con una llamada de prueba cuando llegue la clave |
| **P-15** | Cuándo separar OCR e IA en microservicios | Cuando el OCR afecte el rendimiento de `api`, se necesite Python, o otro proyecto los reutilice |
