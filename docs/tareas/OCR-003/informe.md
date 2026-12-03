# Informe — OCR-003 — Estética, usabilidad y mini IA

Estado final: **BLOQUEADA** según la regla de `desarrollar-tarea`: la segunda revisión encontró un hallazgo crítico y uno importante. Ambos están corregidos y probados, pero **esas últimas correcciones no tienen revisión independiente**. Decide tú si las revisas, pides una tercera revisión o integras.
Rama: `feature/OCR-003-ui` (desde `feature/OCR-002-mini-ia`; OCR-002 no estaba unida a `main` según las refs locales; `git fetch` falló por falta de acceso)
Plan: `docs/tareas/OCR-003/plan.md` (versión 1, aprobado 2026-12-03)

## Resumen
Pantalla rediseñada con pasos visibles, tres pestañas con explicación, carga y reintento, e imagen y resultado lado a lado en escritorio. Se corrigen los bloques ```` ```text ````, los `**` de la descripción, el aviso de OCR ilegible y el prompt de la mini IA. Sin cambios en contratos, stores ni services.

## Criterios de aceptación
| ID | Resultado | Evidencia |
|---|---|---|
| CA-1 pasos visibles | ✅ | `steps.stories.tsx`, `OcrConverter.test.tsx` |
| CA-2 pestañas vacías con explicación, aviso y botón | ✅ | `ai-version-panel.stories.tsx`, `OcrConverter.test.tsx` |
| CA-3 carga y apertura de la pestaña | ✅ | `OcrConverter.test.tsx` |
| CA-4 errores claros con reintento | ✅ | `OcrConverter.test.tsx`, historias de `image-dropzone` y `ai-version-panel` |
| CA-5 escritorio, 360 px, teclado | ✅ | `workspace.stories.tsx`, `tabs.stories.tsx`, `pages/ocr.stories.tsx` (móvil) y recorrido con Playwright a 360 y 1440 px: sin scroll horizontal ni errores de página |
| CA-6 sin bloques ```` ```text ```` | ✅ con un caso límite (ver Pendientes) | `aiText.test.ts`, `services/ai.test.ts` |
| CA-7 descripción con formato y copia limpia | ✅ | `markdown.test.ts`, `formatted-text.stories.tsx`, `OcrConverter.test.tsx` |
| CA-8 OCR ilegible | ✅ | `textQuality.test.ts`, `OcrConverter.test.tsx`, `token-savings.stories.tsx` |
| CA-9 prompt revisado | ⏳ efecto real sin comprobar | `minimaxAiClient.test.ts`; falta probar con MiniMax real |

### Sobre «yako»
La palabra no está en el prompt ni en el código revisado de la mini IA. Mi hipótesis, **no comprobada**, es que el modelo mezcla idiomas o inventa palabras al no fijarse la temperatura. Se fijó `temperature: 0.2` y el prompt ahora pide español estándar, sin palabras inventadas, con el texto visible citado entre comillas. Esto reduce la probabilidad, no la elimina. Si «yako» está escrito en la imagen, seguirá apareciendo, entre comillas.

## Commits
- `3ce5759` `OCR-003: docs — plan aprobado`
- `76dd808` `OCR-003: api — limpieza de bloques de código y prompts de la mini IA`
- `b51e94b` `OCR-003: ui — pasos, pestañas, panel de IA y diseño en dos columnas` (no compila por sí solo; va junto con el siguiente)
- `ee5ebf7` `OCR-003: front — reintentos, texto ilegible y descripción con formato`
- `3bc5064` `OCR-003: docs — specs v1.3 y criterios de aceptación`
- `870ab15` `OCR-003: calidad — correcciones de revisión independiente`
- `c4e4f9f` `OCR-003: calidad — ahorro con texto ilegible y reintento sin perder la IA`
- *(este commit)* `OCR-003: docs — informe de cierre`

## Archivos
| Capa | Archivos |
|---|---|
| API | `utils/aiText.ts` (nuevo), `engines/minimaxAiClient.ts`, `services/ai.ts` y sus pruebas |
| UI | Nuevos: `tabs`, `steps`, `formatted-text`, `ai-version-panel`, `workspace` (con historias). Modificados: `ocr-result`, `image-dropzone`, `token-savings`, `app-shell`, `globals.css`, `foundations.mdx`, fixtures y pages. Eliminado: `ai-actions` |
| Front | `utils/markdown.ts`, `utils/textQuality.ts` (nuevos), `OcrConverter.tsx` y pruebas |
| Docs | `ocr-front.md` y `ocr-functional.md` v1.3, plan e informe |

## Verificación ejecutada (sobre `c4e4f9f`)
| Comando | Proyecto | Resultado |
|---|---|---|
| `node scripts/check-standards.mjs` | raíz | 0 errores, 0 avisos |
| `yarn typecheck` | api, front | OK |
| `yarn lint` | front | OK |
| `yarn test:coverage` | api | 103 pruebas pasan; 96,26 % líneas, 86,95 % ramas |
| `yarn test` (unitarias e historias) | front | 145 pruebas pasan |
| `yarn test:coverage` | front | 96,4 % líneas, 92,43 % ramas |
| `yarn build` | api, front | OK, en una copia aislada |
| `yarn build-storybook` | front | OK, en la copia aislada |
| Recorrido en navegador, IA simulada, puertos 3100/3101 | copia aislada | OK; servidores de prueba detenidos |

