# Spec funcional — OCR para ahorrar tokens (OCR-001 / V2 Mini IA)

> **Versión:** 1.3 · 2026-12-03 · Estado: **APROBADO** · 2026-12-03 (incluye supuestos S-1 a S-5; cambios de OCR-003 en §4.16 a §4.19 y §10)
> **Deriva de:** `docs/specs/requerimiento-ocr-tokens.md` v1.2 (consolidado).
> **Siguiente documento:** `ocr-db.md` → `ocr-api.md` + `ocr-front.md`.
> **Desviaciones:** `desviaciones.md`.

---

## 1. Objetivo
Convertir una imagen en texto antes de enviarla a Claude y mostrar cuántos tokens se ahorran. El texto sale de un **OCR local** y, de forma opcional y explícita por el usuario, de una **mini IA externa** (MiniMax) que mejora el texto del OCR en Markdown o describe gráficos, fotos y diagramas, mostrando por separado los tokens que gastó la IA.

## 2. Alcance

### 2.1 MVP + Versión 2 (Mini IA)
- **MVP (implementado):** RQ-01 a RQ-06 y RQ-11 (base). Un usuario local, sin login, sin historial. Una imagen por vez.
- **Versión 2 — Mini IA (esta actualización):** RQ-11 (actualizado), RQ-12 a RQ-19. Mejora de texto del OCR en Markdown, descripción de imágenes, selector de versiones por imagen (OCR, Mejorado, Descripción), IA opcional sin clave, cliente simulado mientras no exista clave (DE-6), consumo de tokens de IA a la vista (última operación y acumulado por imagen), tolerancia a fallas, protección del gasto y desacople interno tras `OcrEngine` y `AiClient`.

**Fuera de alcance ahora:** enviar el texto a Claude, crear microservicios separados (DE-5; queda preparado por RQ-19), modo automático, PDFs, carpetas, Word/Excel, historial, usuarios/login.

### 2.2 Etapas posteriores (solo anotado, no se diseña ahora)
| Etapa | Requisito |
|---|---|
| V3 | RQ-08: modo automático (combina OCR, mejora y descripción según cantidad de texto) · RQ-09: PDF · RQ-10: carpetas |
| Posterior a V3 | **RQ-20:** admitir además Word, Excel, PDF y la mayoría de los tipos de archivo |

> RQ-20 (antes anotado provisionalmente como RQ-12 en la spec v1.0) requiere su propia spec: Word y Excel ya contienen texto, así que no pasan por OCR sino por extracción directa, y cada formato exige librerías nuevas. También habrá que definir la prioridad de PDF respecto de V3.

## 3. Usuario y flujo
Pantalla única, **«Convertir imagen»**.

| Paso | Usuario | Sistema |
|---|---|---|
| 1 | Abre la pantalla | Consulta si la IA está disponible (activa, simulada o deshabilitada) y prepara los controles de IA acorde a ese estado (RQ-14) |
| 2 | Arrastra una imagen, la pega (Ctrl+V) o la elige con un botón | Valida formato y tamaño; muestra vista previa y nombre |
| 3 | — | Inicia la conversión OCR automáticamente y muestra «Convirtiendo imagen…» |
| 4 | — | Prepara la imagen, aplica OCR local y limpia el texto |
| 5 | Revisa el resultado del OCR | Guarda la versión **OCR** y la selecciona; muestra el texto, su ahorro de tokens (estimado) y las acciones disponibles: «Copiar texto», «Mejorar texto (IA externa)» (si hubo texto) y «Describir imagen (IA externa)» |
| 6 *(opcional)* | Pulsa «Mejorar texto (IA externa)» | Envía siempre el texto de la versión **OCR** a la mini IA, muestra «Mejorando texto con IA…», guarda la versión **Mejorado** en Markdown (sin sobrescribir OCR), la selecciona en el selector, calcula su ahorro, actualiza el consumo de IA (última operación y acumulado de la imagen) y avisa que se usó servicio externo |
| 7 *(opcional)* | Pulsa «Describir imagen (IA externa)» | Envía la imagen actual a la mini IA, muestra «Describiendo imagen con IA…», guarda la versión **Descripción** (sin sobrescribir OCR ni Mejorado), la selecciona en el selector, calcula su ahorro contra los tokens de la imagen, actualiza el consumo de IA (última operación y acumulado de la imagen) y avisa que se usó servicio externo |
| 8 *(opcional)* | Cambia de versión en el selector (OCR / Mejorado / Descripción) | Muestra el texto y el ahorro calculado de la versión elegida |
| 9 | Pulsa «Copiar texto» | Copia el texto de la versión elegida al portapapeles y confirma «Texto copiado» |
| 10 | Carga otra imagen | Limpia las versiones guardadas (OCR, Mejorado, Descripción), el ahorro y el consumo de IA (último y acumulado) de la imagen anterior |

