# Referencia Técnica — Base de Datos (PostgreSQL)

> **Versión:** 2026-11 — Errores como excepciones con SQLSTATE (reemplaza el envoltorio `{ status, data }`); fechas `timestamptz`; auth con refresh tokens SHA-256, blacklist verificada y CRUD de usuarios
> **Stack:** PostgreSQL 16+ · Schema `app` · Stored Procedures en PL/pgSQL · Soft Delete
> **Propósito:** Guía definitiva de la capa de base de datos. Explica las convenciones, patrones adoptados y cómo agregar nuevas entidades.

---

## Tabla de Contenidos

1. [Visión General](#1-visión-general)
2. [Schema y Convenciones de Tablas](#2-schema-y-convenciones-de-tablas)
3. [Soft Delete](#3-soft-delete)
4. [Patrón Opcional: Entidades de Rol Compartidas](#4-patrón-opcional-entidades-de-rol-compartidas)
5. [Stored Functions — Convenciones](#5-stored-functions--convenciones)
6. [Formato de Respuesta y Manejo de Errores](#6-formato-de-respuesta-y-manejo-de-errores)
   - 6.1 [Ejecución correcta](#61-ejecución-correcta)
   - 6.2 [Ejecución con error (SQLSTATE)](#62-ejecución-con-error-sqlstate)
   - 6.3 [Catálogo de códigos de error](#63-catálogo-de-códigos-de-error)
   - 6.4 [Capturar excepciones específicas (nunca `WHEN OTHERS`)](#64-capturar-excepciones-específicas-nunca-when-others)
   - 6.5 [Ejemplos de ejecución](#65-ejemplos-de-ejecución)
7. [Patrones de Funciones](#7-patrones-de-funciones)
   - 7.1 [get\_all](#71-get_all)
   - 7.2 [get\_by\_id](#72-get_by_id)
   - 7.3 [get\_by\_fields (filtros opcionales)](#73-get_by_fields-filtros-opcionales)
   - 7.4 [upsert (INSERT ON CONFLICT)](#74-upsert-insert-on-conflict)
   - 7.5 [delete\_by\_id (soft delete)](#75-delete_by_id-soft-delete)
   - 7.6 [build\_\* (funciones auxiliares de construcción)](#76-build_-funciones-auxiliares-de-construcción)
8. [Funciones de Relaciones Many-to-Many](#8-funciones-de-relaciones-many-to-many)
9. [Funciones con Documentos Anidados (header + details)](#9-funciones-con-documentos-anidados-header--details)
10. [Funciones de Alto Nivel (from\_document)](#10-funciones-de-alto-nivel-from_document)
11. [Normalización de Datos de Entrada](#11-normalización-de-datos-de-entrada)
12. [Llamada a Funciones desde el Backend](#12-llamada-a-funciones-desde-el-backend)
13. [Tablas y Funciones de Autenticación](#13-tablas-y-funciones-de-autenticación)
14. [Cómo Agregar una Nueva Entidad](#14-cómo-agregar-una-nueva-entidad)

---

## 1. Visión General

Toda la lógica de acceso a datos reside en **stored functions PL/pgSQL** dentro del schema `app`. El backend nunca escribe SQL ad-hoc; siempre invoca una función del schema.

```
Backend (Model) → SELECT app.entity_action(...) → Stored Function → Tabla(s)
```

Este diseño centraliza las reglas de negocio de datos (validaciones, normalización, joins) en la BD, simplifica el backend y permite reutilizar lógica entre distintos consumidores.

> 💡 **¿Qué es una stored function (función almacenada)?**
> Es un bloque de código SQL/PL-pgSQL que se guarda *dentro* de la base de datos (no en el backend) y se ejecuta cuando algo la invoca con `SELECT app.nombre_funcion(...)`. La diferencia con escribir SQL directamente en el backend es que la lógica vive en un solo lugar, versionado junto al schema, y cualquier aplicación que se conecte a esa BD puede reutilizarla sin duplicar código. En este proyecto, *todo* el acceso a datos pasa por funciones — nunca se ejecuta un `SELECT * FROM tabla` directo desde el backend.
>
> 💡 **¿Qué es PL/pgSQL?**
> Es el lenguaje procedural de PostgreSQL (similar en espíritu a un lenguaje de programación: tiene variables, `IF`, loops, manejo de errores) que permite escribir lógica más compleja que un simple `SELECT`. Se usa dentro de las stored functions cuando se necesita más que una sola consulta — por ejemplo, validar algo antes de insertar, o encadenar varias operaciones.
>
> 💡 **¿Qué es un schema?**
> Un schema es como una "carpeta" dentro de la base de datos que agrupa tablas y funciones relacionadas. `app` es el nombre del schema usado en este proyecto; todas las tablas y funciones se referencian con el prefijo `app.` (ej. `app.users`, `app.entity_get_all()`). Sirve para organizar y evitar colisiones de nombres, especialmente si la misma BD tiene otros schemas (ej. `public`, `audit`).

---

## 2. Schema y Convenciones de Tablas

Todas las tablas viven en el schema `app`.

**Columnas estándar de toda tabla:**

| Columna      | Tipo        | Descripción                                      |
|--------------|-------------|--------------------------------------------------|
| `id`         | `uuid`      | PK, generado con `gen_random_uuid()`             |
| `created_at` | `timestamptz` | Fecha de creación, `NOT NULL DEFAULT now()`    |
| `updated_at` | `timestamptz` | Fecha de última modificación, `NULL` al crear  |
| `deleted_at` | `timestamptz` | Fecha de borrado lógico; `NULL` = registro activo |

**Fechas siempre `timestamptz`** (nunca `timestamp` sin zona). Así cada fecha representa un instante exacto y el JSON la entrega con su desfase horario (`"2026-11-09T16:52:09.039803-03:00"`), sin ambigüedad en los cambios de horario de verano. La zona con la que se *muestran* las fechas la define la sesión: el backend fija `timezone=America/Santiago` en el pool de conexiones (`api-guide.md`, sección 9).

> 💡 **¿Qué es una PK (Primary Key / clave primaria)?**
> Es la columna (o combinación de columnas) que identifica de forma única a cada fila de una tabla. No puede repetirse ni estar vacía. Aquí, toda tabla usa `id` como PK.
>
> 💡 **¿Qué es un UUID?**
> Es un identificador único de 128 bits (se ve como `a1b2c3d4-...`) generado de forma prácticamente irrepetible sin necesidad de coordinación central. Se usa en vez de un número autoincremental (`1, 2, 3...`) porque permite generar el ID *antes* de insertar (útil cuando el backend necesita conocer el ID de antemano) y porque no revela información sobre cuántos registros existen ni el orden de creación. `gen_random_uuid()` es la función de PostgreSQL que genera uno nuevo cada vez que se llama.
>
> 💡 **¿Qué es un timestamp, y por qué `timestamptz`?**
> Es un tipo de dato que almacena fecha y hora. Se usa para registrar *cuándo* ocurrió algo (creación, última modificación, borrado lógico). Que una columna timestamp sea `NULL` aquí tiene un significado especial: por ejemplo, `updated_at = NULL` significa "nunca se ha modificado desde que se creó", y `deleted_at = NULL` significa "el registro está activo" (ver sección 3).
>
> PostgreSQL tiene dos variantes: `timestamp` guarda una fecha y hora "de reloj de pared" sin zona horaria (no se sabe si `10:00` era en Chile o en UTC), y `timestamptz` (*timestamp with time zone*) guarda un instante exacto en el tiempo y lo muestra convertido a la zona de la sesión. Con `timestamp`, una hora que se repite al cambiar el horario de verano queda ambigua; con `timestamptz` no.

**Índices únicos:** se definen sobre los campos que identifican naturalmente al registro (e.g., un código o identificador externo único, o una combinación de FKs + período para entidades que representan un registro recurrente en el tiempo).

> 💡 **¿Qué es un índice (y un índice único)?**
> Un índice es una estructura auxiliar que PostgreSQL mantiene para encontrar filas rápidamente sin tener que recorrer toda la tabla — es similar al índice de un libro: en vez de leer página por página, saltas directo a donde está lo que buscas. Un **índice único** además impone una regla: no pueden existir dos filas con el mismo valor (o misma combinación de valores) en esas columnas. Por ejemplo, un índice único sobre `email` garantiza que nunca habrá dos usuarios con el mismo correo. Esta misma propiedad es la que después usa `ON CONFLICT` en los upserts (ver sección 7.4) para decidir si insertar o actualizar.
>
> 💡 **¿Qué es un FK (Foreign Key / clave foránea)?**
> Es una columna que referencia el `id` de otra tabla, estableciendo una relación entre ambas. Por ejemplo, si la tabla `order` tiene una columna `customer_id` que apunta a `customer.id`, decimos que `customer_id` es un FK. Esto es lo que permite "conectar" tablas entre sí y hacer `JOIN` (ver sección 7.3) para traer datos relacionados en una sola consulta.

**Naming:**
- Tablas: `snake_case` en singular (`attendance_record`, `employment_contract`)
  - **Excepción documentada — tablas de autenticación:** `users`, `refresh_tokens` y `token_blacklist` van en plural. `user` es palabra reservada en PostgreSQL (`CREATE TABLE app.user` exige comillas en cada uso), y las otras dos se mantienen en plural por coherencia con ella. Sus funciones sí usan el prefijo singular (`user_get_by_email`, `user_refresh_token_insert`).
- Columnas: `snake_case`
- Funciones: `{entidad}_{acción}` (`entity_get_all`, `entity_upsert`)

---

## 3. Soft Delete

**Nunca se hacen DELETE físicos** sobre entidades de negocio. El borrado lógico se implementa seteando `deleted_at = now()`.

> **Única excepción:** las tablas de tokens (`refresh_tokens`, `token_blacklist`) no son entidades de negocio; sus filas expiradas se eliminan físicamente con la limpieza periódica (sección 13.6).

Todas las queries filtran `WHERE deleted_at IS NULL` para considerar sólo registros activos. Las funciones de upsert también resetean `deleted_at = NULL` al reactivar un registro previamente eliminado.

> 💡 **¿Qué es soft delete (borrado lógico) y por qué no se usa DELETE?**
> Un `DELETE` físico (`DELETE FROM tabla WHERE id = ...`) elimina la fila para siempre — no hay vuelta atrás, y cualquier otra tabla que tenga un FK apuntando a esa fila queda rota o bloqueada. El **soft delete** en cambio no borra nada: solo marca la fila como "eliminada" rellenando la columna `deleted_at` con la fecha/hora actual. El registro sigue físicamente en la tabla, pero todas las consultas lo ignoran filtrando `WHERE deleted_at IS NULL`.
>
> Ventajas de este enfoque: se puede "deshacer" un borrado (reactivando con `deleted_at = NULL`), se mantiene el historial completo para auditoría, y no se rompen las relaciones con otras tablas. La desventaja es que el desarrollador debe **recordar siempre** agregar `AND deleted_at IS NULL` en cada consulta — si se olvida, aparecerán registros que deberían estar "borrados". Por eso en este proyecto esa condición está encapsulada dentro de las stored functions, para que nadie tenga que acordarse de ponerla manualmente cada vez.

```sql
-- Borrar (soft delete)
UPDATE app.entity SET deleted_at = now() WHERE id = p_id AND deleted_at IS NULL;

-- Reactivar (dentro de un upsert ON CONFLICT)
DO UPDATE SET updated_at = now(), deleted_at = NULL;
```

---

## 4. Patrón Opcional: Entidades de Rol Compartidas

> Esta sección describe un **patrón**, no una regla obligatoria. Aplica solo si tu dominio tiene el problema que resuelve; si no, se omite por completo.

Es común que una misma entidad base (e.g., una organización, una persona, un producto) cumpla **distintos roles** según el contexto, y que esos roles tengan sus propias relaciones y reglas. En vez de duplicar la tabla base por cada rol, se modela como:

```
base_entity ←── role_a   (rol 1 sobre la entidad base)
base_entity ←── role_b   (rol 2 sobre la entidad base)
```

> 💡 **¿Qué es una relación 1:1 (uno a uno)?**
> Significa que cada fila de la tabla A corresponde a, como máximo, una fila de la tabla B (y viceversa). En este patrón, cada `organization` tiene a lo sumo un registro en `role_a`. Se garantiza con un índice único sobre la columna FK (ej. `organization_id`), como se ve más abajo.

Ejemplo abstracto: una tabla `organization` (datos comunes: nombre, identificador fiscal, dirección) y dos tablas de rol, `role_a` y `role_b`, cada una con un FK 1:1 a `organization`. Una misma organización puede tener ambos roles simultáneamente.

```sql
CREATE TABLE app.organization (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tax_id     varchar NOT NULL,                 -- identificador natural (normalizado con UPPER(TRIM()))
    name       varchar NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NULL,
    deleted_at timestamptz NULL
);
CREATE UNIQUE INDEX organization_idx ON app.organization USING btree (tax_id);

CREATE TABLE app.role_a (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES app.organization (id),
    -- ...atributos propios del rol...
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NULL,
    deleted_at      timestamptz NULL
);
-- Índice único sobre el FK: garantiza la relación 1:1 y es la clave del ON CONFLICT (sección 7.4, patrón C)
CREATE UNIQUE INDEX role_a_idx ON app.role_a USING btree (organization_id);
```

**Relaciones N:M entre roles:** cuando dos roles se relacionan entre sí (e.g., `role_a` trabaja con múltiples `role_b` y viceversa), se modela con una tabla de junction estándar (ver sección 8), nunca con FKs directos en las tablas de rol.

**Upsert en dos pasos (entidad base + rol):** ver sección 7.4, patrón C. El upsert del rol siempre delega primero en el upsert de la entidad base, y luego crea/reactiva el registro de rol asociado.

**Cuándo usar este patrón:**
- La entidad base tiene datos que se repetirían si se duplicara por rol (evita inconsistencia de datos).
- Los roles tienen atributos y relaciones propias que no aplican a la entidad base en general.
- Una misma entidad base puede necesitar más de un rol simultáneamente.

**Cuándo NO usar este patrón:**
- Si cada "rol" es en realidad una entidad completamente distinta sin atributos compartidos — ahí van tablas independientes sin esta indirección.
- Si solo existe un rol posible por entidad base — un FK simple o un campo `type` alcanza, sin necesidad de tablas de rol separadas.

---

## 5. Stored Functions — Convenciones

- **Lenguaje:** `plpgsql` por defecto; puede usarse `LANGUAGE sql` para funciones de una sola sentencia sin lógica condicional. `STABLE` solo en funciones de lectura pura.
- **Security:** todas las funciones se declaran `SECURITY DEFINER` **y** `SET search_path = app, pg_temp` (sin el `search_path` fijo, quien llama podría crear objetos en otro schema que la función usaría con permisos del owner).
- **Retorno:** siempre `RETURNS jsonb`, y el jsonb **es el resultado** (la entidad, o un array de entidades). Nunca `SETOF` ni `TABLE`, y nunca un envoltorio `{ status, data }`.
- **Parámetros:** con prefijo `p_` (`p_id`, `p_period`). Variables locales con prefijo `v_` (`v_id`, `v_result`). En los upserts, `p_id` va **siempre primero** (nullable).
- **Manejo de errores:** los errores **se lanzan, no se retornan**. Las reglas de negocio usan `RAISE EXCEPTION ... USING ERRCODE = 'APxxx'` (ver sección 6.3) y los errores de integridad (unique, FK, check) se dejan propagar con su SQLSTATE nativo. **Prohibido `EXCEPTION WHEN OTHERS`.**

> 💡 **¿Qué es `STABLE`?**
> Es una "promesa" que se le hace a PostgreSQL: esta función no modifica datos, y si se llama varias veces con los mismos parámetros dentro de la misma consulta, siempre devuelve el mismo resultado. Esto le permite al motor optimizar mejor (por ejemplo, evitar recalcular lo mismo dos veces). Se usa en funciones de **solo lectura** (`get_all`, `get_by_id`). Las funciones que insertan, actualizan o eliminan datos **no** deben marcarse `STABLE`, porque sí modifican el estado de la BD.
>
> 💡 **¿Qué es `SECURITY DEFINER`?**
> Por defecto, una función se ejecuta con los permisos de quien la *llama*. `SECURITY DEFINER` cambia eso: la función se ejecuta con los permisos de quien la *creó* (el "owner" de la función). Esto es útil porque permite que el backend se conecte con un usuario de BD con permisos limitados (que no puede leer las tablas directamente), y aun así pueda ejecutar estas funciones, que internamente sí tienen los permisos necesarios. Es un patrón de seguridad: se cierra el acceso directo a las tablas y se abre solo a través de funciones controladas. La contraparte (`SECURITY INVOKER`, que es el default) sería usar los permisos de quien llama.
>
> 💡 **¿Qué es `RETURNS jsonb` (vs `JSON`, `SETOF`, `TABLE`)?**
> `jsonb` es el tipo de dato de PostgreSQL para almacenar y devolver JSON. Existe también `json` (texto JSON sin procesar) y `jsonb` (JSON ya parseado a un formato binario interno, más eficiente para consultar y manipular, aunque ligeramente más lento de escribir). Aquí se prefiere `jsonb` porque permite, por ejemplo, navegar el resultado con operadores como `->>'id'` desde el propio SQL (lo que usan las funciones orquestadoras para encadenar llamadas). `SETOF` y `TABLE` son otras formas de hacer que una función devuelva múltiples filas "como si fuera una tabla", pero ese formato es más difícil de consumir desde un backend que espera un único valor JSON — por eso aquí se evitan y todo se empaqueta como un único valor `jsonb` (un objeto o un array).
>
> 💡 **¿Qué es `RAISE EXCEPTION ... USING ERRCODE`?**
> Es la forma de "lanzar" un error desde PL/pgSQL — equivalente a un `throw` en JavaScript. La función se detiene en ese punto, no retorna nada, y la transacción en curso queda abortada (nada de lo que se hizo en ella se guarda). `ERRCODE` asigna un **SQLSTATE**: un código de 5 caracteres que identifica el tipo de error de forma estable (por ejemplo `23505` = violación de unicidad). El backend recibe el error con ese código y decide qué hacer, sin tener que interpretar el texto del mensaje.
>
> 💡 **¿Por qué no se usa `EXCEPTION WHEN OTHERS`?**
> `EXCEPTION WHEN OTHERS` atrapa *cualquier* error y permite retornar un valor "normal" en su lugar (por ejemplo `{ status: 'error', message: SQLERRM }`). Parece cómodo, pero tiene tres problemas graves: (1) para PostgreSQL la función terminó bien, así que la transacción **no** se aborta y cada llamador debe acordarse de revisar el `status` (si lo olvida, un error se convierte en datos vacíos); (2) `SQLERRM` es texto libre, por lo que el backend no puede distinguir un duplicado de un bug sin parsear el mensaje; (3) cada bloque `EXCEPTION` abre una subtransacción, con costo de rendimiento. Ver sección 6.

```sql
CREATE OR REPLACE FUNCTION app.entity_action(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER            -- STABLE solo para lecturas puras
SET search_path = app, pg_temp     -- obligatorio junto a SECURITY DEFINER
AS $function$
DECLARE
    v_result JSONB;
BEGIN
    -- lógica aquí

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Entidad no encontrada'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('id=%s', p_id);
    END IF;

    RETURN v_result;               -- éxito: el jsonb es el resultado
END;
$function$;
```

---

## 6. Formato de Respuesta y Manejo de Errores

Una función tiene **solo dos resultados posibles**:

| Resultado | Qué ocurre en PostgreSQL | Qué recibe el backend (`node-pg`) |
|---|---|---|
| **Éxito** | La función retorna un `jsonb` | La promesa de `pool.query` **se resuelve**; el valor está en `result.rows[0].data` |
| **Error** | La función lanza una excepción con un SQLSTATE | La promesa **se rechaza** con un error cuyo `err.code` identifica el tipo de error |

No existe un tercer estado: no hay `{ status: 'error' }` dentro de un resultado exitoso. Si la promesa se resolvió, el dato es válido; si se rechazó, `err.code` dice qué pasó.

> 💡 **¿Qué es `jsonb_build_object`?**
> Es una función de PostgreSQL que construye un objeto JSON directamente desde SQL, recibiendo pares clave-valor: `jsonb_build_object('id', t.id, 'name', t.name)` produce `{"id": "...", "name": "..."}`. Es la pieza central de todas las funciones de este proyecto, ya que permite armar la respuesta JSON sin salir de SQL.

### 6.1 Ejecución correcta

El `jsonb` retornado **es el resultado**, sin envoltorio:

| Tipo de función | Retorna | Ejemplo |
|---|---|---|
| `get_by_id`, `upsert` | Un objeto (la entidad) | `{"id": "...", "name": "...", "createdAt": "...", "updatedAt": null}` |
| `get_all`, `get_by_fields` | Un array (vacío si no hay datos, **nunca `null`**) | `[{...}, {...}]` o `[]` |
| `delete_by_id` | Un array con la lista actualizada (`get_all`) | `[{...}]` |

> Una lista vacía **no es un error**: `get_all` y `get_by_fields` retornan `[]` cuando no hay coincidencias.

**Claves en camelCase:** las funciones mapean siempre `snake_case` de BD a `camelCase` en el JSON (`created_at` → `"createdAt"`, `business_name` → `"businessName"`, `password_hash` → `"passwordHash"`).

> 💡 **¿Por qué `snake_case` en la BD pero `camelCase` en el JSON?**
> Son simplemente convenciones de nombres distintas para mundos distintos: `snake_case` (palabras separadas por guion bajo, todo minúscula) es la convención habitual en SQL/PostgreSQL; `camelCase` (sin separadores, cada palabra nueva empieza en mayúscula) es la convención habitual en JavaScript/TypeScript. Como el JSON que devuelven las funciones lo consume directamente el backend en TypeScript, se traduce el nombre de cada columna en el momento de construir el JSON (`'createdAt', t.created_at`) para que el objeto ya llegue con el formato que espera el código del backend, sin necesidad de una capa de transformación adicional. **Nunca usar `row_to_json(t)` sobre columnas sin alias**: devolvería las claves en `snake_case`.

### 6.2 Ejecución con error (SQLSTATE)

Los errores tienen dos orígenes, y ambos llegan al backend de la misma forma (una excepción con `code`):

1. **Reglas de negocio** — la función las detecta y las lanza explícitamente con un código propio de la clase `AP`:
   ```sql
   RAISE EXCEPTION 'Área no encontrada'
       USING ERRCODE = 'AP404',
             DETAIL  = format('id=%s', p_id);
   ```
2. **Integridad de datos** — PostgreSQL los lanza solo (índice único, FK, `CHECK`, tipo inválido) con su SQLSTATE nativo. **No se capturan**: se dejan propagar.

Cuando una función lanza una excepción:
- No retorna ningún valor.
- La **transacción en curso queda abortada**: nada de lo que se hizo en ella se guarda. Esto incluye lo que hicieron otras funciones llamadas antes dentro de la misma transacción o de la misma función orquestadora (secciones 7.4-C, 9 y 10).
- El backend recibe un error con estos campos (`node-pg`):

| Campo | Contenido | Ejemplo |
|---|---|---|
| `code` | SQLSTATE (identifica el error) | `AP404`, `23505` |
| `message` | Mensaje principal | `Área no encontrada` |
| `detail` | Información adicional (para logs) | `id=0000...`, `Key (name)=(X) already exists.` |
| `constraint` | Constraint violado (solo errores de integridad) | `area_name_idx` |
| `table` / `schema` | Tabla afectada (solo errores de integridad) | `area` / `app` |
| `where` | Pila de llamadas PL/pgSQL | `PL/pgSQL function area_upsert(...) line 15 at RAISE` |

### 6.3 Catálogo de códigos de error

Los códigos propios usan la clase **`AP`**, que PostgreSQL no utiliza. El número imita al código HTTP equivalente para facilitar la lectura.

**Códigos propios (lanzados con `RAISE EXCEPTION ... USING ERRCODE`):**

| SQLSTATE | Significado | Cuándo lanzarlo | HTTP (backend) |
|---|---|---|---|
| `AP404` | No encontrado | El registro no existe o está soft-deleted | 404 |
| `AP409` | Conflicto de negocio | Duplicado lógico, estado que no permite la operación | 409 |
| `AP422` | Validación de negocio | Parámetros inválidos según reglas de dominio (ej. falta un filtro obligatorio) | 400 |

**Códigos nativos de PostgreSQL (no se lanzan a mano, solo se mapean):**

| SQLSTATE | Nombre | Origen típico | HTTP (backend) |
|---|---|---|---|
| `23505` | `unique_violation` | Índice único | 409 |
| `23503` | `foreign_key_violation` | FK inexistente o registro en uso | 409 |
| `23502` | `not_null_violation` | Columna `NOT NULL` recibió `NULL` | 400 |
| `23514` | `check_violation` | `CHECK` constraint | 400 |
| `22P02` | `invalid_text_representation` | UUID, número o booleano mal formado | 400 |
| `22001` | `string_data_right_truncation` | Texto más largo que el `varchar(n)` | 400 |
| *cualquier otro* | — | Bug o problema de infraestructura | 500 |

**Reglas:**
- El **`message`** de un error `AP` llega al usuario final: escribirlo en español, claro y sin detalles internos.
- El **`DETAIL`** es para diagnóstico (logs): ids, valores recibidos, etc. Nunca llega al cliente.
- Los mensajes de los errores **nativos** nunca llegan al cliente (contienen nombres de tablas y constraints); el backend los reemplaza por un mensaje genérico.
- Un código nuevo se agrega **en este catálogo y en `mapDbError` del backend** (`api-guide.md`, sección 21) al mismo tiempo.

### 6.4 Capturar excepciones específicas (nunca `WHEN OTHERS`)

En casos puntuales conviene capturar un error nativo **específico** para relanzarlo como un error `AP` con un mensaje de negocio más claro. Se captura por nombre de condición, nunca con `WHEN OTHERS`, y siempre se **relanza** (nunca se retorna un valor):

```sql
BEGIN
    INSERT INTO app.area (id, name) VALUES (gen_random_uuid(), UPPER(TRIM(p_name)))
    RETURNING id INTO v_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Ya existe un área con ese nombre'
        USING ERRCODE = 'AP409',
              DETAIL  = format('name=%s', p_name);
END;
```

> Cada bloque `EXCEPTION` abre una subtransacción (tiene costo). Usarlo solo cuando el mensaje específico aporta valor; en la mayoría de los casos basta con dejar que el `23505` propague y que el backend lo traduzca a un 409 genérico. Cuando sea posible, preferir `ON CONFLICT` (sección 7.4), que no requiere subtransacción.

| ✅ Permitido | ❌ Prohibido |
|---|---|
| `EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION ... USING ERRCODE = 'AP409'` | `EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('status', 'error', ...)` |
| Dejar propagar errores nativos | Retornar `NULL` o `'{}'` para indicar un error |
| `RAISE EXCEPTION ... USING ERRCODE = 'AP404'` | `RAISE EXCEPTION 'texto'` sin `ERRCODE` (llega como `P0001`, no identificable) |

### 6.5 Ejemplos de ejecución

Ejemplos con `app.area_upsert(p_id, p_name)` (ver patrón A en la sección 7.4). Para ver el SQLSTATE en `psql`, activar `\set VERBOSITY verbose`.

**Caso 1 — Ejecución correcta:**
```sql
SELECT app.area_upsert(NULL, 'Tecnología') AS data;
```
```
                                                   data
----------------------------------------------------------------------------------------------------------
 {"id": "550e8400-e29b-41d4-a716-446655440000", "name": "TECNOLOGÍA", "createdAt": "2026-11-09T10:15:00.604069-03:00", "updatedAt": null}
(1 row)
```

**Caso 2 — Error de negocio (`AP404`): actualizar un registro inexistente:**
```sql
\set VERBOSITY verbose
SELECT app.area_upsert('00000000-0000-0000-0000-000000000000', 'Ventas') AS data;
```
```
ERROR:  AP404: Área no encontrada
DETAIL:  id=00000000-0000-0000-0000-000000000000
CONTEXT:  PL/pgSQL function area_upsert(uuid,character varying) line 26 at RAISE
```

**Caso 3 — Error de negocio (`AP409`): crear un nombre que ya existe activo:**
```sql
SELECT app.area_upsert(NULL, 'tecnología ') AS data;   -- se normaliza a 'TECNOLOGÍA'
```
```
ERROR:  AP409: Ya existe un área con ese nombre
DETAIL:  name=TECNOLOGÍA
CONTEXT:  PL/pgSQL function area_upsert(uuid,character varying) line 15 at RAISE
```

**Caso 4 — Error nativo (`23505`): renombrar un área con un nombre ya usado por otra:**
```sql
SELECT app.area_upsert('550e8400-e29b-41d4-a716-446655440000', 'Ventas') AS data;
```
```
ERROR:  23505: duplicate key value violates unique constraint "area_name_idx"
DETAIL:  Key (name)=(VENTAS) already exists.
CONTEXT:  SQL statement "UPDATE app.area
    SET name = v_name, updated_at = now()
    WHERE id = p_id AND deleted_at IS NULL
    RETURNING id"
PL/pgSQL function area_upsert(uuid,character varying) line 20 at SQL statement
SCHEMA NAME:  app
TABLE NAME:  area
CONSTRAINT NAME:  area_name_idx
```

> En los casos 2, 3 y 4 la consulta no retorna filas y la transacción queda abortada. El backend (`api-guide.md`, sección 21) traduce `AP404` → 404, `AP409` → 409 y `23505` → 409 con un mensaje genérico.

---

## 7. Patrones de Funciones

### 7.1 `get_all`

Retorna un array con todos los registros activos, ordenados. Nunca requiere parámetros. Siempre devuelve `[]` (array vacío) cuando no hay datos, nunca `null`.

> 💡 **¿Qué es `COALESCE`?**
> Es una función que recibe varios valores y devuelve el primero que **no** sea `NULL`. Aquí se usa como red de seguridad: `jsonb_agg(...)` (la función que junta varias filas en un array JSON) devuelve `NULL` si no hay ninguna fila, lo cual sería confuso para el backend (¿es un error, o simplemente no hay datos?). `COALESCE(jsonb_agg(...), '[]'::JSONB)` dice "si el resultado es NULL, usa un array vacío en su lugar" — así el backend siempre recibe un array, nunca `null`, sin importar si hay 0 o 1000 registros.

```sql
CREATE OR REPLACE FUNCTION app.entity_get_all()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id',        t.id,
                'name',      t.name,
                'createdAt', t.created_at,
                'updatedAt', t.updated_at
            )
            ORDER BY t.name ASC NULLS LAST
        )
        FROM app.entity t
        WHERE t.deleted_at IS NULL
    ), '[]'::JSONB);
END;
$function$;
```

> **Paginación (cuando se necesite):** en vez de un array, retornar un objeto `{ "items": [...], "total": n }` y documentarlo en la interface del backend. Mientras no haya paginación, `get_all` retorna el array directamente.

### 7.2 `get_by_id`

Busca un registro por PK. Si no existe o está eliminado, **lanza `AP404`**.

```sql
CREATE OR REPLACE FUNCTION app.entity_get_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE
    v_result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id',        t.id,
        'name',      t.name,
        'createdAt', t.created_at,
        'updatedAt', t.updated_at
    )
    INTO v_result
    FROM app.entity t
    WHERE t.id = p_id AND t.deleted_at IS NULL;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Registro no encontrado'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('entity id=%s', p_id);
    END IF;

    RETURN v_result;
END;
$function$;
```

> Si el backend envía un `p_id` que no es un UUID válido, PostgreSQL lanza `22P02` antes de ejecutar la función; no hace falta validarlo dentro.

### 7.3 `get_by_fields` (filtros opcionales)

Para entidades con múltiples filtros opcionales (típicamente reportes o listados acotados por contexto). **Requiere al menos un filtro** para evitar full-table scans sin límite; si no se envía ninguno, **lanza `AP422`**. Cuando el parámetro es `NULL`, el filtro se omite dinámicamente. Sin coincidencias retorna `[]` (no es un error).

> 💡 **¿Qué es un `JOIN`?**
> Es la operación que combina filas de dos (o más) tablas relacionadas mediante sus FKs, en una sola consulta. Por ejemplo, `FROM entity e LEFT JOIN category c ON c.id = e.category_id` dice: "para cada fila de `entity`, busca la fila correspondiente en `category` (donde el id coincida) y trae sus columnas también". El tipo `INNER JOIN` solo incluye filas que tienen coincidencia en ambas tablas; `LEFT JOIN` incluye todas las filas de la tabla izquierda aunque no haya coincidencia en la derecha (en ese caso, las columnas de la derecha vienen en `NULL`).
>
> 💡 **¿Qué es un "filtro dinámico" (`IS NULL OR campo = valor`)?**
> Es una técnica para que una sola función soporte combinaciones flexibles de filtros sin tener que escribir una función distinta por cada combinación posible. La condición `(p_owner_id IS NULL OR e.owner_id = p_owner_id)` se lee como: "si no me pasaron `p_owner_id`, ignora este filtro (deja pasar todas las filas); si sí me lo pasaron, exige que coincida". Al combinar varias de estas condiciones con `AND`, cada parámetro `NULL` simplemente "desaparece" de la búsqueda, y solo los parámetros con valor real restringen el resultado. Por eso casi siempre se exige al menos un filtro no nulo: si todos fueran `NULL`, la condición completa sería siempre verdadera y la consulta devolvería toda la tabla sin límite.

```sql
CREATE OR REPLACE FUNCTION app.entity_get_by_fields(
    p_owner_id    uuid    DEFAULT NULL,
    p_category_id uuid    DEFAULT NULL,
    p_status      varchar DEFAULT NULL,
    p_period      varchar DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    -- Guard: al menos un filtro requerido
    IF p_owner_id IS NULL AND p_category_id IS NULL
       AND p_status IS NULL AND p_period IS NULL THEN
        RAISE EXCEPTION 'Debe indicar al menos un filtro'
            USING ERRCODE = 'AP422';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(row_data ORDER BY (row_data->>'period') DESC NULLS LAST)
        FROM (
            SELECT jsonb_build_object(
                'id',       e.id,
                'period',   e.period,
                'status',   e.status,
                -- joins anidados aquí, si la entidad referencia otras tablas...
                'category', jsonb_build_object('id', c.id, 'name', c.name)
            ) AS row_data
            FROM app.entity e
            LEFT JOIN app.category c ON c.id = e.category_id
            WHERE e.deleted_at IS NULL
              AND (p_owner_id    IS NULL OR e.owner_id    = p_owner_id)
              AND (p_category_id IS NULL OR e.category_id = p_category_id)
              AND (p_status      IS NULL OR e.status      = p_status)
              AND (p_period      IS NULL OR e.period      = UPPER(TRIM(p_period)))
        ) sub
    ), '[]'::JSONB);
END;
$function$;
```

**Filtros de rango de fechas:** para entidades con `start_date`/`end_date`, se usa overlap:
```sql
AND (p_from IS NULL OR e.end_date   >= p_from)
AND (p_to   IS NULL OR e.start_date <= p_to)
```

### 7.4 `upsert` (INSERT ON CONFLICT)

Patrón central: un solo endpoint que crea o actualiza. **`p_id` va siempre como primer parámetro**: `NULL` = crear, UUID = actualizar. Retorna la entidad resultante (vía `get_by_id`).

> 💡 **¿Qué es un "upsert" y qué es `ON CONFLICT`?**
> "Upsert" es la combinación de "update" + "insert": una sola operación que inserta una fila nueva si no existe, o la actualiza si ya existe — sin que quien llama tenga que averiguar primero cuál de los dos casos aplica. PostgreSQL lo implementa con la cláusula `ON CONFLICT`: se intenta hacer un `INSERT` normal, y *si* eso choca contra un índice único o una PK ya existente (un "conflicto"), en vez de fallar con un error, se ejecuta la alternativa indicada (`DO UPDATE SET ...` para actualizar, o `DO NOTHING` para simplemente ignorar el conflicto sin hacer nada). Esto es justamente por lo que en la sección 2 se insiste tanto en los índices únicos: son los que definen *qué* combinación de columnas dispara el "conflicto" que activa el `ON CONFLICT`.
>
> 💡 **¿Qué es `EXCLUDED`?**
> Dentro de un `ON CONFLICT DO UPDATE`, `EXCLUDED` es una palabra especial que representa "los valores que se intentaron insertar" (la fila que causó el conflicto). Por ejemplo, `SET name = EXCLUDED.name` significa "actualiza la columna `name` con el valor nuevo que se quiso insertar", en vez de dejar el valor viejo que ya estaba en la tabla.

**Patrón A — clave simple (e.g., `name`):**

Al crear, si el nombre pertenece a un registro **soft-deleted**, se reactiva; si pertenece a un registro **activo**, se lanza `AP409`. Al actualizar un `p_id` inexistente se lanza `AP404`.

```sql
-- p_id NULL = crear; p_id presente = actualizar
CREATE OR REPLACE FUNCTION app.area_upsert(p_id uuid, p_name varchar)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE
    v_id   UUID;
    v_name VARCHAR := UPPER(TRIM(p_name));
BEGIN
    IF p_id IS NULL THEN
        INSERT INTO app.area AS a (id, name, created_at)
        VALUES (gen_random_uuid(), v_name, now())
        ON CONFLICT (name) DO UPDATE
            SET deleted_at = NULL, updated_at = now()
            WHERE a.deleted_at IS NOT NULL      -- solo reactiva si estaba eliminado
        RETURNING id INTO v_id;

        IF v_id IS NULL THEN                    -- el conflicto fue con un registro activo
            RAISE EXCEPTION 'Ya existe un área con ese nombre'
                USING ERRCODE = 'AP409',
                      DETAIL  = format('name=%s', v_name);
        END IF;
    ELSE
        UPDATE app.area
        SET name = v_name, updated_at = now()
        WHERE id = p_id AND deleted_at IS NULL
        RETURNING id INTO v_id;                 -- si el nombre choca con otra área: 23505 nativo

        IF v_id IS NULL THEN
            RAISE EXCEPTION 'Área no encontrada'
                USING ERRCODE = 'AP404',
                      DETAIL  = format('id=%s', p_id);
        END IF;
    END IF;

    RETURN app.area_get_by_id(v_id);
END;
$function$;
```

**Patrón B — upsert por clave compuesta:**

Cuando el índice único de la tabla combina varias columnas (e.g., múltiples FKs + un campo de período o fecha), el `ON CONFLICT` se declara sobre esa combinación:

```sql
INSERT INTO app.entity (...) VALUES (...)
ON CONFLICT (owner_id, category_id, period)
DO UPDATE SET
    field_a    = EXCLUDED.field_a,
    updated_at = now(),
    deleted_at = NULL       -- reactiva si estaba soft-deleted
RETURNING id INTO v_id;
```

> Si `owner_id` o `category_id` no existen, PostgreSQL lanza `23503` (FK) y la función se aborta sola; no hace falta verificarlo antes.

**Patrón C — upsert en dos pasos (entidad compuesta):**
Cuando la entidad depende de otra (e.g., una tabla `child` referencia a una tabla `parent` mediante un FK 1:1, como en el patrón de roles de la sección 4), el upsert llama primero al upsert del padre. **No hace falta revisar si el paso 1 falló**: si falla, lanza una excepción que aborta también el paso 2.

```sql
-- Paso 1: upsert del padre (si falla, la excepción se propaga y aborta todo)
v_parent_id := (app.parent_upsert(NULL, ...)->>'id')::UUID;

-- Paso 2: upsert del hijo usando el parent_id
INSERT INTO app.child (id, parent_id, ...) VALUES (gen_random_uuid(), v_parent_id, ...)
ON CONFLICT (parent_id) DO UPDATE SET updated_at = now(), deleted_at = NULL
RETURNING id INTO v_id;
```

### 7.5 `delete_by_id` (soft delete)

Setea `deleted_at = now()`. Si ninguna fila fue afectada, **lanza `AP404`**. En caso de éxito retorna la lista actualizada (`get_all`).

```sql
CREATE OR REPLACE FUNCTION app.entity_delete_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    UPDATE app.entity
    SET deleted_at = now()
    WHERE id = p_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Registro no encontrado'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('entity id=%s', p_id);
    END IF;

    RETURN app.entity_get_all();
END;
$function$;
```

> 💡 **¿Qué es `FOUND`?** Es una variable automática de PL/pgSQL que vale `true` si la última sentencia (`UPDATE`, `INSERT`, `SELECT INTO`...) afectó o encontró al menos una fila. Reemplaza al `GET DIAGNOSTICS ... ROW_COUNT` cuando solo interesa saber si hubo o no filas.

> Si el registro está referenciado por otra tabla con FK, el soft delete **no** lo impide (no es un `DELETE` físico). Si la regla de negocio exige impedirlo, verificarlo explícitamente y lanzar `AP409`.

### 7.6 `build_*` (funciones auxiliares de construcción)

Se usan cuando la lógica de serialización de una entidad se reutiliza en múltiples funciones. En vez de duplicar el `SELECT jsonb_build_object(...)`, se extrae a una función auxiliar privada.

Las `build_*` son la **única excepción** a la regla de errores: retornan `NULL` si el registro no existe, porque son internas y quien las llama decide si eso es un error. **Nunca se exponen al backend.**

```sql
-- Función auxiliar: construye el objeto JSON de una entidad por id
CREATE OR REPLACE FUNCTION app.build_entity_row(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result JSONB;
BEGIN
    SELECT jsonb_build_object('id', e.id, ...)
    INTO v_result
    FROM app.entity e
    -- joins necesarios
    WHERE e.id = p_id AND e.deleted_at IS NULL;

    RETURN v_result;  -- puede retornar NULL; quien llama decide si es un error
END;
$function$;

-- Las funciones públicas delegan en la auxiliar y lanzan el error
CREATE OR REPLACE FUNCTION app.entity_get_by_id(p_id uuid)
RETURNS jsonb ...
AS $function$
DECLARE v_result JSONB;
BEGIN
    v_result := app.build_entity_row(p_id);

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Registro no encontrado'
            USING ERRCODE = 'AP404', DETAIL = format('entity id=%s', p_id);
    END IF;

    RETURN v_result;
END;
$function$;
```

---

## 8. Funciones de Relaciones Many-to-Many

Las tablas de junction (ver patrón de la sección 4) tienen sus propias funciones de upsert y remove, que trabajan exclusivamente con los IDs de las entidades relacionadas.

```sql
-- Upsert (agregar relación o reactivar si estaba eliminada)
-- Retorna la relación; si alguno de los ids no existe → 23503 (FK) nativo
app.entity_a_entity_b_upsert(p_entity_a_id uuid, p_entity_b_id uuid) → jsonb

-- Remove (soft delete de la relación)
-- Retorna la lista actualizada de relaciones de entity_a; si la relación no existe → AP404
app.entity_a_entity_b_remove(p_entity_a_id uuid, p_entity_b_id uuid) → jsonb
```

Es común que una función de upsert de alto nivel (sección 10) llame automáticamente a esta función de relación como efecto secundario, manteniendo la tabla de junction actualizada sin intervención explícita del backend.

---

## 9. Funciones con Documentos Anidados (header + details)

Algunas entidades tienen una cabecera y líneas de detalle (e.g., una orden y sus líneas de producto, un formulario y sus filas). El patrón es:

> 💡 **¿Qué es una relación 1:N (uno a muchos) y por qué aquí se usan dos tablas?**
> A diferencia de la relación 1:1 (sección 4), aquí una sola fila "cabecera" (ej. una orden) puede tener *muchas* filas "detalle" asociadas (ej. varias líneas de producto). Por eso son dos tablas distintas: la cabecera (`entity`) y el detalle (`entity_detail`), donde cada fila de detalle tiene un FK apuntando a su cabecera (`entity_id`). No hay índice único sobre ese FK porque, a propósito, se permite que existan múltiples filas de detalle por cada cabecera.
>
> 💡 **¿Qué es un loop `FOR ... IN ... LOOP` y `jsonb_array_elements`?**
> Es un bucle de PL/pgSQL: repite el bloque de código una vez por cada elemento que recorre. `jsonb_array_elements(p_details)` toma un array JSON (ej. `[{...}, {...}, {...}]`) y lo "descompone" en filas individuales, una por cada objeto del array, para poder iterarlas con el `FOR`. Esto es lo que permite recibir todas las líneas de detalle como un solo parámetro JSON desde el backend, e insertarlas una por una dentro de la función.

**Upsert:**
1. Insertar/actualizar la cabecera con `ON CONFLICT` por clave única.
2. Soft-delete de todas las líneas previas.
3. Insertar las nuevas líneas del array `p_details: jsonb`.
4. Retornar el documento completo.

Si cualquier línea falla (FK inválida, `NOT NULL`, tipo mal formado), la excepción aborta **toda** la función: ni la cabecera ni las líneas previas quedan modificadas. No se requiere manejo manual de "rollback".

> Para errores de una línea específica, validar antes de insertar y lanzar `AP422` indicando la posición (`DETAIL = format('details[%s].fieldA es requerido', v_index)`), de modo que el usuario sepa qué línea corregir.

```sql
-- Soft-delete de líneas previas
UPDATE app.entity_detail SET deleted_at = now()
WHERE entity_id = v_id AND deleted_at IS NULL;

-- Insertar nuevas líneas
FOR v_detail IN SELECT * FROM jsonb_array_elements(p_details)
LOOP
    INSERT INTO app.entity_detail (id, entity_id, field_a, ...)
    VALUES (gen_random_uuid(), v_id, v_detail->>'fieldA', ...);
END LOOP;
```

**Lectura:** la función `build_*` construye el objeto completo incluyendo el array `details` con un subquery:

> 💡 **¿Qué es un subquery (subconsulta)?**
> Es una consulta `SELECT` completa escrita *dentro* de otra consulta, normalmente entre paréntesis. Aquí, dentro del `jsonb_build_object` que arma la cabecera, se incluye un `SELECT` adicional que busca todas las líneas de detalle correspondientes y las empaqueta como un array JSON anidado bajo la clave `'details'`. Así, el resultado final es un solo objeto JSON con la cabecera y todas sus líneas juntas, listo para que el backend lo use sin tener que hacer una segunda consulta por separado.

```sql
'details', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', d.id, ...))
    FROM app.entity_detail d
    WHERE d.entity_id = e.id AND d.deleted_at IS NULL
), '[]'::JSONB)
```

**Variante con ON CONFLICT en detalle:** cuando las líneas tienen clave única propia dentro del documento (e.g., `(entity_id, line_type)`), se usa `ON CONFLICT DO UPDATE` en vez del replace completo.

---

## 10. Funciones de Alto Nivel (`from_document` / orquestadoras)

Para flujos de ingesta automática (e.g., importación masiva, procesamiento de un archivo, integración con un sistema externo), pueden existir funciones que reciben datos crudos no normalizados y orquestan la creación de todas las entidades necesarias en una sola llamada:

```sql
app.entity_upsert_from_source(
    p_owner_id        uuid,
    p_related_a_code  varchar,    -- código externo de una entidad relacionada (se crea si no existe)
    p_related_a_name  varchar,
    p_related_b_code  varchar,    -- código externo de otra entidad relacionada (se crea si no existe)
    p_related_b_name  varchar,
    p_period          varchar,
    ...                           -- resto de campos de la entidad principal
)
```

Internamente:
1. Llama al `upsert` de cada entidad relacionada usando su código/identificador externo (crea el registro si no existe, lo reactiva si estaba soft-deleted).
2. Llama al `upsert` de la entidad principal con los IDs resultantes de los pasos anteriores.

```sql
-- Cada llamada retorna la entidad o lanza una excepción: no hay que revisar estados intermedios
v_related_a_id := (app.related_a_upsert_by_code(p_related_a_code, p_related_a_name)->>'id')::UUID;
v_related_b_id := (app.related_b_upsert_by_code(p_related_b_code, p_related_b_name)->>'id')::UUID;

RETURN app.entity_upsert(NULL, p_owner_id, v_related_a_id, v_related_b_id, p_period, ...);
```

Si cualquier paso lanza una excepción, la orquestación completa se aborta: no quedan entidades relacionadas creadas "a medias".

Esto permite que la lógica de resolución de identidad (mapear un identificador externo a un `id` interno) sea completamente transparente para quien llama, que solo necesita conocer los datos crudos del origen.

---

## 11. Normalización de Datos de Entrada

Las funciones aplican normalización de forma consistente:

> 💡 **¿Qué hacen `UPPER` y `TRIM`, y por qué importa para la búsqueda?**
> `TRIM(valor)` elimina espacios en blanco al inicio y al final de un texto (ej. `" abc "` → `"abc"`). `UPPER(valor)` convierte todo el texto a mayúsculas (ej. `"abc"` → `"ABC"`). Se combinan para resolver un problema típico: si dos usuarios escriben el mismo código pero uno con minúsculas y otro con un espacio de más, sin esta normalización el sistema los trataría como dos valores distintos (y un índice único no detectaría el duplicado). Al normalizar siempre antes de comparar o guardar, `"abc123 "`, `"ABC123"` y `" abc123"` terminan siendo el mismo valor almacenado, evitando duplicados accidentales.

- **Identificadores/códigos únicos (strings de búsqueda):** `UPPER(TRIM(p_value))` — siempre en mayúsculas sin espacios. Aplica a cualquier campo usado como clave de búsqueda case-insensitive (identificador externo, código, etc.).
- **Email:** `LOWER(TRIM(p_email))` — excepción a la regla anterior, para coincidir con el backend (el schema Zod de login aplica `toLowerCase()`). Se aplica tanto al guardar como al buscar.
- **Período:** `UPPER(TRIM(p_period))` — mismo criterio, cuando el período se representa como string.
- **Textos generales:** sin normalización automática; se almacenan tal como llegan.
- **Reactivación de soft-deleted:** cualquier `ON CONFLICT DO UPDATE` incluye `deleted_at = NULL`, reactivando registros previamente eliminados.

---

## 12. Llamada a Funciones desde el Backend

El backend (Node.js/TypeScript) invoca las funciones con la sintaxis:

```typescript
// queries/entity.ts
export const getAll     = `SELECT app.entity_get_all() AS data`;
export const getById    = `SELECT app.entity_get_by_id($1) AS data`;
export const upsert     = `SELECT app.entity_upsert($1, $2) AS data`;   // $1 = id (nullable), $2 = name
export const remove     = `SELECT app.entity_delete_by_id($1) AS data`;
```

La función siempre devuelve un único row con una única columna (`data`). Todos los models usan el helper `dbQuery` (`api-guide.md`, sección 9), que lee `result.rows[0].data` y, si PostgreSQL lanzó una excepción, la traduce a un error HTTP con `mapDbError` (`api-guide.md`, sección 21):

```typescript
// models/entity.ts
import { dbQuery } from "../utils/database";

export const getAll  = ()           => dbQuery<Entity[]>(queries.getAll);
export const getById = (id: string) => dbQuery<Entity>(queries.getById, [id]);  // AP404 → NotFoundError
```

**Correspondencia BD → backend:**

| En la función | `pool.query` | `dbQuery` / `mapDbError` | HTTP |
|---|---|---|---|
| `RETURN v_result` | se resuelve | retorna `rows[0].data` | 200 / 201 |
| `RAISE ... ERRCODE = 'AP404'` | se rechaza, `err.code = 'AP404'` | lanza `NotFoundError(err.message)` | 404 |
| `RAISE ... ERRCODE = 'AP409'` | se rechaza, `err.code = 'AP409'` | lanza `ConflictError(err.message)` | 409 |
| `RAISE ... ERRCODE = 'AP422'` | se rechaza, `err.code = 'AP422'` | lanza `ValidationError(err.message)` | 400 |
| Violación de unique / FK | se rechaza, `23505` / `23503` | lanza `ConflictError` (mensaje genérico) | 409 |
| `CHECK`, `NOT NULL`, tipo inválido | se rechaza, `23514` / `23502` / `22P02` / `22001` | lanza `ValidationError` (mensaje genérico) | 400 |
| Cualquier otro error | se rechaza | se relanza sin traducir | 500 |

> El backend **nunca** inspecciona el contenido del jsonb para saber si hubo error: si `pool.query` se resolvió, el dato es válido.

---

## 13. Tablas y Funciones de Autenticación

El sistema de autenticación requiere su propio set de tablas, independiente de las entidades de dominio. Viven en las migraciones base (`001_initial_schema.sql` y `002_auth_tokens.sql`), antes de cualquier entidad de negocio. Son las únicas tablas con nombre en plural (excepción documentada en la sección 2).

### 13.1 Tabla `users`

Almacena las credenciales y el rol de cada usuario del sistema.

> 💡 **¿Qué es un índice parcial (el `WHERE` dentro de un `CREATE INDEX`)?**
> Es un índice que solo cubre las filas que cumplen una condición, en vez de toda la tabla. `CREATE UNIQUE INDEX users_email_active_idx ON app.users (email) WHERE deleted_at IS NULL` exige que el email sea único **solo entre los usuarios no eliminados**: las filas soft-deleted quedan fuera del índice, así que el email de un usuario eliminado puede volver a registrarse (se crea un usuario nuevo; el eliminado se conserva para auditoría). Por eso la columna `email` **no** lleva `UNIQUE`: un `UNIQUE` de columna cubriría también las filas eliminadas y bloquearía esa reutilización.
>
> 💡 **¿Qué es un `CHECK` constraint?**
> Es una restricción que valida que el valor de una columna cumpla una condición antes de permitir guardar la fila. `CHECK (role IN ('admin', 'editor', 'viewer'))` significa que la BD rechazará cualquier intento de insertar o actualizar una fila donde `role` no sea exactamente uno de esos tres valores — es una capa de seguridad adicional a nivel de base de datos, independiente de cualquier validación que también haga el backend. Si se viola, PostgreSQL lanza `23514` (sección 6.3).

```sql
CREATE TABLE app.users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) NOT NULL,              -- siempre LOWER(TRIM()) (lo aplican las funciones)
  password_hash VARCHAR(255) NOT NULL,              -- bcrypt, calculado por el backend
  role          VARCHAR(50) NOT NULL DEFAULT 'viewer'
                  CHECK (role IN ('admin', 'editor', 'viewer')),
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NULL,                   -- NULL = nunca modificado
  deleted_at    TIMESTAMPTZ NULL                    -- NULL = activo (soft delete)
);

-- Email único solo entre usuarios NO eliminados:
-- el email de un usuario eliminado puede volver a registrarse.
CREATE UNIQUE INDEX users_email_active_idx ON app.users (email) WHERE deleted_at IS NULL;
```

> Los valores del `CHECK` de `role` deben coincidir exactamente con el tipo `UserRole` definido en el backend (`src/interfaces/response.ts`). Si se agrega un rol nuevo, debe sincronizarse en ambos lugares.

### 13.2 Tabla `refresh_tokens`

Almacena refresh tokens **hasheados con SHA-256** (nunca en texto plano), permitiendo invalidación individual o masiva por usuario.

> 💡 **¿Qué significa "hasheado" y por qué no se guarda el token tal cual?**
> Un *hash* es el resultado de pasar un dato por una función matemática que lo transforma en una cadena de longitud fija, de forma que es prácticamente imposible reconstruir el dato original a partir del hash, pero siempre se obtiene el mismo hash a partir del mismo dato original. Si alguien lograra leer la tabla `refresh_tokens` directamente (ej. por una fuga de la base de datos), encontraría solo hashes inútiles, no los tokens reales que podría usar para hacerse pasar por un usuario. Para validar un token recibido, el backend no "desencripta" el hash guardado — vuelve a calcular el hash del token recibido y lo busca en la tabla.
>
> 💡 **¿Por qué SHA-256 y no bcrypt (como en las contraseñas)?**
> bcrypt es deliberadamente lento para frenar ataques de fuerza bruta sobre contraseñas, que son cortas y adivinables. Un refresh token, en cambio, es una cadena larga y aleatoria imposible de adivinar, así que no necesita un hash lento. Además, bcrypt **solo considera los primeros 72 bytes** de la entrada: en un JWT esos bytes son el header y el inicio del payload (con el `sub` del usuario), idénticos para todos los tokens del mismo usuario, por lo que cualquier token del usuario "coincidiría" con cualquier hash guardado. SHA-256 procesa el token completo y es determinístico, lo que además permite buscar el token directamente por su hash con un índice único, en vez de comparar uno a uno.
>
> 💡 **¿Qué es `ON DELETE CASCADE`?**
> Es una regla a nivel de FK que dice: "si la fila padre (en este caso, el `user` referenciado) se elimina físicamente, elimina automáticamente también todas las filas hijas que la referencian". Aquí, si un `user` se borra físicamente (algo poco común dado que el proyecto usa soft delete, pero posible en una limpieza administrativa), todos sus `refresh_tokens` se eliminan en cascada para no dejar registros huérfanos apuntando a un usuario que ya no existe.

```sql
-- Refresh tokens: se guarda solo el hash SHA-256 (hex) del token, nunca el token
CREATE TABLE app.refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  token_hash  CHAR(64) NOT NULL,                    -- SHA-256 en hexadecimal
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ NULL,                     -- NULL = vigente
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX refresh_tokens_hash_idx ON app.refresh_tokens (token_hash);

-- Tokens no revocados por usuario (revoke_all). El predicado no puede usar NOW():
-- PostgreSQL exige que la condición de un índice parcial sea IMMUTABLE.
CREATE INDEX idx_refresh_tokens_user_active ON app.refresh_tokens (user_id) WHERE revoked_at IS NULL;
CREATE INDEX idx_refresh_tokens_expires ON app.refresh_tokens (expires_at);   -- limpieza periódica
```

> Nota: esta tabla usa `revoked_at` en vez de `deleted_at`, ya que la semántica es "token invalidado", no "registro borrado". Los tokens revocados se conservan hasta que expiran: si un token revocado se vuelve a presentar, es señal de robo (sección 13.7).

### 13.3 Tabla `token_blacklist`

Lista de access tokens revocados antes de su expiración natural (logout explícito), indexados por `jti` (JWT ID). El middleware de autenticación la consulta en cada request (`token_blacklist_exists`, sección 13.4).

```sql
-- Access tokens revocados antes de expirar (logout)
CREATE TABLE app.token_blacklist (
  jti         VARCHAR(36) PRIMARY KEY,
  user_id     UUID NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_token_blacklist_expires ON app.token_blacklist (expires_at);
```

> Un access token expirado ya es rechazado por la verificación del JWT, así que no necesita seguir en la blacklist: la limpieza periódica (sección 13.6) elimina las filas con `expires_at < NOW()`.

### 13.4 Funciones de Autenticación

Siguen exactamente el mismo contrato que el resto del sistema (sección 6): **siempre retornan `jsonb`** con claves en camelCase, y los errores se **lanzan** con SQLSTATE. Las funciones de escritura retornan un objeto mínimo (el id creado o la cantidad de filas afectadas) en vez de `VOID`, para que todas las funciones tengan la misma forma.

```sql
-- Búsqueda de usuario por email (login). Única función que retorna passwordHash.
-- No encontrado → AP404 (el service lo convierte en 401 "Credenciales inválidas").
CREATE OR REPLACE FUNCTION app.user_get_by_email(p_email varchar)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
    SELECT jsonb_build_object(
        'id',           u.id,
        'email',        u.email,
        'passwordHash', u.password_hash,
        'role',         u.role,
        'isActive',     u.is_active,
        'createdAt',    u.created_at,
        'updatedAt',    u.updated_at
    )
    INTO v_result
    FROM app.users u
    WHERE u.email = LOWER(TRIM(p_email)) AND u.deleted_at IS NULL;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Usuario no encontrado'
            USING ERRCODE = 'AP404';          -- sin DETAIL: no registrar emails en logs
    END IF;

    RETURN v_result;
END;
$function$;

-- Usuario ACTIVO por id (refresh / /auth/me / payload JWT).
-- No existe, eliminado o desactivado → AP404 (el service lo convierte en 401).
CREATE OR REPLACE FUNCTION app.user_get_active_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
    SELECT jsonb_build_object('id', u.id, 'email', u.email, 'role', u.role)
    INTO v_result
    FROM app.users u
    WHERE u.id = p_id AND u.is_active AND u.deleted_at IS NULL;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Usuario no encontrado o inactivo'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('user id=%s', p_id);
    END IF;

    RETURN v_result;
END;
$function$;

-- Insertar un nuevo refresh token (login / refresh). Retorna { "id": ... }.
-- Si el usuario no existe → 23503 (FK) nativo.
CREATE OR REPLACE FUNCTION app.user_refresh_token_insert(
    p_user_id    uuid,
    p_token_hash varchar,
    p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE sql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    INSERT INTO app.refresh_tokens (user_id, token_hash, expires_at)
    VALUES (p_user_id, p_token_hash, p_expires_at)
    RETURNING jsonb_build_object('id', id);
$function$;

-- Buscar un refresh token por su hash SHA-256 (refresh), incluso si está revocado:
-- un token revocado que se vuelve a usar indica posible robo (el service revoca todos).
-- No existe (nunca emitido o ya purgado) → AP404.
CREATE OR REPLACE FUNCTION app.user_refresh_token_get_by_hash(p_token_hash varchar)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
    SELECT jsonb_build_object(
        'id',        t.id,
        'userId',    t.user_id,
        'expiresAt', t.expires_at,
        'revokedAt', t.revoked_at
    )
    INTO v_result
    FROM app.refresh_tokens t
    WHERE t.token_hash = p_token_hash;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Refresh token no encontrado'
            USING ERRCODE = 'AP404';          -- sin DETAIL: no registrar hashes en logs
    END IF;

    RETURN v_result;
END;
$function$;

-- Revocar un refresh token específico (rotación). Retorna { "id": ... }.
-- Si ya estaba revocado (p.ej. dos refresh simultáneos con el mismo token) → AP409.
CREATE OR REPLACE FUNCTION app.user_refresh_token_revoke(p_token_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    UPDATE app.refresh_tokens
    SET revoked_at = NOW()
    WHERE id = p_token_id AND revoked_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Refresh token ya utilizado'
            USING ERRCODE = 'AP409',
                  DETAIL  = format('refresh token id=%s', p_token_id);
    END IF;

    RETURN jsonb_build_object('id', p_token_id);
END;
$function$;

-- Revocar todos los refresh tokens de un usuario (logout, robo detectado, cambio de
-- contraseña, desactivación o eliminación). Retorna { "revokedCount": n } (0 no es un error).
CREATE OR REPLACE FUNCTION app.user_refresh_tokens_revoke_all(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    WITH revoked AS (
        UPDATE app.refresh_tokens
        SET revoked_at = NOW()
        WHERE user_id = p_user_id AND revoked_at IS NULL
        RETURNING 1
    )
    SELECT jsonb_build_object('revokedCount', COUNT(*)) FROM revoked;
$function$;

-- Agregar un access token a la blacklist (logout). Idempotente. Retorna { "jti": ... }.
CREATE OR REPLACE FUNCTION app.token_blacklist_insert(
    p_jti        varchar,
    p_user_id    uuid,
    p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE sql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    INSERT INTO app.token_blacklist (jti, user_id, expires_at)
    VALUES (p_jti, p_user_id, p_expires_at)
    ON CONFLICT (jti) DO NOTHING;

    SELECT jsonb_build_object('jti', p_jti);
$function$;

-- ¿Está revocado este access token? (middleware authenticate, en cada request autenticado)
-- Retorna { "blacklisted": true | false }. Consulta por PK: O(log n).
CREATE OR REPLACE FUNCTION app.token_blacklist_exists(p_jti varchar)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    SELECT jsonb_build_object(
        'blacklisted',
        EXISTS (SELECT 1 FROM app.token_blacklist WHERE jti = p_jti)
    );
$function$;
```

**`LANGUAGE sql` vs `plpgsql`:** las funciones de una sola sentencia sin condiciones usan `LANGUAGE sql`; no necesitan manejo de errores porque cualquier error de PostgreSQL se propaga solo con su SQLSTATE. Cuando la función debe decidir si algo es un error (no encontrado, ya revocado), se escribe en `plpgsql` para poder usar `IF ... RAISE EXCEPTION ... USING ERRCODE`.

### 13.5 Funciones de Gestión de Usuarios

CRUD de usuarios para el panel de administración (endpoints `/users/*`, solo rol `admin`; ver `api-guide.md`, sección 12.6). Siguen los patrones de la sección 7, con tres reglas de negocio propias:

| Regla | Comportamiento | Error |
|---|---|---|
| Contraseña | Obligatoria al crear; al editar, `NULL` = no cambiar. El hash (bcrypt) lo calcula el backend | `AP422` si falta al crear |
| Último administrador | No se puede quitar el rol `admin`, desactivar ni eliminar al último admin activo | `AP409` |
| Cierre de sesiones | Cambiar la contraseña, desactivar o eliminar un usuario revoca todos sus refresh tokens | — |

```sql
-- ─── Gestión de usuarios (CRUD, solo admin) ───
-- Ninguna de estas funciones retorna passwordHash.

-- Lista de usuarios no eliminados (activos e inactivos). Retorna [] si no hay.
CREATE OR REPLACE FUNCTION app.user_get_all()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', u.id, 'email', u.email, 'role', u.role, 'isActive', u.is_active,
                'createdAt', u.created_at, 'updatedAt', u.updated_at
            )
            ORDER BY u.email
        ),
        '[]'::jsonb
    )
    FROM app.users u
    WHERE u.deleted_at IS NULL;
$function$;

-- Un usuario por id (incluye inactivos, para poder reactivarlos). No existe / eliminado → AP404.
CREATE OR REPLACE FUNCTION app.user_get_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
    SELECT jsonb_build_object(
        'id', u.id, 'email', u.email, 'role', u.role, 'isActive', u.is_active,
        'createdAt', u.created_at, 'updatedAt', u.updated_at
    )
    INTO v_result
    FROM app.users u
    WHERE u.id = p_id AND u.deleted_at IS NULL;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Usuario no encontrado'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('user id=%s', p_id);
    END IF;

    RETURN v_result;
END;
$function$;

-- Auxiliar interna (no se expone al backend): impide dejar el sistema sin administradores.
-- Lanza AP409 si p_id es el último admin activo. Bloquea las filas de admins activos
-- (FOR UPDATE) para que dos operaciones concurrentes no puedan degradarse mutuamente.
CREATE OR REPLACE FUNCTION app.user_ensure_admin_remains(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    PERFORM 1 FROM app.users
    WHERE role = 'admin' AND is_active AND deleted_at IS NULL
    FOR UPDATE;

    IF EXISTS (SELECT 1 FROM app.users
               WHERE id = p_id AND role = 'admin' AND is_active AND deleted_at IS NULL)
       AND NOT EXISTS (SELECT 1 FROM app.users
                       WHERE id <> p_id AND role = 'admin' AND is_active AND deleted_at IS NULL)
    THEN
        RAISE EXCEPTION 'No se puede quitar el último administrador activo'
            USING ERRCODE = 'AP409',
                  DETAIL  = format('user id=%s', p_id);
    END IF;
END;
$function$;

-- Crear (p_id NULL) o actualizar un usuario.
--  - Crear: p_password_hash obligatorio (AP422); email activo duplicado → AP409.
--  - Actualizar: p_password_hash / p_is_active NULL = no cambiar; id inexistente → AP404;
--    email de otro usuario activo → AP409; quitar el rol admin o desactivar al último admin → AP409.
--  - Cambio de contraseña o desactivación → revoca todas las sesiones (refresh tokens).
CREATE OR REPLACE FUNCTION app.user_upsert(
    p_id            uuid,
    p_email         varchar,
    p_role          varchar,
    p_password_hash varchar DEFAULT NULL,
    p_is_active     boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE
    v_id    uuid;
    v_email varchar := LOWER(TRIM(p_email));
BEGIN
    IF p_id IS NULL THEN
        IF p_password_hash IS NULL THEN
            RAISE EXCEPTION 'La contraseña es requerida para crear un usuario'
                USING ERRCODE = 'AP422';
        END IF;

        INSERT INTO app.users (email, password_hash, role, is_active)
        VALUES (v_email, p_password_hash, p_role, COALESCE(p_is_active, true))
        ON CONFLICT (email) WHERE deleted_at IS NULL DO NOTHING
        RETURNING id INTO v_id;

        IF v_id IS NULL THEN
            RAISE EXCEPTION 'Ya existe un usuario con ese email'
                USING ERRCODE = 'AP409';
        END IF;
    ELSE
        IF p_role <> 'admin' OR p_is_active IS FALSE THEN
            PERFORM app.user_ensure_admin_remains(p_id);
        END IF;

        BEGIN
            UPDATE app.users
            SET email         = v_email,
                role          = p_role,
                password_hash = COALESCE(p_password_hash, password_hash),
                is_active     = COALESCE(p_is_active, is_active),
                updated_at    = NOW()
            WHERE id = p_id AND deleted_at IS NULL
            RETURNING id INTO v_id;
        EXCEPTION WHEN unique_violation THEN
            RAISE EXCEPTION 'Ya existe un usuario con ese email'
                USING ERRCODE = 'AP409';
        END;

        IF v_id IS NULL THEN
            RAISE EXCEPTION 'Usuario no encontrado'
                USING ERRCODE = 'AP404',
                      DETAIL  = format('user id=%s', p_id);
        END IF;

        IF p_password_hash IS NOT NULL OR p_is_active IS FALSE THEN
            PERFORM app.user_refresh_tokens_revoke_all(v_id);
        END IF;
    END IF;

    RETURN app.user_get_by_id(v_id);
END;
$function$;

-- Soft delete de un usuario. Revoca sus sesiones y retorna la lista actualizada.
-- No existe → AP404; último admin activo → AP409.
CREATE OR REPLACE FUNCTION app.user_delete_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
    PERFORM app.user_ensure_admin_remains(p_id);

    UPDATE app.users
    SET deleted_at = NOW()
    WHERE id = p_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado'
            USING ERRCODE = 'AP404',
                  DETAIL  = format('user id=%s', p_id);
    END IF;

    PERFORM app.user_refresh_tokens_revoke_all(p_id);

    RETURN app.user_get_all();
END;
$function$;
```

> `user_ensure_admin_remains` retorna `void` porque es una **auxiliar interna** (como las `build_*` de la sección 7.6): solo la invocan otras funciones y nunca se expone al backend. El bloque `EXCEPTION WHEN unique_violation` del upsert es el caso de la sección 6.4: convierte el `23505` genérico en un `AP409` con mensaje de negocio.

### 13.6 Limpieza Periódica

Los tokens expirados ya no sirven para nada (ni siquiera para detectar reuso: un token expirado es rechazado por la verificación del JWT antes de llegar a la BD), así que se eliminan físicamente una vez al día. Es la **única** excepción a la regla de soft delete (sección 3).

```sql
-- Limpieza periódica (pg_cron / job diario): elimina tokens expirados.
-- Excepción documentada al soft delete: los tokens no son entidades de negocio.
-- Retorna { "blacklist": n, "refreshTokens": n } con las filas eliminadas.
CREATE OR REPLACE FUNCTION app.auth_tokens_cleanup()
RETURNS jsonb
LANGUAGE sql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
    WITH bl AS (
        DELETE FROM app.token_blacklist WHERE expires_at < NOW() RETURNING 1
    ), rt AS (
        DELETE FROM app.refresh_tokens WHERE expires_at < NOW() RETURNING 1
    )
    SELECT jsonb_build_object(
        'blacklist',     (SELECT COUNT(*) FROM bl),
        'refreshTokens', (SELECT COUNT(*) FROM rt)
    );
$function$;
```

```sql
-- Programación con pg_cron (diariamente a las 03:00)
SELECT cron.schedule('auth-tokens-cleanup', '0 3 * * *', 'SELECT app.auth_tokens_cleanup()');
```

> Si no hay `pg_cron`, ejecutar `SELECT app.auth_tokens_cleanup();` desde un cron del sistema, un CronJob de Kubernetes o un job del backend. Este es el **único** job de limpieza del sistema; `api-guide.md` (sección 24) remite aquí.

### 13.7 Flujo de Datos (referencia)

```
POST /api/v1/auth/login   → user_get_by_email (AP404 → 401 "Credenciales inválidas")
                           → verifica passwordHash e isActive → genera tokens
                           → user_refresh_token_insert (guarda SHA-256 del refresh token)

POST /api/v1/auth/refresh → user_refresh_token_get_by_hash (AP404 → 401)
                             · si revokedAt ≠ null → posible robo → user_refresh_tokens_revoke_all → 401
                           → user_refresh_token_revoke (AP409 si otra request ya lo usó → 401)
                           → user_get_active_by_id (AP404 si eliminado o inactivo → 401)
                           → user_refresh_token_insert (nuevo token, rotación)

POST /api/v1/auth/logout  → token_blacklist_insert (invalida el access token actual)
                           → user_refresh_tokens_revoke_all

Cada request autenticado  → token_blacklist_exists (blacklisted = true → 401)

/api/v1/users/* (admin)   → user_get_all · user_get_by_id · user_upsert · user_delete_by_id
```

> Esta tabla resume el flujo a nivel de BD; la lógica de hashing, firma JWT y validación de expiración vive en el backend (ver `api-guide.md`, sección 12). En auth, los errores `AP404`/`AP409` se convierten siempre en `401` con un mensaje genérico, para no revelar si un email o un token existe.

---

## 14. Cómo Agregar una Nueva Entidad

Usar como checklist. Ejemplo: agregar la entidad `document_type`.

### Paso 1: Tabla en migración SQL

Las migraciones se aplican con **dbmate** (`api-guide.md`, sección 24): cada archivo lleva un bloque `-- migrate:up` y uno `-- migrate:down`, se ejecuta en una transacción y queda registrado en `public.schema_migrations`, por lo que corre una sola vez por ambiente.

```sql
-- migrations/NNN_document_type.sql
-- migrate:up

CREATE TABLE app.document_type (
    id         uuid DEFAULT gen_random_uuid() NOT NULL,
    name       varchar NOT NULL,                -- identificador natural: clave del índice único
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz NULL,
    deleted_at timestamptz NULL,
    CONSTRAINT document_type_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX document_type_idx ON app.document_type USING btree (name);
```

### Paso 2: Stored functions

Crear en el mismo archivo de migración, después de la tabla, y cerrar con el bloque `down`:

```sql
-- Lectura
CREATE OR REPLACE FUNCTION app.document_type_get_all() RETURNS jsonb ...              -- array, [] si vacío
CREATE OR REPLACE FUNCTION app.document_type_get_by_id(p_id uuid) RETURNS jsonb ...   -- objeto, AP404

-- Escritura (p_id siempre primero)
CREATE OR REPLACE FUNCTION app.document_type_upsert(p_id uuid, p_name varchar) RETURNS jsonb ...  -- objeto, AP404 / AP409
CREATE OR REPLACE FUNCTION app.document_type_delete_by_id(p_id uuid) RETURNS jsonb ...            -- array, AP404

-- migrate:down

DROP FUNCTION IF EXISTS app.document_type_delete_by_id, app.document_type_upsert,
                        app.document_type_get_by_id, app.document_type_get_all;
DROP TABLE IF EXISTS app.document_type;
```

Todas con `SECURITY DEFINER`, `SET search_path = app, pg_temp` y sin `EXCEPTION WHEN OTHERS` (ver secciones 5 y 6).

Si la entidad tiene filtros múltiples, agregar también:
```sql
CREATE OR REPLACE FUNCTION app.document_type_get_by_fields(...) RETURNS jsonb ...
```

### Paso 3: Interface TypeScript

```typescript
// src/interfaces/models/documentType.ts
export interface DocumentType {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date | null;
}
```

### Paso 4: Queries

```typescript
// src/queries/documentType.ts
export const getAll  = `SELECT app.document_type_get_all() AS data`;
export const getById = `SELECT app.document_type_get_by_id($1) AS data`;
export const upsert  = `SELECT app.document_type_upsert($1, $2) AS data`;   // $1 = id (nullable), $2 = name
export const remove  = `SELECT app.document_type_delete_by_id($1) AS data`;
```

### Paso 5: Model

El model no revisa estados ni nulos: `dbQuery` retorna el dato o lanza el error HTTP correspondiente (`api-guide.md`, secciones 9 y 21).

```typescript
// src/models/documentType.ts
import { dbQuery } from '../utils/database';
import * as queries from '../queries/documentType';
import { DocumentType } from '../interfaces/models/documentType';

export function getAll(): Promise<DocumentType[]> {
  return dbQuery<DocumentType[]>(queries.getAll);
}

export function getById(id: string): Promise<DocumentType> {
  return dbQuery<DocumentType>(queries.getById, [id]);          // AP404 → NotFoundError
}

export function upsert(id: string | null, name: string): Promise<DocumentType> {
  return dbQuery<DocumentType>(queries.upsert, [id, name]);    // AP404 / AP409 / 23505
}

export function remove(id: string): Promise<DocumentType[]> {
  return dbQuery<DocumentType[]>(queries.remove, [id]);         // AP404 → NotFoundError
}
```

### Paso 6: Service, Controller y Router

Seguir los patrones de `api-guide.md` para las capas de servicio, controlador y rutas.

---

## Resumen de Convenciones Rápidas

| Aspecto | Convención |
|---|---|
| Schema | Siempre `app` |
| PK | `uuid` con `gen_random_uuid()` |
| Tablas | `snake_case` singular (excepción: `users`, `refresh_tokens`, `token_blacklist`) |
| Fechas | Siempre `timestamptz`; `updated_at` y `deleted_at` `NULL` por defecto |
| Borrado | Soft delete (`deleted_at`); solo los tokens expirados se borran físicamente (`auth_tokens_cleanup`) |
| Retorno | Siempre `RETURNS jsonb`; el jsonb **es** el resultado (objeto o array), sin envoltorio |
| Errores | Se lanzan: `RAISE EXCEPTION ... USING ERRCODE = 'APxxx'`; errores nativos se dejan propagar |
| Códigos propios | `AP404` no encontrado · `AP409` conflicto · `AP422` validación |
| `EXCEPTION WHEN OTHERS` | Prohibido; solo capturar condiciones específicas y relanzar |
| Security | `SECURITY DEFINER` + `SET search_path = app, pg_temp` |
| Null list | `COALESCE(..., '[]'::JSONB)` — nunca null; lista vacía no es error |
| Strings únicos | `UPPER(TRIM(...))` (email: `LOWER(TRIM(...))`) |
| Parámetros | Prefijo `p_`; en upserts `p_id` va primero |
| Variables locales | Prefijo `v_` |
| Naming functions | `{entity}_{action}` |
| camelCase en JSON | Sí, siempre |
| Filtros opcionales | `IS NULL OR campo = valor` |
| Mínimo un filtro | Guard explícito en `get_by_fields` (lanza `AP422`) |
