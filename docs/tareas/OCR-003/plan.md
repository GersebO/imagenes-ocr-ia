# OCR-003 — Estética, usabilidad y mini IA

Estado: APROBADO · 2026-12-03 · versión 1
Rama: `feature/OCR-003-ui` (desde `feature/OCR-002-mini-ia`; `git fetch` falló por falta de acceso, se comprobó con las refs locales)
Documentos de entrada: prompt del usuario


## Contexto
La mini IA (OCR-002) ya funciona en modo real, pero la pantalla es una columna angosta (920 px), las pestañas sin contenido quedan apagadas sin explicar nada, los errores no ofrecen reintento, el texto mejorado llega entre ```` ```text ````, la descripción muestra `**` crudos y un OCR ilegible se presenta como un buen ahorro.

**Rama:** `feature/OCR-003-ui` desde `feature/OCR-002-mini-ia` (en las refs locales, OCR-002 no está unida a `main`). Commits por capa, sin push ni merge.

**Cuidado con producción:** pm2 sirve desde esta misma carpeta (`front-ocr/.next/standalone` y `api/dist`). Por eso **no haré builds aquí**: los correré en una copia en el scratchpad, sin `.env`. No toco pm2, Nginx ni `.env`.

## Cambios

### 1. API (correcciones de la mini IA)
- Nuevo `api/src/utils/aiText.ts`: quita las marcas ```` ``` ```` de bloques `text`/`txt`/`plaintext`/`markdown`/`md` (también sin cierre) y de un bloque sin lenguaje que envuelva toda la respuesta. Conserva el contenido y los bloques de código reales.
- `api/src/services/ai.ts`: aplicarlo en `improve` y `describe` antes de contar tokens. Si queda vacío, es fallo de IA (502).
- `api/src/engines/minimaxAiClient.ts` ("yako"): la palabra no está en el prompt actual; lo probable es mezcla de idiomas del modelo, porque no se fija temperatura. Cambios:
  - `temperature: 0.2` en ambas llamadas.
  - Prompt de descripción: solo español estándar, sin palabras inventadas ni de otros idiomas; el texto visible se cita literal entre comillas; lo dudoso se declara ilegible; formato limitado a párrafos, listas y negritas, sin tablas ni bloques de código.
  - Prompt de mejora: no envolver la respuesta en bloques de código.
- Los contratos jsonb/interfaces no cambian.

### 2. Front: utilidades puras
- `front-ocr/src/utils/markdown.ts`: parser propio y pequeño (títulos, párrafos, listas, negrita, cursiva, código) que produce una estructura de datos, más `toPlainText()`. Sin dependencias nuevas.
- `front-ocr/src/utils/textQuality.ts`: `isUnreadableText()`, según la proporción de letras y números y de "palabras plausibles". Tablas numéricas y textos cortos válidos no deben marcarse.

### 3. UI (atomic design, con historias y `play`)
- **Pasos visibles:** molecule `steps` (1 Subir imagen · 2 Extraer texto, automático al subir · 3 Mejorar o describir, opcional).
- **Pestañas:** atom `tabs` con `radix-ui` (ya instalado), navegable con flechas. Una vez hay OCR, las tres quedan habilitadas.
- **Pestaña "Mejorado" o "Descripción" vacía:** explicación, aviso de que el contenido sale a un servicio externo y botón "… (IA externa)". Muestra la carga ahí mismo y los errores con "Reintentar". Con resultado, ofrece "Volver a generar".
- `ai-actions` se reemplaza por este panel (organism `ai-version-panel`), conservando los avisos de IA deshabilitada o simulada.
- **Descripción con formato:** molecule `formatted-text` que renderiza elementos React, sin `dangerouslySetInnerHTML` ni enlaces ejecutables. "Copiar texto" copia la versión limpia. "OCR" y "Mejorado" siguen como texto copiable (Mejorado conserva Markdown).
- **OCR ilegible:** aviso, botón para ir a "Describir imagen" y ahorro en tono neutro marcado "no confiable" (`token-savings`, `stat-card`).
- **Diseño:** `app-shell` más ancho; desde unos 900 px de contenido, imagen a la izquierda (fija al desplazar) y resultado a la derecha; una columna hasta 360 px sin scroll horizontal. Solo container queries.
- **Accesibilidad:** más contraste en `muted-foreground` y en el anillo de foco (`globals.css`), enlace "Saltar al contenido" y foco visible en todos los controles.