> El botón de elegir archivo se agrega por accesibilidad (quien usa solo teclado no puede arrastrar).
> Tanto «Mejorar texto (IA externa)» como «Describir imagen (IA externa)» se disparan solo por acción explícita del usuario (P-11), para controlar el gasto y la privacidad.

## 4. Reglas funcionales

### 4.1 Entrada (RQ-01)
| Regla | Valor |
|---|---|
| Formatos | PNG, JPG/JPEG, WEBP. Se valida el contenido, no solo la extensión |
| Tamaño máximo | 10 MB (P-2) |
| Dimensiones máximas | 40 megapíxeles (supuesto S-1) |
| Cantidad | Una. Si llegan varias, se usa la primera imagen válida y se avisa |
| Pegado sin imagen | Se informa; no se borra el resultado actual |
| Durante una operación | Mientras corre OCR, mejora o descripción no se aceptan nuevas imágenes ni se disparan acciones de IA en paralelo |

### 4.2 Preparación (RQ-02)
- **Para OCR:** sobre una copia en memoria: corregir la orientación, fondo blanco si hay transparencia, pasar a escala de grises, mejorar el contraste y reducir las imágenes que excedan el tamaño útil para el OCR (supuesto S-2).
- **Para «Describir imagen (IA externa)» (RQ-13):** sobre una copia en memoria de la imagen original: corregir orientación y conservar el color (los gráficos, fotos y diagramas requieren color). Si supera el tamaño/dimensión máxima definida para el envío a la IA, se reduce conservando la proporción (límite `[por confirmar]` en P-8 / P-9).
- El cálculo de tokens de imagen usa siempre las dimensiones de la imagen **original** (ya orientada).

### 4.3 OCR (RQ-03)
Local, en español e inglés a la vez, sin selector (P-1). Funciona sin conexión a internet y sin clave de IA.

### 4.4 Limpieza (RQ-04)
- Quitar espacios al inicio y al final del texto y al final de cada línea.
- Reducir espacios repetidos dentro de una línea a uno.
- Reducir varias líneas vacías seguidas a una.
- Unificar saltos de línea y quitar caracteres de control.
- **No** se corrigen palabras ni se reescribe el contenido. La salida del OCR puro es texto plano.

### 4.5 Versiones por imagen y copia (RQ-05, supuesto S-4)
- Por cada imagen cargada se conservan en memoria hasta **tres versiones independientes**, sin sobrescribirse entre sí:
  1. **OCR:** texto plano extraído por el OCR local.
  2. **Mejorado:** texto en Markdown devuelto por «Mejorar texto (IA externa)».
  3. **Descripción:** descripción en texto devuelta por «Describir imagen (IA externa)».
- Un **selector de versión** permite alternar entre las versiones ya generadas para la imagen actual.
- **«Copiar texto»** copia exactamente el texto de la **versión elegida** en ese momento (solo lectura, supuesto S-3). Si el navegador lo impide, se informa y el texto queda seleccionable.

### 4.6 Tokens y ahorro (RQ-06, modificado: DV-09)
Se mantiene la regla vigente de Claude para modelos de alta resolución (4.7 en adelante):

1. Si el lado mayor supera **2576 px** o la imagen supera **4784 tokens**, se reduce conservando la proporción hasta cumplir ambos límites.
2. `tokens de imagen = ⌈ancho / 28⌉ × ⌈alto / 28⌉`, con las dimensiones ya reducidas.
3. `tokens de texto` = estimación con `js-tiktoken` calculada **por versión** (OCR, Mejorado o Descripción) (P-5). No es el tokenizador de Claude.
4. `ahorro % = redondear((tokens imagen − tokens texto) ÷ tokens imagen × 100)`, mostrado para la **versión elegida** en el selector.

