# Requerimiento: OCR para ahorrar tokens (adenda v1.1: mini IA)

> **Versión:** 1.1 · 2026-12-03 · Estado: **borrador** (los puntos de §8 no bloquean)
> **Deriva de:** `requerimiento-ocr-tokens.md` v1.0 y lo acordado con Claudio: sumar una mini IA con un modelo de MiniMax.
> **Siguiente documento:** actualizar las specs de `docs/specs/` a v1.1.
> **Normas:** `db-guide.md` v5.0, `api-guide.md` v5.0, `frontend-guide.md` v2.2. Donde difieran, mandan las v5.0.

> Esta adenda **se aplica sobre** el requerimiento v1.0: solo describe lo que cambia o se agrega. Lo que no se menciona aquí queda igual.

---

## 1. Qué cambia y por qué

La aplicación hoy convierte imágenes en texto con OCR local. Se le suma una **mini IA** (un modelo de lenguaje de MiniMax, llamado desde el backend) para dos cosas:

1. **Mejorar el texto del OCR:** ordenarlo en Markdown y corregir errores evidentes de lectura.
2. **Describir imágenes:** gráficos, fotos y diagramas que el OCR no resuelve (es la «Versión 2» del requerimiento v1.0).

## 2. Decisiones tomadas

| # | Decisión |
|---|---|
| **DE-1** | La mini IA hace **ambas** funciones: mejorar el texto y describir imágenes. |
| **DE-2** | El **modelo, la URL base y el plan de uso aún no están definidos**: los entrega Claudio. Por eso son **configuración**, no código: se puede construir ya y conectarlo después. |
| **DE-3** | **Se permite que información salga del equipo** hacia el servicio de IA. |
| **DE-4** | La clave del servicio **la entrega Claudio por un canal seguro**. No se escribe en este archivo, en las specs ni en el repositorio. |

## 3. Requisitos

### 3.1 Modificado

| # | Requisito v1.0 | Requisito v1.1 |
|---|---|---|
| **RQ-11** | Privacidad: los modelos corren locales y las imágenes no salen del equipo | El **OCR sigue siendo local**. La mini IA es un servicio externo: lo que se le envía (texto o imagen) **sale del equipo**, y el usuario puede ver cuándo se usó. La app **sigue sin guardar ni registrar** imágenes ni texto: los logs solo llevan datos técnicos (duración, tokens, código de estado). |

### 3.2 Nuevos

| # | Requisito |
|---|---|
| **RQ-12** | **Mejorar el texto con IA:** a partir del texto del OCR, devolverlo ordenado en Markdown y con los errores evidentes de lectura corregidos, **sin agregar ni quitar contenido**. |
| **RQ-13** | **Describir la imagen con IA:** para gráficos, fotos y diagramas, devolver una descripción en texto. |
| **RQ-14** | **La IA es opcional:** sin clave configurada, la app funciona completa como en v1.0 (OCR, copiar, ahorro de tokens) y los controles de IA aparecen deshabilitados con un aviso. |
| **RQ-15** | **Configuración fuera del código:** la clave, el modelo y la URL base se leen de variables de entorno **del backend**. La clave nunca llega al navegador, a las respuestas de la API, a los logs, al repositorio ni a la imagen de Docker. |
| **RQ-16** | **Consumo de la IA a la vista:** mostrar por separado los tokens que gastó la mini IA (los informa la respuesta del servicio), junto al ahorro ya calculado, para que se vea el ahorro real. |
| **RQ-17** | **Tolerancia a fallas:** si el servicio de IA falla o demora, el usuario conserva el resultado del OCR, ve un mensaje claro y la app no se bloquea. |
| **RQ-18** | **Protección del gasto:** límite de tamaño de lo que se envía y límite de solicitudes de IA por minuto (valores en P-12). |

### 3.3 Relación con el modo automático (RQ-08, V3)

Con las dos capacidades, el modo automático puede combinarlas: mucho texto usa OCR y mejora; poco texto usa descripción; mixto usa ambas. El orden de construcción se decide en la spec.

