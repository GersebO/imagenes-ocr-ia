# Requerimiento: OCR para ahorrar tokens

> **Versión:** 1.0 · 2026-12-02 · Estado: **borrador** (los puntos de §11 no bloquean)
> **Deriva de:** propuesta «OCR para ahorrar tokens» (PDF, 8 láminas).
> **Siguiente documento:** `ocr-functional.md` → `ocr-db.md` → `ocr-api.md`.
> **Normas:** `db-guide.md` , `api-guide.md` , `frontend-guide.md`.

---

## 1. Problema

Una imagen cuesta bastante más tokens que su texto. Según la propuesta, el cálculo aproximado de una imagen es **ancho × alto ÷ 750**. Ejemplo: una captura de 1500 × 1000 px son ≈ 2.000 tokens; una página de texto equivalente son ≈ 600 tokens.

## 2. Objetivo

Una aplicación que **convierte imágenes en texto, con OCR y descripciones, antes de enviarlas a Claude**, y muestra cuántos tokens se ahorran.

Resultado esperado según la propuesta: **60 a 90 % menos tokens** en documentos y capturas con texto. En gráficos y fotos el ahorro es menor, porque la descripción pierde algo de detalle. Es una estimación que hay que validar con la app.

## 3. Alcance por etapas

| Etapa | Incluye |
|---|---|
| **MVP** (1–2 días, según la propuesta) | Pegar una imagen, aplicar OCR, copiar el texto y ver el ahorro de tokens |
| **Versión 2** | Modelo de visión para describir gráficos, fotos y diagramas |
| **Versión 3** | Modo automático (elige entre OCR y descripción); suma PDFs y carpetas |

**No incluye** (supuesto): enviar el texto a Claude. La app solo prepara el texto y el usuario lo copia.

## 4. Flujo

| Paso | Qué ocurre |
|---|---|
| 1. Entrada | Arrastrar o pegar la imagen |
| 2. Preparar | Reducir y ordenar la imagen |
| 3. Convertir | OCR si hay texto; descripción si es un gráfico o una foto |
| 4. Limpiar | Dejar el texto ordenado |
| 5. Salida | Copiar el texto y ver el ahorro de tokens |

## 5. Modo automático (Versión 3)

La app primero mide cuánto texto tiene la imagen:

| Caso | Qué hace | Efecto |
|---|---|---|
| Mucho texto | OCR a Markdown | El mayor ahorro de tokens |
| Poco texto | Descripción con modelo de visión | Gráficos, fotos y diagramas pasan a texto |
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
| **RQ-07** | Describir en texto gráficos, fotos y diagramas con un modelo de visión | V2 |
| **RQ-08** | Modo automático: medir la cantidad de texto y elegir OCR, descripción o ambos | V3 |
| **RQ-09** | Aceptar PDFs como entrada | V3 |
| **RQ-10** | Aceptar carpetas con varias imágenes o PDFs | V3 |
| **RQ-11** | Privacidad: los modelos corren locales y las imágenes no salen del equipo | Todas |

## 7. Herramientas de la propuesta (referencia)

| Herramienta | Para qué sirve | Costo | Ejemplos |
|---|---|---|---|
| OCR | Imágenes con texto | Gratis, local | Tesseract, PaddleOCR |
| Modelo de visión | Describe gráficos, fotos y diagramas en texto | Gratis local o de pago | Florence-2, Qwen-VL |

La propuesta original usa Python: Pillow y OpenCV (preparar la imagen), PyMuPDF (PDFs), tiktoken (estimar tokens) y Streamlit o PyQt (interfaz).

## 8. Decisión de estándar (cambia respecto de la propuesta)

| Capa | Propuesta original | Este requerimiento |
|---|---|---|
| Interfaz | Streamlit o PyQt | `front-ocr` con **Next.js, TypeScript, Zustand, Axios, Tailwind y shadcn/ui** (`frontend-guide.md`) |
| Backend | Python | `api` con **Node.js, Express 5 y TypeScript** (`api-guide.md`), **si es posible** |
| Motores de OCR, imagen y tokens | Tesseract/PaddleOCR, Pillow/OpenCV, PyMuPDF, tiktoken | Candidatas en Node, **a verificar su viabilidad y versión** (api-guide §1.7): `tesseract.js`, `sharp`, `pdfjs-dist`, `js-tiktoken` |
| Modelo de visión (V2) | Florence-2 o Qwen-VL en Python | Local: Ollama, o un microservicio interno `api-ocr` llamado por `api` con `X-API-Key` (API-6). Se decide en la spec |

**Si el backend en Node no alcanza** para algún motor, se permite un microservicio interno en Python. Se registra en `DESVIACIONES.md`.

**Precedencia de normas:** donde `frontend-guide.md` (v2.2) difiera de `api-guide.md` y `db-guide.md` (v5.0), mandan estas últimas (contratos Zod sincronizados, rutas `deleteById`, sesión por módulo con `api-auth`). Todo lo que no calce se anota en `DESVIACIONES.md`.

## 9. Lo que las guías no cubren (la IA debe resolverlo y registrarlo)

- **Subida de archivos.** La guía fija `express.json({ limit: '100kb' })` y no define multipart. Proponer subida en `api` o un microservicio de archivos.
- **Operaciones sin base de datos.** La guía asume que todo pasa por funciones de BD (DB-1). Definir qué hacen `model` y `query` cuando el trabajo lo hace un motor de OCR.
- **Trabajo lento.** `callService` tiene un timeout de 10 s (API-31), que puede no alcanzar para el modelo de visión. Decidir respuesta síncrona o por tareas.
- **Sesión y permisos.** Decidir si la herramienta va sin login o con `api-auth` (ver P-3).

## 10. Criterios de aceptación (MVP)

- [ ] Pego una captura con texto y obtengo el texto extraído.
- [ ] Veo los tokens estimados antes y después, y el porcentaje de ahorro, marcados como estimación.
- [ ] El botón de copiar deja el texto en el portapapeles.
- [ ] Ninguna imagen se envía a servicios externos (RQ-11).
- [ ] `typecheck`, `lint`, `test` (cobertura ≥ 70 %) y `build` pasan en front y backend.
- [ ] Los textos que ve el usuario están en español y el código en inglés.

## 11. Puntos abiertos (no bloquean)

| # | Punto | Propuesta por defecto |
|---|---|---|
| **P-1** | Idiomas del OCR | Español e inglés [por confirmar] |
| **P-2** | Tamaño máximo de imagen o PDF | 10 MB [por confirmar] |
| **P-3** | Usuarios y login | MVP sin login, un usuario local |
| **P-4** | Historial de conversiones (requeriría BD) | No en el MVP; evaluar en V3 |
| **P-5** | Cómo estimar los tokens del texto | `js-tiktoken` como aproximación, rotulada «estimado» (no es el tokenizador exacto de Claude) |
| **P-6** | Umbral de «mucho», «poco» y «mixto» texto | Calibrar con imágenes de muestra en V3 |
| **P-7** | Modelo de visión (Florence-2 o Qwen-VL; local o de pago) | Local primero, como recomienda la propuesta |