| Imagen | Tras reducción | Tokens |
|---|---|---|
| 1500 × 1000 | sin cambio | 54 × 36 = 1.944 |
| 3840 × 2160 | 2576 × 1449 | 92 × 52 = 4.784 |

Las tres cifras (antes, después, ahorro) se rotulan **«estimado»**.

### 4.7 Sin ahorro o sin texto
| Caso | Comportamiento |
|---|---|
| Ahorro ≤ 0 % | Muestra el porcentaje real de la versión elegida (puede ser negativo) y advierte que conviene enviar la imagen. El texto se puede copiar |
| Sin texto detectado en OCR | Muestra el mensaje en la versión **OCR**; no calcula ahorro para OCR y deshabilita «Copiar texto» (mientras esté seleccionada esa versión) y «Mejorar texto (IA externa)». Si la IA está activa, **«Describir imagen (IA externa)» permanece habilitado** para resolver gráficos, fotos o diagramas |

### 4.8 Mini IA: mejorar texto (RQ-12)
- Disponible solo cuando existe texto en la versión **OCR** y la IA está habilitada (real o simulada).
- **Siempre parte del texto de la versión OCR** (nunca del texto ya mejorado ni de una descripción), aunque el usuario tenga otra versión seleccionada al pulsar el botón.
- Envía **únicamente el texto del OCR** al backend (no la imagen).
- Devuelve el texto ordenado en **Markdown** (títulos, listas, tablas o bloques cuando correspondan) y con errores evidentes de lectura corregidos, **sin agregar ni quitar contenido** ni inventar datos.
- Idioma: conserva el idioma del texto original y responde sin comentarios adicionales fuera del documento (P-10 `[por confirmar]`).
- Guarda el resultado en la versión **Mejorado**, la selecciona automáticamente y calcula su propio `tokens de texto` (estimado) y `ahorro %` contra los `tokens de imagen` originales.

### 4.9 Mini IA: describir imagen (RQ-13)
- Disponible cuando hay una imagen cargada en memoria y la IA está habilitada (real o simulada), incluso si el OCR no detectó texto.
- Envía la imagen al backend para describir gráficos, fotos, diagramas o capturas visuales en texto claro y estructurado (en español por defecto, P-10 `[por confirmar]`).
- Guarda el resultado en la versión **Descripción**, la selecciona automáticamente y calcula su propio `tokens de texto` (estimado) y `ahorro %` contra los `tokens de imagen` originales.

### 4.10 IA opcional y modo simulado (RQ-14, DE-6)
| Estado de IA en backend | Comportamiento en la aplicación |
|---|---|
| **Deshabilitada** (sin `MINIMAX_API_KEY` y sin modo simulado) | La app funciona completa como en el MVP (OCR, copiar, ahorro). «Mejorar texto (IA externa)» y «Describir imagen (IA externa)» aparecen **deshabilitados** junto a un aviso claro |
| **Activa** (`MINIMAX_API_KEY` configurada) | Controles habilitados según contexto. Al mostrar una versión generada por IA, se indica visiblemente que la información salió del equipo hacia un servicio externo |
| **Simulada** (`AI_MODE=mock`, solo desarrollo/pruebas; bloqueada en producción) | Controles habilitados sin clave ni llamadas externas. Se muestra un aviso visible indicando que las respuestas de IA son simuladas |

### 4.11 Consumo de la IA a la vista (RQ-16, P-13, supuesto S-5)
- Cada operación de IA informa los tokens realmente consumidos por el servicio (**entrada**, **salida** y **total**, leídos del campo `usage` de la respuesta de MiniMax).
- El consumo de la IA se muestra **junto al panel de ahorro, pero claramente separado** de las cifras estimadas de ahorro hacia Claude, para que el usuario evalúe el ahorro real.
- Para la imagen actual se muestran **ambas cifras** (supuesto S-5):
  - **Última operación:** entrada, salida y total de la última llamada de IA.
  - **Acumulado de la imagen:** suma de entrada, salida y total de todas las llamadas de IA realizadas sobre la imagen actual.