### 4. Front: orquestación
- `OcrConverter.tsx`: pestañas, apertura de la pestaña del resultado al terminar, "Reintentar" para OCR e IA ("Elegir otra imagen" si el archivo fue rechazado), detección de ilegibilidad y copia limpia. Los stores y services no cambian.

## Pruebas
- **Nuevas:** `aiText`, `markdown` (incluye que `<script>` quede como texto), `textQuality`, y casos en `OcrConverter` e historias para pestañas vacías, reintento, ilegible y copia limpia.
- **Existentes que cambian (aprobar el plan lo autoriza; el hook igual puede pedir confirmación):**
  - `OcrConverter.test.tsx`: pestañas ya no deshabilitadas, botones de IA dentro de cada pestaña y descripción que ya no es un `textbox`.
  - Historias de `ocr-result` y `pages/ocr`; las de `ai-actions` se trasladan al nuevo panel.
  - `minimaxAiClient.test.ts` solo se amplía.
  - Las aserciones se adaptan, sin quitar cobertura.

## Documentos
`docs/tareas/OCR-003/{plan,informe}.md`; `docs/specs/ocr-front.md` y `ocr-functional.md` pasan a v1.3 (pantalla, mensajes nuevos y reglas anteriores). Aprobar este plan aprueba esos cambios.

## Verificación
- `node scripts/check-standards.mjs` con 0 errores.
- API: `yarn typecheck`, `yarn test`. Front: `yarn typecheck`, `yarn lint`, `yarn test` (incluye historias en Chromium).
- `yarn build` de api y front y `yarn build-storybook` en la copia del scratchpad.
- Revisión visual con Playwright a 360 px y 1440 px, con IA simulada en puertos alternativos, comprobando que no haya scroll horizontal.
- Revisión independiente con el subagente `revisor` (lo exige la skill `desarrollar-tarea`).
- El informe explicará cómo probar sin tocar pm2 y los pasos para desplegar, que ejecutas tú.

**No verificable por mí:** el efecto del nuevo prompt contra MiniMax real, porque no uso tu clave. Queda como prueba manual tuya.

## Criterios de aceptación
Tabla añadida durante la implementación para la revisión: resume el pedido y el plan aprobado, sin cambiar el alcance.

| ID | Criterio verificable | Prueba |
|---|---|---|
| CA-1 | Se ven los pasos subir, extraer y mejorar/describir | `steps.stories.tsx` |
| CA-2 | Pestañas de IA vacías explican y ofrecen generar, con aviso de servicio externo | `ai-version-panel.stories.tsx`, `OcrConverter.test.tsx` |
| CA-3 | Hay carga mientras la IA trabaja y al terminar se abre la pestaña | `OcrConverter.test.tsx` |
| CA-4 | Errores claros con «Reintentar» (OCR e IA) | `OcrConverter.test.tsx`, historias de `image-dropzone` y `ai-version-panel` |
| CA-5 | Imagen y resultado lado a lado en escritorio; sin scroll horizontal a 360 px; usable con teclado | `workspace.stories.tsx`, `tabs.stories.tsx`, recorrido manual con Playwright |
| CA-6 | La respuesta de la IA llega sin bloques ```` ```text ```` | `api/tests/unit/utils/aiText.test.ts`, `services/ai.test.ts` |
| CA-7 | Descripción con formato, sin inyectar HTML; copia limpia | `markdown.test.ts`, `formatted-text.stories.tsx`, `OcrConverter.test.tsx` |
| CA-8 | OCR ilegible: aviso, sugerencia de describir y ahorro no destacado | `textQuality.test.ts`, `OcrConverter.test.tsx`, `token-savings.stories.tsx` |
| CA-9 | Prompt revisado: español estándar y temperatura baja (efecto real: prueba manual) | `minimaxAiClient.test.ts` |

## Desviaciones aprobadas durante la implementación
- (vacío al inicio)
