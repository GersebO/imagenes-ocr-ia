# Spec funcional — OCR para ahorrar tokens (OCR-001)

> **Versión:** 1.0 · 2026-12-02 · Estado: **APROBADO** · 2026-12-02 (incluye supuestos S-1 a S-3)
> **Deriva de:** `requerimiento-ocr-tokens.md` v1.0.
> **Siguiente documento:** `ocr-db.md` → `ocr-api.md` + `ocr-front.md`.
> **Desviaciones:** `desviaciones.md`.

---

## 1. Objetivo
Convertir una imagen en texto con OCR local, para copiarlo y enviarlo a Claude en lugar de la imagen, mostrando cuántos tokens se ahorran.

## 2. Alcance

### 2.1 MVP
RQ-01 a RQ-06 y RQ-11. Un usuario local, sin login, sin historial. Una imagen por vez.

**Fuera del MVP:** enviar el texto a Claude, descripción de gráficos y fotos, modo automático, otros tipos de archivo, historial, usuarios.

### 2.2 Después del MVP (solo anotado, no se diseña ahora)
| Etapa | Requisito |
|---|---|
| V2 | RQ-07: descripción de gráficos, fotos y diagramas con modelo de visión |
| V3 | RQ-08: modo automático · RQ-09: PDF · RQ-10: carpetas |
| Posterior a la aprobación del MVP | **RQ-12 (nuevo, pedido el 2026-12-02):** admitir además Word, Excel, PDF y la mayoría de los tipos de archivo |

> RQ-12 requiere su propia spec: Word y Excel ya contienen texto, así que no pasan por OCR sino por extracción directa, y cada formato exige librerías nuevas. También habrá que definir la prioridad de PDF respecto de V3.

## 3. Usuario y flujo
Pantalla única, **«Convertir imagen»**.

| Paso | Usuario | Sistema |
|---|---|---|
| 1 | Arrastra una imagen, la pega (Ctrl+V) o la elige con un botón | Valida formato y tamaño; muestra vista previa y nombre |
| 2 | — | Inicia la conversión automáticamente y muestra «Convirtiendo imagen…» |
| 3 | — | Prepara la imagen, aplica OCR y limpia el texto |
| 4 | Revisa el resultado | Muestra el texto y el resumen de tokens |
| 5 | Pulsa «Copiar texto» | Copia al portapapeles y confirma «Texto copiado» |
| 6 | Carga otra imagen | Reemplaza el resultado anterior |

> El botón de elegir archivo se agrega por accesibilidad (quien usa solo teclado no puede arrastrar).

## 4. Reglas funcionales

### 4.1 Entrada (RQ-01)
| Regla | Valor |
|---|---|
| Formatos | PNG, JPG/JPEG, WEBP. Se valida el contenido, no solo la extensión |
| Tamaño máximo | 10 MB (P-2) |
| Dimensiones máximas | 40 megapíxeles (supuesto S-1) |
| Cantidad | Una. Si llegan varias, se usa la primera imagen válida y se avisa |
| Pegado sin imagen | Se informa; no se borra el resultado actual |
| Durante una conversión | No se aceptan nuevas imágenes |

### 4.2 Preparación (RQ-02)
Sobre una copia en memoria: corregir la orientación, pasar a escala de grises, mejorar el contraste y reducir las imágenes que excedan el tamaño útil para el OCR (supuesto S-2). El cálculo de tokens usa las dimensiones de la imagen **original**.

### 4.3 OCR (RQ-03)
Local, en español e inglés a la vez, sin selector (P-1).

### 4.4 Limpieza (RQ-04)
- Quitar espacios al inicio y al final del texto y al final de cada línea.
- Reducir espacios repetidos dentro de una línea a uno.
- Reducir varias líneas vacías seguidas a una.
- Unificar saltos de línea y quitar caracteres de control.
- **No** se corrigen palabras ni se reescribe el contenido. La salida del MVP es texto plano.

### 4.5 Copia (RQ-05)
Copia exactamente el texto mostrado (solo lectura en el MVP, supuesto S-3). Si el navegador lo impide, se informa y el texto queda seleccionable.

### 4.6 Tokens y ahorro (RQ-06, modificado: DV-09)
Se reemplaza `ancho × alto ÷ 750` por la regla vigente de Claude para modelos de alta resolución (4.7 en adelante):

1. Si el lado mayor supera **2576 px** o la imagen supera **4784 tokens**, se reduce conservando la proporción hasta cumplir ambos límites.
2. `tokens de imagen = ⌈ancho / 28⌉ × ⌈alto / 28⌉`, con las dimensiones ya reducidas.
3. `tokens de texto` = estimación con `js-tiktoken` sobre el texto limpio (P-5). No es el tokenizador de Claude.
4. `ahorro % = redondear((tokens imagen − tokens texto) ÷ tokens imagen × 100)`.

| Imagen | Tras reducción | Tokens |
|---|---|---|
| 1500 × 1000 | sin cambio | 54 × 36 = 1.944 |
| 3840 × 2160 | 2576 × 1449 | 92 × 52 = 4.784 |

Las tres cifras (antes, después, ahorro) se rotulan **«estimado»**.