- Ambos contadores se limpian al cargar una imagen nueva.

### 4.12 Tolerancia a fallas (RQ-17)
- Si la llamada a la IA falla (error de red, error del proveedor, límite excedido o tiempo de espera agotado), la aplicación muestra un mensaje claro en español y **no se bloquea**.
- El usuario **conserva intactas** las versiones ya existentes de la imagen (en particular el resultado del OCR, su vista previa y su ahorro) y puede copiarlas o reintentar.

### 4.13 Protección del gasto (RQ-18, P-12)
- Existe un límite máximo de tamaño de texto para «Mejorar texto (IA externa)», un límite máximo de imagen para «Describir imagen (IA externa)», un tiempo máximo de espera y un límite de solicitudes de IA por minuto.
- Los valores propuestos inicialmente (ver §8, P-9 y P-12) quedan marcados como **`[por confirmar]`** hasta definir el plan con Claudio (P-8) y son configurables por variables de entorno en el backend.

### 4.14 Privacidad, seguridad de contenido y secretos (RQ-11, RQ-15, DE-3, DE-4, DV-21)
- **Local vs. externo:** el **OCR sigue siendo 100 % local** y funciona sin internet. La **mini IA es un servicio externo**: solo cuando el usuario pulsa explícitamente «Mejorar texto (IA externa)» o «Describir imagen (IA externa)» (con IA activa), el texto o la imagen salen del equipo hacia MiniMax desde el backend. El usuario ve en pantalla cuándo se usó la IA externa.
- **Datos, nunca instrucciones (aislamiento de la IA):** el texto del OCR y la imagen enviada se tratan **estrictamente como datos**, nunca como instrucciones a ejecutar (protección contra *prompt injection* incrustada en documentos o imágenes). La IA **no dispone de herramientas (*tools*), ni acceso a archivos, red, sistema ni a ningún otro recurso**: solo procesa el dato recibido y devuelve texto.
- **Sin persistencia ni registro de contenido:** la aplicación **no guarda en disco ni registra en logs** imágenes, nombres de archivo, texto extraído, texto mejorado ni descripciones; los logs solo registran datos técnicos (duración, tokens, estado HTTP).
- **Secretos:** la API key, el modelo y la URL base viven exclusivamente en variables de entorno del backend. La clave nunca se escribe en el repositorio, nunca llega al navegador ni a respuestas de la API, nunca se imprime en logs y nunca entra en la imagen de Docker.

### 4.15 Evolución arquitectónica (RQ-19, DE-5)
- OCR e IA se ejecutan dentro de `api`, desacoplados detrás de las interfaces `OcrEngine` y `AiClient`. El cambio futuro a microservicios (`api-ocr`, `api-ai`) no debe alterar los flujos, endpoints ni contratos visibles de esta spec.

### 4.16 Respuestas de la IA sin envoltorios (OCR-003)
- El backend quita las marcas de bloque de código de tipo `text`, `txt`, `plaintext`, `markdown` o `md`, y las de un bloque sin lenguaje que envuelva toda la respuesta. El contenido no se modifica y los bloques de código de otros lenguajes se conservan.
- Una respuesta que queda vacía se trata como fallo de IA (§4.12).
- La IA responde con baja aleatoriedad; la descripción se pide en español estándar, sin palabras inventadas ni de otros idiomas.
- La **Descripción** se muestra con formato (sin interpretar HTML ni enlaces) y «Copiar texto» copia el texto sin marcas. **Mejorado** se muestra y copia como Markdown.

### 4.17 Texto ilegible (OCR-003)
- Si el texto del OCR es casi solo símbolos o fragmentos sin sentido (heurística; ante la duda se considera legible), la versión **OCR** avisa, sugiere «Describir imagen» y el ahorro de **OCR** y **Mejorado** se muestra en tono neutro como «no confiable: texto ilegible».

### 4.18 Pasos y pestañas (OCR-003)
- La pantalla muestra los pasos «Subir imagen», «Extraer texto» (automático) y «Mejorar o describir» (opcional).
- Con un resultado de OCR, las tres pestañas están disponibles. Una pestaña de IA sin contenido explica la acción, advierte que el contenido saldrá a un servicio externo y ofrece el botón «(IA externa)»; con contenido ofrece «Volver a generar (IA externa)».
- Al terminar una solicitud de IA, bien o mal, se abre su pestaña. Una pestaña de IA sin contenido muestra las cifras del OCR.

