# Spec de base de datos — OCR para ahorrar tokens (OCR-001 / V2 Mini IA)

> **Versión:** 1.2 · 2026-12-03 · Estado: **APROBADO** · 2026-12-03
> **Deriva de:** `ocr-functional.md` v1.2 (aprobada).
> **Siguiente documento:** `ocr-api.md` + `ocr-front.md`.
> **Norma:** `docs/guias/db-guide.md` (2026-11).

---

## 1. Resolución: no aplica al MVP ni a la Versión 2 (Mini IA)

Ni el MVP ni la **Versión 2 (Mini IA)** usan base de datos: sin tablas, stored functions, migraciones ni conexión a PostgreSQL.

## 2. Justificación

Ningún requisito vigente del MVP ni de la Versión 2 necesita guardar ni consultar datos persistentes.

| Requisito | Qué hace | ¿Persiste? |
|---|---|---|
| RQ-01 | Cargar la imagen | No: vive en el navegador y en la memoria de `api` |
| RQ-02 | Preparar la imagen (OCR y descripción) | No: copia en memoria |
| RQ-03 | OCR local | No: los datos de idioma son archivos de la instalación, no datos de negocio |
| RQ-04 | Limpiar el texto | No |
| RQ-05 | Versiones por imagen (S-4) y copiar al portapapeles | No: las tres versiones (OCR, Mejorado, Descripción) viven en memoria del navegador y se descartan al cargar otra imagen |
| RQ-06 | Calcular tokens y ahorro por versión | No: se calcula en cada conversión u operación de IA |
| RQ-11 | Privacidad (OCR local; IA externa sin persistir ni registrar contenido) | Se cumple mejor sin BD: ni imágenes ni textos (OCR, mejorado o descripción) se guardan en disco ni en base de datos |
| RQ-12 | Mejorar texto con mini IA | No: llamada síncrona sin estado; resultado devuelto al cliente y descartado en `api` |
| RQ-13 | Describir imagen con mini IA | No: llamada síncrona en memoria; resultado devuelto al cliente y descartado en `api` |
| RQ-14 | IA opcional sin clave | No: el estado proviene de variables de entorno en memoria |
| RQ-15 | Acceso MiniMax con API key, modelo y URL | No: exclusivamente en variables de entorno del backend (nunca en BD ni en el repo) |
| RQ-16 | Consumo de tokens de la IA (último y acumulado por imagen, S-5) | No: viene en cada respuesta de MiniMax y se acumula solo en memoria del navegador para la imagen actual |
| RQ-17 | Tolerancia a fallas de la IA | No: el cliente conserva en memoria las versiones ya obtenidas |
| RQ-18 | Protección del gasto (límite de tamaño y solicitudes/min) | No: el rate limiter de un único usuario local corre en memoria del proceso de `api` |
| RQ-19 | Interfaces `OcrEngine` y `AiClient` | No: abstracción en código dentro de `api` |

Además:
- **P-3:** sin login, así que no hay tablas de autenticación (`db-guide` §13). Desviación **DV-02**, aprobada.
- **P-4:** sin historial de conversiones ni de llamadas a la IA en MVP ni V2.
- La configuración (límites, idiomas, modelo, URL base, modo y API key de MiniMax) va en variables de entorno o constantes.

Crear una BD solo para cumplir la guía agregaría PostgreSQL, migraciones y secretos sin ningún dato que guardar.

## 3. Consecuencias en las otras capas

| Qué normalmente existe | En MVP y V2 |
|---|---|
| `api/migrations/`, `dbmate`, `DATABASE_URL` | No se crean |
| `pg`, `utils/database.ts`, `utils/dbError.ts` | No se crean |
| `queries/` y `models/` | Los reemplaza `engines/` detrás de `OcrEngine` y `AiClient` (DV-04, RQ-19) |
| Variables `DB_*` | No se definen |
| `testConnection()` y estado de BD en `/health` | Se omiten (DV-02); `/health` informa el estado de OCR e IA |
| Contrato jsonb ↔ API | El contrato nace en la API: interfaces de `api` ↔ schemas Zod (donde haya body JSON) ↔ interfaces de `front-ocr` |
| Reglas `DB*`, `MIG001` y `SYNC001` de `check-standards` | Sin nada que revisar |

## 4. Cuándo se reactiva

| Disparador | Qué implicaría |
|---|---|
| Historial de conversiones (P-4, evaluar en V3) | Tabla de conversiones. Decidir antes si se guarda el texto o solo metadatos, porque puede contener datos sensibles |
| Seguimiento histórico de consumo o cuotas de IA entre sesiones/usuarios | Tabla de métricas técnicas de uso de IA (sin guardar texto ni imágenes) y eventual reemplazo del rate limiter en memoria |
| Usuarios o login | Tablas y funciones de auth (`db-guide` §13) y se revierte DV-02 |
| Procesamiento por tareas (V3: carpetas, PDF extensos; o RQ-20: otros formatos) | Evaluar si el estado de las tareas necesita persistir |

En cualquiera de esos casos se escribe una spec de BD nueva y aplica `db-guide.md` completa: schema `app`, tablas (§2), soft delete (§3), funciones `jsonb` (§5, §7), errores con SQLSTATE (§6) y migraciones con dbmate.

## 5. Criterios de aceptación
| ID | Criterio | Prueba |
|---|---|---|
| CA-DB-1 | `api` arranca, convierte una imagen por OCR y atiende las rutas de IA sin PostgreSQL instalado ni variables `DB_*` | arranque, `/health` y pruebas de integración |
| CA-DB-2 | El repositorio no contiene migraciones ni la dependencia `pg` | revisión de `package.json` y carpetas |

## 6. Cambios (v1.0 → v1.2)
| # | Cambio |
|---|---|
| 1 | Se extiende la resolución «no aplica BD» del MVP a la **Versión 2 (Mini IA)**, justificando cada requisito nuevo (**RQ-11 actualizado** y **RQ-12 a RQ-19**, incluidos S-4 y S-5 en memoria) |
| 2 | Se actualizan las consecuencias en otras capas (§3): `engines/` aloja `OcrEngine` y `AiClient` (RQ-19), `/health` informa estado de OCR e IA y los contratos contemplan Zod en rutas con body JSON |
| 3 | Se suma a §4 el disparador de seguimiento histórico de consumo/cuotas de IA y la referencia a **RQ-20**, y se amplía **CA-DB-1** para cubrir las rutas de IA |