## 4. Lo que las guías no cubren (la IA debe resolverlo y registrarlo en `desviaciones.md`)

- **Servicio de IA externo.** La `api-guide` solo prevé microservicios internos llamados con `X-API-Key` (API-6, API-31). Definir dónde vive la integración y cómo se llama al servicio.
- **Timeout.** `callService` tiene 10 s (API-31); la descripción de imágenes puede tardar más. Decidir el tiempo máximo y si la respuesta es síncrona.
- **Clave opcional.** En `config.ts` las variables requeridas detienen el arranque si faltan (API-19). Aquí la clave debe ser **opcional**, para cumplir RQ-14.
- **Secreto de terceros en logs.** Agregar la clave y los encabezados de autorización al `redact` del logger (API-20).
- **Envío de imágenes al servicio.** Definir el formato de envío (por ejemplo, en base64) y el tamaño máximo. **Verificar en la documentación vigente del servicio.**
- **Versiones y modelos.** Verificar el nombre del modelo y las versiones vigentes antes de usarlos (api-guide §1.7). No asumirlos de memoria.

## 5. Documentos que se actualizan

| Documento | Qué cambia |
|---|---|
| `README.md` | Las frases «usar la aplicación no requiere internet» y «la imagen solo viaja a la API en tu equipo» valen solo **con la IA apagada**; documentar las variables nuevas |
| `api/.env.example` | Variables nuevas, **sin valores** |
| `docs/specs/` | Subir las specs a v1.1, con su sección «Cambios de v1.0 a v1.1» |
| `desviaciones.md` | Lo de §4 |

## 6. Criterios de aceptación (v1.1)

- [ ] **Sin clave**, la app se comporta igual que en v1.0 y los controles de IA están deshabilitados con un aviso.
- [ ] **Con clave**, «Mejorar texto» devuelve el texto en Markdown sin agregar ni quitar contenido.
- [ ] **Con clave**, «Describir imagen» devuelve una descripción en texto.
- [ ] Se ven los tokens que gastó la IA, separados del ahorro.
- [ ] La clave **no aparece** en el bundle del front, en las respuestas de la API, en los logs, en el repositorio ni en la imagen de Docker.
- [ ] Si el servicio de IA falla, el usuario conserva el texto del OCR y ve un mensaje claro.
- [ ] Las pruebas usan un **cliente de IA simulado**: no hacen llamadas reales ni necesitan la clave.
- [ ] `typecheck`, `lint`, `test` (cobertura ≥ 70 %), `build` y `node scripts/check-standards.mjs` pasan.
- [ ] El README refleja que, con la IA activa, la información sale del equipo.

## 7. Cambios de v1.0 a v1.1

| # | Cambio |
|---|---|
| 1 | RQ-11 pasa de «nada sale del equipo» a «el OCR es local; la IA es externa» |
| 2 | Nuevos RQ-12 a RQ-18 |
| 3 | La «Versión 2» (descripciones) se resuelve con el servicio de IA y no con un modelo local |
| 4 | Nueva sección de huecos de las guías (§4) |

## 8. Puntos abiertos (no bloquean)

| # | Punto | Propuesta por defecto |
|---|---|---|
| **P-8** | Modelo, plan, límites y URL base | Los entrega Claudio. Mientras tanto, variables de entorno y un cliente simulado |
| **P-9** | Tamaño máximo de imagen para describir | Según el modelo elegido [por confirmar] |
| **P-10** | Idioma de la descripción y del texto mejorado | Español [por confirmar] |
| **P-11** | ¿La mejora se aplica sola tras el OCR o con un botón? | Botón explícito, para controlar el gasto |
| **P-12** | Límite de solicitudes de IA por minuto y tamaño máximo enviado | [por confirmar] según el plan |
| **P-13** | Dónde se muestra el consumo de tokens de la IA | Junto al resultado, en el panel de ahorro |