### 4.19 Reintento (OCR-003)
- Un fallo de conversión o de IA ofrece «Reintentar». Un archivo rechazado antes de enviarse (formato, tamaño, pegado sin imagen) no: hay que elegir otro.

## 5. Mensajes al usuario
| Situación | Mensaje |
|---|---|
| Estado inicial | «Arrastra una imagen, pégala con Ctrl+V o selecciónala» |
| Convirtiendo (OCR) | «Convirtiendo imagen…» |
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
| IA no configurada (RQ-14) | «IA no configurada: solo OCR local disponible» |
| IA en modo simulado (DE-6) | «IA en modo simulado: los resultados de IA son de prueba y no salen del equipo» |
| Mejorando texto (RQ-12) | «Mejorando texto con IA…» |
| Describiendo imagen (RQ-13) | «Describiendo imagen con IA…» |
| Aviso de envío externo (RQ-11) | «Resultado generado con servicio externo de IA (el contenido salió del equipo)» |
| Texto excede límite de IA (RQ-18) | «El texto supera el tamaño máximo permitido para mejorar con IA» |
| Límite de solicitudes de IA (RQ-18) | «Alcanzaste el límite de solicitudes de IA por minuto. Inténtalo en unos segundos» |
| Timeout de IA (RQ-17) | «La solicitud de IA tardó demasiado. Se conserva el resultado del OCR» |
| Fallo de IA (RQ-17) | «No se pudo completar la solicitud de IA. Se conserva el resultado del OCR» |
| IA deshabilitada en backend | «El servicio de IA no está habilitado» |
| Texto ilegible (OCR-003) | «El texto extraído parece ilegible» · «Son casi solo símbolos. Para esta imagen conviene usar «Describir imagen».» |
| Ahorro con texto ilegible | «no confiable: texto ilegible» |
| Sin texto, sugerencia | «Puedes pedir una descripción en la pestaña «Descripción».» |
| Títulos de error | «No se pudo cargar la imagen» · «No se pudo extraer el texto» · «No se pudo mejorar el texto» · «No se pudo describir la imagen» |
| Antes de enviar a la IA real | «Al pulsar el botón, el texto (o la imagen) se envía a un servicio externo de IA (sale del equipo).» |

## 6. Criterios de aceptación

### MVP (vigentes)
| ID | Criterio verificable | Requisito | Prueba |
|---|---|---|---|
| CA-1 | Al arrastrar, pegar o seleccionar un PNG, JPG o WEBP válido, comienza la conversión | RQ-01 | `play` del componente de carga |
| CA-2 | Formato no admitido, más de 10 MB, más de 40 MP o archivo dañado muestran su mensaje y no se procesan | RQ-01 | integración API + store |
| CA-3 | Una imagen rotada por metadatos se lee en su orientación correcta | RQ-02 | unitaria con imagen de muestra |
| CA-4 | Una captura con texto en español (tildes, ñ) y otra en inglés devuelven su texto | RQ-03 | integración con imágenes de muestra |
| CA-5 | El texto del OCR cumple las reglas de §4.4 sin alterar las palabras | RQ-04 | unitaria |
| CA-6 | «Copiar texto» deja en el portapapeles exactamente el texto de la versión elegida y confirma | RQ-05 | `play` + prueba del functional |
| CA-7 | 1500×1000 da 1.944 tokens y 3840×2160 da 4.784; el ahorro sigue §4.6 | RQ-06 | unitaria |
| CA-8 | Las tres cifras de ahorro aparecen rotuladas «estimado» | RQ-06 | `play` |
| CA-9 | Con ahorro ≤ 0 % o sin texto se cumple §4.7 | RQ-06 | unitaria + `play` |
| CA-10 | El OCR funciona sin internet y sin clave de IA, sin peticiones externas | RQ-11, RQ-14 | prueba sin red + integración |
| CA-11 | Ni la imagen, ni el texto del OCR, ni la salida de IA quedan en disco o en logs | RQ-11 | revisión + prueba del logger |
| CA-12 | `typecheck`, `lint`, `test` (cobertura ≥ 70 %), `build` y `node scripts/check-standards.mjs` pasan en `api` y `front-ocr` | Calidad | comandos |
| CA-13 | Textos visibles en español y código en inglés | Calidad | revisión |