> Fuente: documentación de visión de Claude (platform.claude.com/docs/en/build-with-claude/vision), consultada el 2026-12-02. La fórmula se obtuvo textual; los límites por nivel, de un resumen. El algoritmo exacto de reducción y ambos límites se verifican en el paso 3, antes de programarlos.

### 4.7 Sin ahorro o sin texto
| Caso | Comportamiento |
|---|---|
| Ahorro ≤ 0 % | Muestra el porcentaje real (puede ser negativo) y advierte que conviene enviar la imagen. El texto se puede copiar |
| Sin texto detectado | Muestra el mensaje; no calcula ahorro y deshabilita «Copiar texto» |

### 4.8 Privacidad (RQ-11)
- La imagen solo viaja del navegador a la `api` local.
- No se guarda en disco, no se registra en logs (tampoco el texto extraído) y se descarta al responder.
- El OCR, sus datos de idioma y el estimador de tokens funcionan **sin conexión a internet**.

## 5. Mensajes al usuario
| Situación | Mensaje |
|---|---|
| Estado inicial | «Arrastra una imagen, pégala con Ctrl+V o selecciónala» |
| Convirtiendo | «Convirtiendo imagen…» |
| Formato no admitido | «Formato no admitido. Usa PNG, JPG o WEBP» |
| Más de 10 MB | «La imagen supera el máximo de 10 MB» |
| Dimensiones excesivas | «La imagen es demasiado grande (máximo 40 megapíxeles)» |
| Archivo dañado | «No se pudo leer la imagen» |
| Varias imágenes | «Solo se procesa una imagen por vez» |
| Pegado sin imagen | «El portapapeles no contiene una imagen» |
| Sin texto | «No se detectó texto en la imagen» |
| Sin ahorro | «El texto no ahorra tokens: conviene enviar la imagen» |
| Copiado | «Texto copiado» |
| Fallo al copiar | «No se pudo copiar. Selecciona el texto y cópialo manualmente» |
| Fallo del OCR | «No se pudo procesar la imagen. Inténtalo nuevamente» |
| API no disponible | «No se pudo conectar con el servidor» |

## 6. Criterios de aceptación (MVP)
| ID | Criterio verificable | Requisito | Prueba |
|---|---|---|---|
| CA-1 | Al arrastrar, pegar o seleccionar un PNG, JPG o WEBP válido, comienza la conversión | RQ-01 | `play` del componente de carga |
| CA-2 | Formato no admitido, más de 10 MB, más de 40 MP o archivo dañado muestran su mensaje y no se procesan | RQ-01 | integración API + store |
| CA-3 | Una imagen rotada por metadatos se lee en su orientación correcta | RQ-02 | unitaria con imagen de muestra |
| CA-4 | Una captura con texto en español (tildes, ñ) y otra en inglés devuelven su texto | RQ-03 | integración con imágenes de muestra |
| CA-5 | El texto cumple las reglas de §4.4 sin alterar las palabras | RQ-04 | unitaria |
| CA-6 | «Copiar texto» deja en el portapapeles exactamente el texto mostrado y confirma | RQ-05 | `play` + prueba del functional |
| CA-7 | 1500×1000 da 1.944 tokens y 3840×2160 da 4.784; el ahorro sigue §4.6 | RQ-06 | unitaria |
| CA-8 | Las tres cifras aparecen rotuladas «estimado» | RQ-06 | `play` |
| CA-9 | Con ahorro ≤ 0 % o sin texto se cumple §4.7 | RQ-06 | unitaria + `play` |
| CA-10 | La conversión funciona sin internet y no hay peticiones a servicios externos | RQ-11 | prueba sin red (manual) + revisión de dependencias |
| CA-11 | Ni la imagen ni el texto quedan en disco o en logs | RQ-11 | revisión + prueba del logger |
| CA-12 | `typecheck`, `lint`, `test` (cobertura ≥ 70 %) y `build` pasan en `api` y `front-ocr` | Calidad | comandos |
| CA-13 | Textos visibles en español y código en inglés | Calidad | revisión |

> El ahorro esperado de 60 a 90 % es una **estimación a validar**, no un criterio de aceptación. Se medirá con imágenes de muestra.

## 7. Supuestos (confirmar al aprobar)
| ID | Supuesto |
|---|---|
| S-1 | Tope de 40 megapíxeles, para proteger la memoria del equipo |
| S-2 | «Reducir y ordenar» significa orientación, escala de grises, contraste y reducción; los valores se calibran en la implementación |
| S-3 | El texto resultante no se edita dentro de la app |

## 8. Puntos abiertos del requerimiento
| Punto | Resolución |
|---|---|
| P-1 Idiomas | Español + inglés (confirmado) |
| P-2 Formatos y tamaño | PNG, JPG, WEBP (confirmado); 10 MB (propuesta por defecto) |
| P-3 Login | Sin login (DV-02) |
| P-4 Historial | No en el MVP |
| P-5 Tokens de texto | `js-tiktoken`, rotulado «estimado» |
| P-6 Umbrales de modo automático | V3 |
| P-7 Modelo de visión | V2 |