## Revisión independiente
**Ronda 1 — `CAMBIOS REQUERIDOS`:** sin críticos; 3 importantes y varios menores. Corregido en `870ab15`:
- No se podía describir la imagen si el OCR fallaba (regresión).
- El limpiador de bloques rompía código anidado y colapsaba líneas en blanco.
- Tablas numéricas se marcaban como ilegibles.
- Menores: asteriscos y guiones bajos literales borrados, numeración y región de estado para lectores de pantalla, foco al desaparecer botones, «Elegir otra imagen», historias y pruebas faltantes.

**Ronda 2 — Veredicto tal cual: `CAMBIOS REQUERIDOS`.**
| Hallazgo | Resolución en `c4e4f9f` (sin nueva revisión) |
|---|---|
| Crítico: con OCR ilegible, la pestaña «Descripción» vacía mostraba el ahorro en verde | Corregido, con prueba |
| Importante: reintentar el OCR borraba la descripción y el consumo de IA | Corregido, con prueba |
| Menor: línea que empieza con triple comilla en línea se perdía | Corregido, con prueba |
| Menor: `x = a[0] + b[1];` marcado como ilegible | Corregido (umbral de letras y números de 0,5 a 0,4) |
| Menor: sin prueba de scroll horizontal en la pantalla móvil compuesta | Añadida |
| Menor: referencias a `ai-actions` en `ocr-front.md` | Corregidas |
| Menor: bloque `text`, prosa y bloque sin lenguaje al final se confunde con un solo envoltorio | **Pendiente**: ambiguo frente al caso anidado |
| Menor: `ocr-result` (organism) importa `ai-version-panel` (organism) | **Pendiente**: contradice el checklist de ui |
| Menor: atom `tabs` sin `cva` | **Pendiente**: no tiene variantes |
| Menor: tabla de CA añadida al plan después de aprobarlo | Para que la confirmes |

## Desviaciones del plan
- La tabla de criterios de aceptación se agregó al plan durante la implementación.
- El plan no preveía mostrar el panel de resultado cuando falla el OCR; se agregó para recuperar «Describir imagen».

## Pruebas existentes modificadas
- `OcrConverter.test.tsx`: los botones de IA se buscan dentro de su pestaña, las pestañas vacías ya no están deshabilitadas y la descripción se comprueba como región de texto (coincidencia parcial).
- Historias de `ocr-result` y `pages/ocr` adaptadas; las de `ai-actions` pasaron a `ai-version-panel`.
- `ai.test.ts` y `minimaxAiClient.test.ts`: solo se ampliaron.

## Producción y archivos de entorno
- No reinicié pm2, no toqué Nginx y no hice builds en esta carpeta: `api/dist` y `front-ocr/.next/standalone` conservan su fecha anterior a la tarea.
- No abrí ni edité ningún `.env`. Un primer intento de copia aislada arrastró al scratchpad `api/.env.bak-ocr002`, `api/.env.bak-dominios` y `front-ocr/.env.local.bak-dominios`; vi solo sus nombres y borré la copia. Están ignorados por git; conviene que los elimines si ya no los necesitas.

## Cómo probarlo sin tocar producción
Usa una copia aparte, en puertos libres:

```bash
cd /home/vboxuser/apps/imagenes-ocr-ia
git worktree add --detach ../ocr-prueba feature/OCR-003-ui

# Terminal 1: API con IA simulada
cd ../ocr-prueba/api && yarn install
NODE_ENV=development AI_MODE=mock API_PORT=3101 CORS_ALLOWED_ORIGINS=http://localhost:3100 yarn dev

# Terminal 2: front
cd /home/vboxuser/apps/ocr-prueba/front-ocr && yarn install
NEXT_PUBLIC_API_URL=http://localhost:3101/api/v1 yarn dev -p 3100
```
Abre `http://localhost:3100` (por SSH, reenvía los puertos 3100 y 3101).

**Con MiniMax real:** copia tú mismo tu `api/.env` a `../ocr-prueba/api/` y arranca la API con `AI_MODE=auto API_PORT=3101 CORS_ALLOWED_ORIGINS=http://localhost:3100 yarn dev`.

| Prueba | Qué esperar |
|---|---|
| Subir una imagen con texto | Pasos 1 y 2 completados; imagen y resultado juntos en pantalla ancha |
| Abrir «Mejorado» y «Descripción» | Explicación y botón; con IA real, aviso de envío externo |
| Mejorar texto (real) | Sin ```` ```text ```` |
| Describir imagen (real), varias veces | Sin `**`; «Copiar texto» pega texto limpio; busca palabras raras |
| Foto o textura sin texto | Aviso de ilegible y ahorro «no confiable» |
| Detener la API y subir una imagen; volver a iniciarla y «Reintentar» | Mensaje claro y recuperación |
| Ancho de 360 px y solo teclado | Sin scroll horizontal; foco visible; flechas entre pestañas |

Al terminar: `git worktree remove --force ../ocr-prueba`.

## Despliegue (lo ejecutas tú)
La carpeta principal quedó en `feature/OCR-003-ui`, así que **un build aquí despliega esta rama y reemplaza los archivos que sirve pm2**. Cuando decidas: `yarn build` en `api` y en `front-ocr` (con tu `NEXT_PUBLIC_API_URL` habitual), copia `public` y `.next/static` dentro de `.next/standalone` como en tu despliegue actual y reinicia `ocr-api` y `ocr-front` en pm2.

## Decisiones que necesitas tomar
1. Si aceptas las correcciones de la ronda 2 sin otra revisión.
2. Probar con MiniMax real, en especial las palabras raras.
3. Si quieres resolver los tres menores pendientes.
4. Push, PR y merge (OCR-002 debe unirse antes o junto con esta rama).