### Versión 2 — Mini IA
| ID | Criterio verificable | Requisito | Prueba |
|---|---|---|---|
| CA-14 | Sin `MINIMAX_API_KEY` (y sin `AI_MODE=mock`), la app arranca, el OCR funciona igual que en MVP y los botones «Mejorar texto (IA externa)» y «Describir imagen (IA externa)» están deshabilitados con aviso | RQ-14 | integración API + `play` + functional |
| CA-15 | «Mejorar texto (IA externa)» parte siempre del texto del OCR, devuelve Markdown sin agregar ni quitar contenido, lo guarda en la versión **Mejorado** sin sobrescribir **OCR** y calcula el ahorro de esa versión | RQ-12 | unitaria/integración API con cliente simulado + store + front |
| CA-16 | «Describir imagen (IA externa)» envía la imagen (incluso cuando el OCR no detectó texto), guarda el resultado en la versión **Descripción** sin sobrescribir las demás y calcula su ahorro; el selector permite alternar entre las versiones y «Copiar texto» copia la elegida | RQ-13, RQ-05 | integración API con cliente simulado + store + `play` + functional |
| CA-17 | Los tokens gastados por la IA (entrada, salida, total) se muestran separados del panel de ahorro, tanto de la **última operación** como el **acumulado por imagen**, junto al aviso visible de IA externa (o simulada) | RQ-11, RQ-16 | `play` + store + functional |
| CA-18 | Si la IA falla o excede el tiempo de espera, se muestra mensaje claro, la app no se bloquea y se conservan intactas las versiones existentes (incluido el OCR) | RQ-17 | unitaria store + functional + integración API |
| CA-19 | Se rechazan textos sobre el máximo permitido y exceso de solicitudes de IA por minuto con sus mensajes claros | RQ-18 | integración API (400/413 y 429) |
| CA-20 | La API key no aparece en el bundle del front, respuestas de la API, logs, repositorio ni imagen de Docker; las pruebas corren sin clave ni red; el prompt trata texto/imagen solo como datos y sin herramientas | RQ-15, RQ-11, DE-4, DE-6 | prueba de logger/respuestas + revisión de prompts y cliente |
| CA-21 | OCR e IA están detrás de las interfaces `OcrEngine` y `AiClient`; services y rutas no dependen de las implementaciones concretas | RQ-19, DE-5 | revisión + pruebas con dobles de prueba |
| CA-22 | El `README.md` refleja que con la IA activa la información sale del equipo y documenta las nuevas variables sin valores | RQ-11, RQ-15 | revisión documental |
| CA-23 | **Pendiente hasta recibir la clave (DE-4, DE-6):** prueba manual con clave real de MiniMax y 3 imágenes de muestra (una de texto, una de gráfico/diagrama y una mixta) para confirmar el nombre exacto del modelo (P-14) y verificar que «Mejorar texto (IA externa)» no agrega ni quita contenido | RQ-12, RQ-13, RQ-15, P-14 | prueba manual al recibir la clave |

> El ahorro esperado de 60 a 90 % es una **estimación a validar**, no un criterio de aceptación.

## 7. Supuestos (confirmar al aprobar)
| ID | Supuesto |
|---|---|
| S-1 | Tope de 40 megapíxeles, para proteger la memoria del equipo *(aprobado en v1.0)* |
| S-2 | «Reducir y ordenar» para OCR significa orientación, escala de grises, contraste y reducción; para describir imagen se conserva el color *(actualizado en v1.2)* |
| S-3 | El texto resultante (OCR, Mejorado o Descripción) no se edita dentro de la app *(aprobado en v1.0)* |
| S-4 | No se reemplaza el texto al invocar la IA: se guardan hasta tres versiones por imagen (**OCR**, **Mejorado** y **Descripción**) con un selector; «Copiar texto» copia la versión elegida, el ahorro se calcula por versión y «Mejorar texto (IA externa)» siempre parte del texto del OCR |
| S-5 | El consumo de la IA muestra tanto la **última operación** como el **acumulado de la imagen actual** (entrada, salida y total); ambos se reinician al cargar una nueva imagen |

