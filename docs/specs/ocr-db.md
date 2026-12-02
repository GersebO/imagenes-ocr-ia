# Spec de base de datos — OCR para ahorrar tokens (OCR-001)

> **Versión:** 1.0 · 2026-12-02 · Estado: **APROBADO** · 2026-12-02
> **Deriva de:** `ocr-functional.md` v1.0 (aprobada).
> **Siguiente documento:** `ocr-api.md` + `ocr-front.md`.
> **Norma:** `docs/guias/db-guide.md` (2026-11).

---

## 1. Resolución: no aplica al MVP

El MVP **no usa base de datos**: sin tablas, stored functions, migraciones ni conexión a PostgreSQL.

## 2. Justificación

Ningún requisito del MVP necesita guardar ni consultar datos.

| Requisito | Qué hace | ¿Persiste? |
|---|---|---|
| RQ-01 | Cargar la imagen | No: vive en el navegador y en la memoria de `api` |
| RQ-02 | Preparar la imagen | No: copia en memoria |
| RQ-03 | OCR local | No: los datos de idioma son archivos de la instalación, no datos de negocio |
| RQ-04 | Limpiar el texto | No |
| RQ-05 | Copiar al portapapeles | No |
| RQ-06 | Calcular tokens y ahorro | No: se calcula en cada conversión |
| RQ-11 | Privacidad | Se cumple mejor sin guardar nada: la imagen y el texto se descartan al responder |

Además:
- **P-3:** sin login, así que no hay tablas de autenticación (db-guide §13). Desviación DV-02, aprobada.
- **P-4:** sin historial de conversiones en el MVP.
- La configuración (tamaño máximo, idiomas) va en variables de entorno o constantes.

Crear una BD solo para cumplir la guía agregaría PostgreSQL, migraciones y secretos sin ningún dato que guardar.

## 3. Consecuencias en las otras capas

| Qué normalmente existe | En el MVP |
|---|---|
| `api/migrations/`, `dbmate`, `DATABASE_URL` | No se crean |
| `pg`, `utils/database.ts`, `utils/dbError.ts` | No se crean |
| `queries/` y `models/` | Los reemplaza `engines/` (DV-04) |
| Variables `DB_*` | No se definen |
| `testConnection()` y estado de BD en `/health` | Se omiten (DV-02) |
| Contrato jsonb ↔ API | El contrato nace en la API: interface ↔ interface del front |
| Reglas `DB*`, `MIG001` y `SYNC001` de `check-standards` | Sin nada que revisar |

## 4. Cuándo se reactiva

| Disparador | Qué implicaría |
|---|---|
| Historial de conversiones (P-4, evaluar en V3) | Tabla de conversiones. Decidir antes si se guarda el texto, porque puede contener datos sensibles |
| Usuarios o login | Tablas y funciones de auth (db-guide §13) y se revierte DV-02 |
| Procesamiento por tareas (V3: carpetas, PDF extensos) | Evaluar si el estado de las tareas necesita persistir |

En cualquiera de esos casos se escribe una spec de BD nueva y aplica db-guide completa: schema `app`, tablas (§2), soft delete (§3), funciones `jsonb` (§5, §7), errores con SQLSTATE (§6) y migraciones con dbmate.

## 5. Criterios de aceptación
| ID | Criterio | Prueba |
|---|---|---|
| CA-DB-1 | `api` arranca y convierte una imagen sin PostgreSQL instalado ni variables `DB_*` | arranque y prueba de integración |
| CA-DB-2 | El repositorio no contiene migraciones ni la dependencia `pg` | revisión de `package.json` y carpetas |