## 8. Puntos abiertos del requerimiento
| Punto | Resolución / Estado |
|---|---|
| P-1 Idiomas OCR | Español + inglés (confirmado) |
| P-2 Formatos y tamaño | PNG, JPG, WEBP (confirmado); 10 MB (propuesta por defecto) |
| P-3 Login | Sin login, uso solo local (DV-02, DV-08) |
| P-4 Historial | No en MVP ni V2; evaluar en V3 |
| P-5 Tokens de texto | `js-tiktoken`, rotulado «estimado» |
| P-6 Umbrales de modo automático | V3 |
| P-8 Plan de uso, límites y URL base de MiniMax | Los entrega Claudio. Mientras tanto: variables de entorno y cliente simulado (`AI_MODE=mock` bloqueado en producción) |
| P-9 Tamaño máximo de imagen para describir | `[por confirmar]` según P-8 (propuesta inicial configurable: entrada ≤ 10 MB, reducción previa en color a máx. 2048 px) |
| P-10 Idioma de la descripción y del texto mejorado | Español `[por confirmar]` (al mejorar texto, conservar el idioma original) |
| P-11 Disparo de la mejora de texto | Botón explícito «Mejorar texto (IA externa)», para controlar el gasto (confirmado) |
| P-12 Límite de solicitudes de IA/min y tamaño máximo de texto | `[por confirmar]` según P-8 (propuesta inicial configurable: 10 req/min, 50.000 caracteres, timeout 60 s) |
| P-13 Ubicación del consumo de tokens de la IA | Junto al panel de ahorro, separado del ahorro estimado, mostrando última operación y acumulado por imagen (S-5) |
| P-14 Nombre exacto del modelo MiniMax | Usar `MiniMax-M3.1-Flash` por defecto (variable `MINIMAX_MODEL`) y confirmar en **CA-23** al recibir la clave |
| P-15 Cuándo separar OCR e IA en microservicios | Cuando el OCR afecte el rendimiento de `api`, se necesite Python o los reutilice otro proyecto |

## 9. Cambios (v1.0 → v1.2)
| # | Cambio |
|---|---|
| 1 | Se incorpora el alcance de **Versión 2 (Mini IA)** con MiniMax (`MiniMax-M3.1-Flash`, API key por variables de entorno) y los requisitos **RQ-12 a RQ-19** |
| 2 | **RQ-11 (Privacidad):** pasa de «nada sale del equipo» a «el OCR es 100 % local; la mini IA es externa cuando el usuario la invoca con botones rotulados “(IA externa)”, con aviso visible y sin persistir ni registrar datos» (DV-21). Se añade regla explícita de tratar texto/imagen solo como datos (nunca instrucciones) y sin herramientas |
| 3 | Se cierra **P-7** (modelo de visión local): la descripción de imágenes (antes RQ-07) pasa a **RQ-13** usando la mini IA |
| 4 | El requisito futuro de soporte para Word, Excel, PDF y otros formatos (anotado provisionalmente como RQ-12 en v1.0 §2.2) se renumera a **RQ-20** para eliminar la colisión con RQ-12 (mejorar texto con IA) |
| 5 | Se agregan tres versiones independientes por imagen (**OCR**, **Mejorado**, **Descripción**) con selector, cálculo de ahorro por versión, «Mejorar texto (IA externa)» siempre desde OCR (S-4) y consumo de IA de última operación + acumulado por imagen (S-5) |
| 6 | Se agregan las reglas funcionales §4.8 a §4.15, nuevos mensajes (§5), criterios **CA-14 a CA-23** (§6, con CA-23 pendiente hasta recibir la clave real) y puntos **P-8 a P-15** (§8) |

## 10. Cambios (v1.2 → v1.3, OCR-003)
Se agregan §4.16 (respuestas sin envoltorios y descripción con formato), §4.17 (texto ilegible), §4.18 (pasos y pestañas, que reemplaza la presentación de botones del §3) y §4.19 (reintento), con sus mensajes en §5.
