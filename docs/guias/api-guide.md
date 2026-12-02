# Referencia Técnica — Servicios BackEnd

> **Versión:** 3.3 (2026-11) — Errores de BD como excepciones con SQLSTATE (`dbQuery` + `mapDbError`); auth con refresh tokens SHA-256, blacklist verificada y CRUD de usuarios; migraciones con dbmate; auth montada en `/api/v1/auth`; errores de validación como `error` string + `details` (alineada con `db-guide.md` y `frontend-guide.md` 2026-11)
> **Stack:** Node.js 22+ · Express · TypeScript · PostgreSQL · JWT · Docker
> **Propósito:** Guía definitiva de desarrollo para el equipo. Explica **cómo funciona el sistema**, las decisiones de diseño y los patrones adoptados. Cada sección incluye el código completo y listo para usar.

---

## Tabla de Contenidos

1. [Visión General y Arquitectura](#1-visión-general-y-arquitectura)
2. [Creación del Proyecto](#2-creación-del-proyecto)
3. [Configuración de TypeScript](#3-configuración-de-typescript)
4. [Dependencias](#4-dependencias)
5. [Variables de Entorno](#5-variables-de-entorno)
6. [Estructura de Directorios](#6-estructura-de-directorios)
7. [Configuración (config)](#7-configuración-config)
8. [Logger](#8-logger)
9. [Base de Datos](#9-base-de-datos)
10. [Interfaces y Tipos](#10-interfaces-y-tipos)
11. [Seguridad](#11-seguridad)
    - 11.1 [Principios Generales](#111-principios-generales)
    - 11.2 [Helmet y Security Headers](#112-helmet-y-security-headers)
    - 11.3 [Rate Limiting](#113-rate-limiting)
    - 11.4 [CORS](#114-cors)
    - 11.5 [Validación y Sanitización de Entrada](#115-validación-y-sanitización-de-entrada)
    - 11.6 [Protección contra Ataques Comunes](#116-protección-contra-ataques-comunes)
12. [Autenticación con JWT](#12-autenticación-con-jwt)
    - 12.1 [Fundamentos de JWT](#121-fundamentos-de-jwt)
    - 12.2 [Generación de Tokens](#122-generación-de-tokens)
    - 12.3 [Middleware de Verificación](#123-middleware-de-verificación)
    - 12.4 [Refresh Tokens y Rotación](#124-refresh-tokens-y-rotación)
    - 12.5 [Blacklisting de Tokens](#125-blacklisting-de-tokens)
    - 12.6 [Gestión de Usuarios](#126-gestión-de-usuarios)
13. [Manejo de Sesiones](#13-manejo-de-sesiones)
    - 13.1 [Estrategia Stateless vs Stateful](#131-estrategia-stateless-vs-stateful)
    - 13.2 [Flujo Completo de Autenticación](#132-flujo-completo-de-autenticación)
    - 13.3 [Logout y Revocación](#133-logout-y-revocación)
14. [Middlewares](#14-middlewares)
15. [Routes (Rutas)](#15-routes-rutas)
16. [Controllers (Controladores)](#16-controllers-controladores)
17. [Services (Capa de Servicio)](#17-services-capa-de-servicio)
18. [Models (Modelos)](#18-models-modelos)
19. [Queries](#19-queries)
20. [Schemas (Validación)](#20-schemas-validación)
21. [Utilidades](#21-utilidades)
22. [Archivos Principales (app.ts y server.ts)](#22-archivos-principales-appts-y-serverts)
23. [Docker](#23-docker)
24. [Gestión del Schema de Base de Datos](#24-gestión-del-schema-de-base-de-datos)
25. [Testing](#25-testing)
26. [Scripts de Ejecución](#26-scripts-de-ejecución)
27. [Cómo Agregar una Nueva Entidad](#27-cómo-agregar-una-nueva-entidad)
28. [Checklist de Seguridad Pre-Deploy](#28-checklist-de-seguridad-pre-deploy)
29. [Estructura Final del Proyecto](#29-estructura-final-del-proyecto)

---

## 1. Visión General y Arquitectura

El sistema BackEnd está compuesto por servicios independientes con responsabilidades específicas. Cada servicio comienza con el prefijo `api-`:

| Servicio             | Responsabilidad                                                     |
| -------------------- | ------------------------------------------------------------------- |
| `api`                | Interacción con BD y orquestación del resto de servicios            |
| `api-files`          | Manipulación y almacenamiento de archivos (S3, disco, etc.)         |
| `api-pdf`            | Generación, lectura y modificación de PDFs                          |
| `api-email`          | Gestión y envío de correos electrónicos                             |
| `api-webhook-[type]` | Servicio residente para respuestas de terceros (pagos, OAuth, etc.) |

> **Autenticación:** vive dentro de `api` (rutas `/api/v1/auth/*` y `/api/v1/users/*`, sección 12), no en un servicio aparte. **A futuro**, si varios backends necesitan autenticar a los mismos usuarios, se puede extraer a un `api-auth` dedicado que firme los tokens con RS256 (clave privada) para que los demás servicios solo los verifiquen con la clave pública (ver nota "Producción avanzada" en la sección 12.2).

### Arquitectura por Capas

```
Request → Router → Middleware(s) → Controller → Service → Model → Query → PostgreSQL
                                                                            ↓
Response ← Controller ← Service ← Model ←──────────────────────────────────┘
```

| Capa | Archivo | Responsabilidad única |
|---|---|---|
| **Router** | `routers/{entity}.ts` | Declara rutas y encadena middlewares |
| **Middleware** | `middlewares/*.ts` | Autenticación, validación, logging, seguridad |
| **Controller** | `controllers/{entity}.ts` | Extrae datos del request, llama al service, envía respuesta |
| **Service** | `services/{entity}.ts` | Lógica de negocio, validaciones de dominio, orquestación |
| **Model** | `models/{entity}.ts` | Acceso a BD: llama stored procedures, retorna tipos |
| **Query** | `queries/{entity}.ts` | Strings de llamada a stored procedures |

**Por qué esta separación:** Permite testear cada capa independientemente (service sin BD, model sin lógica), reutilizar services entre endpoints, y mantener los controllers como simples adaptadores HTTP.

> **REGLA ESTRICTA:** Ninguna capa puede saltarse a otra. El service nunca importa nada de `express`. El controller nunca hace queries a la BD. El model nunca contiene lógica de negocio. Si algo no encaja, es señal de que pertenece a otra capa.

> **NOTA:** Cada servicio vive dentro de un proyecto principal (monorepo o multi-repo según la escala).

---

## 2. Creación del Proyecto

```bash
mkdir api-<nombre>
cd api-<nombre>
yarn init -y
```

---

## 3. Configuración de TypeScript

### Instalación

```bash
yarn add typescript @types/node ts-node-dev --dev
npx tsc --init
```

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "./dist",
    "rootDir": "./src",
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "strict": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

> **Nota:** Se usa `ES2022` como target y `Node16` para module resolution, habilitando top-level await y ESM nativo. Las opciones `noUnusedLocals`, `noImplicitReturns` y `noFallthroughCasesInSwitch` elevan la calidad del código y evitan bugs silenciosos.

---

## 4. Dependencias

### Producción

```bash
yarn add express cors helmet dotenv pg zod uuid pino pino-pretty \
  bcryptjs jsonwebtoken express-rate-limit hpp cookie-parser
```

### Desarrollo

```bash
yarn add -D typescript @types/node @types/express @types/cors @types/pg \
  @types/bcryptjs @types/jsonwebtoken @types/cookie-parser @types/uuid @types/hpp \
  ts-node-dev nodemon vitest @vitest/coverage-v8 supertest @types/supertest \
  dbmate@2.37.0
```

### Decisiones de librería

| Librería | Reemplaza | Razón |
| ------------------ | ----------------------- | ----------------------------------------------------------------- |
| `zod` | `joi` | Inferencia de tipos nativa en TypeScript, schemas más ergonómicos |
| `pino` + `pino-pretty` | `winston` | ~5x más rápido, JSON nativo, mejor para producción |
| Clases de error propias | `@hapi/boom` | Menor dependencia externa, mayor control |
| `express-rate-limit` | — | Protección contra brute force y DDoS |
| `hpp` | — | Protección contra HTTP Parameter Pollution |
| `cookie-parser` | — | Necesario para leer refresh tokens en httpOnly cookies |
| `vitest` | — | Testing moderno, rápido y compatible con TypeScript sin configuración extra |
| `dbmate` | `psql -f` manual / `docker-entrypoint-initdb.d` | Migraciones SQL puras con registro de lo aplicado (`schema_migrations`), una transacción por archivo y rollback (sección 24) |

> **Versiones verificadas (noviembre 2026):** Express 5.3, Zod 4.6, jsonwebtoken 9, bcryptjs 3, pino 10, express-rate-limit 8, helmet 8, pg 8. El código de esta guía compila y funciona con ellas; ante un cambio de versión mayor, ejecutar `yarn typecheck` y `yarn test` antes de actualizar.

> **Nota sobre `multer`:** Solo se instala en `api-files`. No va en el servicio principal. Principio de responsabilidad única.

---

## 5. Variables de Entorno

Crear el archivo `.env` en la raíz del proyecto:

```bash
# ─── Aplicación ───
NODE_ENV=development
API_NAME=api
API_PORT=3001
API_VERSION=v1

# ─── Base de Datos ───
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mydb
DB_USER=postgres
DB_PASSWORD=password
DB_POOL_MAX=20
DB_SSL=false

# ─── Migraciones (solo dbmate; la API usa las variables DB_*) ───
# Misma base de datos que DB_*, en formato URL. En producción: sslmode=require
DATABASE_URL=postgres://postgres:password@localhost:5432/mydb?sslmode=disable

# ─── JWT ───
JWT_ACCESS_SECRET=<clave-secreta-mínimo-64-caracteres>
JWT_REFRESH_SECRET=<otra-clave-secreta-mínimo-64-caracteres>
JWT_ACCESS_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
JWT_ISSUER=api-<nombre>

# ─── CORS ───
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# ─── Rate Limiting ───
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

> **SEGURIDAD:** Jamás hacer commit del archivo `.env`. En producción, usar un gestor de secretos (AWS Secrets Manager, HashiCorp Vault, GCP Secret Manager o variables de entorno inyectadas por el orquestador).

> **Generar claves JWT seguras:**
> ```bash
> node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
> ```
> Ejecutar dos veces: una para `JWT_ACCESS_SECRET` y otra para `JWT_REFRESH_SECRET`. Nunca usar la misma clave para ambos.

### .gitignore

```gitignore
# Dependencias
node_modules/
.pnp.js

# Build
dist/
build/

# Entorno
.env
.env.*
!.env.example

# Logs
logs/
*.log

# IDE
.vscode/
.idea/

# OS
.DS_Store
Thumbs.db

# Testing
coverage/
```

### .env.example

Mantener siempre este archivo en el repositorio con las claves pero sin valores reales. Es la referencia de onboarding para nuevos desarrolladores:

```bash
# ─── Aplicación ───
NODE_ENV=
API_NAME=
API_PORT=
API_VERSION=

# ─── Base de Datos ───
DB_HOST=
DB_PORT=
DB_NAME=
DB_USER=
DB_PASSWORD=
DB_POOL_MAX=
DB_SSL=

# ─── Migraciones (dbmate) ───
DATABASE_URL=

# ─── JWT ───
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRATION=
JWT_REFRESH_EXPIRATION=
JWT_ISSUER=

# ─── CORS ───
CORS_ALLOWED_ORIGINS=

# ─── Rate Limiting ───
RATE_LIMIT_WINDOW_MS=
RATE_LIMIT_MAX_REQUESTS=
```

---

## 6. Estructura de Directorios

```
api-<nombre>/
├── src/
│   ├── interfaces/        # Interfaces y tipos TypeScript
│   │   ├── auth.ts
│   │   ├── response.ts
│   │   └── models/
│   │       └── {entity}.ts
│   ├── middlewares/        # Middlewares de Express
│   │   ├── auth.ts            # Verificación de JWT y autorización por roles
│   │   ├── cors.ts            # Configuración CORS
│   │   ├── errorHandler.ts    # Manejo centralizado de errores
│   │   ├── notFoundHandler.ts # Rutas no encontradas
│   │   ├── rateLimiter.ts     # Rate limiting
│   │   ├── requestLogger.ts   # Log de peticiones con Request ID
│   │   ├── securityHeaders.ts # Headers de seguridad (Helmet)
│   │   └── validateRequest.ts # Validación genérica con Zod
│   ├── routers/           # Definición de rutas
│   │   ├── index.ts           # Registra todos los routers bajo /api/v1
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── controllers/       # Manejo de request/response HTTP
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── services/          # Lógica de negocio
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── models/            # Interacción con base de datos
│   │   ├── user.ts            # Siempre existe: auth lo necesita
│   │   └── {entity}.ts
│   ├── queries/           # Strings de llamada a stored procedures
│   │   ├── user.ts
│   │   └── {entity}.ts
│   ├── schemas/           # Esquemas de validación (Zod)
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── utils/             # Configuración y utilidades
│   │   ├── config.ts          # Variables de entorno centralizadas
│   │   ├── database.ts        # Pool de conexión PostgreSQL + helper dbQuery
│   │   ├── dbError.ts         # Traducción SQLSTATE → AppError (mapDbError)
│   │   ├── errors.ts          # Clases de error personalizadas
│   │   ├── jwt.ts             # Generación y verificación de tokens
│   │   ├── logger.ts          # Instancia de pino
│   │   └── sendResponse.ts    # Helper de respuesta estándar
│   ├── app.ts             # Configuración de Express (middlewares, rutas)
│   └── server.ts          # Punto de entrada (arranque, graceful shutdown)
├── tests/
│   ├── unit/
│   │   ├── services/
│   │   └── utils/
│   └── integration/
│       └── routes/
├── migrations/            # Scripts SQL de BD (ver sección 24)
│   ├── 001_initial_schema.sql
│   └── 002_auth_tokens.sql
├── .dockerignore
├── .env
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## 7. Configuración (config)

La configuración vive en `src/utils/config.ts`. No existe carpeta `config/` separada — config es una utilidad más.

**Por qué:** Centraliza todas las variables de entorno en un único objeto `config` con validación al arranque. Si falta una variable crítica, el servicio falla inmediatamente con un mensaje claro en lugar de fallar silenciosamente en runtime.

```typescript
// src/utils/config.ts
import dotenv from "dotenv";
dotenv.config();

function requireEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Variable de entorno requerida no encontrada: ${key}`);
  }
  return value;
}

const config = {
  // Aplicación
  nodeEnv: requireEnv("NODE_ENV", "development"),
  apiName: requireEnv("API_NAME", "api"),
  apiPort: parseInt(requireEnv("API_PORT", "3001"), 10),
  apiVersion: requireEnv("API_VERSION", "v1"),
  isDev: process.env.NODE_ENV !== "production",

  // Base de Datos
  db: {
    host: requireEnv("DB_HOST", "localhost"),
    port: parseInt(requireEnv("DB_PORT", "5432"), 10),
    name: requireEnv("DB_NAME", "postgres"),
    user: requireEnv("DB_USER", "postgres"),
    password: requireEnv("DB_PASSWORD"),
    poolMax: parseInt(requireEnv("DB_POOL_MAX", "20"), 10),
    ssl: requireEnv("DB_SSL", "false") === "true",
  },

  // JWT
  jwt: {
    accessSecret: requireEnv("JWT_ACCESS_SECRET"),
    refreshSecret: requireEnv("JWT_REFRESH_SECRET"),
    accessExpiration: requireEnv("JWT_ACCESS_EXPIRATION", "15m"),
    refreshExpiration: requireEnv("JWT_REFRESH_EXPIRATION", "7d"),
    issuer: requireEnv("JWT_ISSUER", "api"),
  },

  // CORS
  corsAllowedOrigins: requireEnv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000",
  )
    .split(",")
    .map((origin) => origin.trim()),

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(requireEnv("RATE_LIMIT_WINDOW_MS", "900000"), 10),
    maxRequests: parseInt(requireEnv("RATE_LIMIT_MAX_REQUESTS", "100"), 10),
  },
} as const;

export default config;
```

> **Nota:** La función `requireEnv` lanza un error al iniciar el servicio si falta alguna variable de entorno crítica (como `DB_PASSWORD` o `JWT_ACCESS_SECRET`), evitando fallos silenciosos en runtime. El servidor nunca llega a escuchar si hay variables faltantes.

---

## 8. Logger

```typescript
// src/utils/logger.ts
import pino from "pino";
import config from "./config";

const logger = pino({
  level: config.isDev ? "debug" : "info",
  transport: config.isDev
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:yyyy-mm-dd HH:MM:ss",
          ignore: "pid,hostname",
        },
      }
    : undefined,
  base: {
    service: config.apiName,
    env: config.nodeEnv,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // En producción, los logs salen como JSON puro para ingesta en
  // ELK, Datadog, CloudWatch, etc.
  formatters: {
    level: (label) => ({ level: label }),
  },
  redact: {
    // Campos que NUNCA deben aparecer en logs, ni siquiera enmascarados parcialmente
    paths: [
      "req.headers.authorization",
      "req.body.password",
      "*.password",
      "*.token",
      "*.refreshToken",
      "*.passwordHash",
    ],
    censor: "[REDACTED]",
  },
});

export default logger;
```

> **Por qué pino sobre winston:** Pino es ~5x más rápido en benchmarks. La opción `redact` enmascara automáticamente datos sensibles en los logs (passwords, tokens), lo cual es crítico para cumplimiento normativo (GDPR, SOC 2). En producción, los logs van como JSON puro para ser procesados por sistemas de observabilidad.

---

## 9. Base de Datos

```typescript
// src/utils/database.ts
import pg from "pg";
import config from "./config";
import logger from "./logger";
import { mapDbError } from "./dbError";

const { Pool } = pg;

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.name,
  user: config.db.user,
  password: config.db.password,
  max: config.db.poolMax,
  idleTimeoutMillis: 30000,       // Cerrar conexiones inactivas después de 30s
  connectionTimeoutMillis: 5000,  // Fallar si no hay conexión disponible en 5s
  keepAlive: true,
  options: "-c timezone=America/Santiago",
  ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,
});

// Evento de conexión nueva al pool
pool.on("connect", () => {
  logger.debug("Nueva conexión al pool de base de datos");
});

// Manejo de errores inesperados en clientes inactivos
pool.on("error", (err) => {
  logger.error({ err }, "Error inesperado en cliente PostgreSQL inactivo");
});

// Verificación de conectividad al inicio del servidor
export async function testConnection(): Promise<void> {
  try {
    const client = await pool.connect();
    await client.query("SELECT NOW()");
    client.release();
    logger.info("Conexión a base de datos verificada correctamente");
  } catch (err) {
    logger.fatal({ err }, "No se pudo conectar a la base de datos");
    process.exit(1);
  }
}

/**
 * Ejecuta una stored function y retorna su resultado jsonb.
 *
 * Contrato con la BD (db-guide.md, sección 6):
 *  - Éxito → la función retorna jsonb; se devuelve `rows[0].data` tal cual.
 *  - Error → la función lanza una excepción con SQLSTATE; se traduce a AppError con mapDbError
 *    (AP404 → NotFoundError, 23505 → ConflictError, etc.). Errores no reconocidos se relanzan → 500.
 *
 * Es la ÚNICA forma en que los models hablan con PostgreSQL.
 */
export async function dbQuery<T>(text: string, params: unknown[] = []): Promise<T> {
  try {
    const result = await pool.query(text, params);
    return result.rows[0].data as T;
  } catch (err) {
    throw mapDbError(err);
  }
}

export default pool;
```

> **Nota:** Se incluye `connectionTimeoutMillis` para no bloquear indefinidamente, manejo de eventos `error` del pool, y una función `testConnection()` que se invoca en `server.ts` antes de empezar a escuchar. Si la BD no está disponible, el servicio falla rápido en lugar de aceptar requests sin conexión.

> **Por qué `dbQuery`:** las funciones PostgreSQL no retornan un `{ status }` que haya que revisar: o retornan el dato, o lanzan una excepción con un código SQLSTATE. `dbQuery` concentra en un solo lugar la lectura de `rows[0].data` y la traducción de errores, de modo que ningún model repite `try/catch` ni chequeos de `null`. Ver `mapDbError` en la sección 21.

---

## 10. Interfaces y Tipos

```typescript
// src/interfaces/response.ts
//
// CONTRATO DE API — este formato debe estar sincronizado con: src/utils/sendResponse.ts
// Formato estándar de todas las respuestas del backend:
//   { success: true,  data: T,    error: null,  requestId?: string }               → éxito
//   { success: false, data: null, error: "msg", details?: FieldError[] }            → error
//
// `error` es SIEMPRE un string legible para el usuario. `details` solo aparece en errores
// de validación (400 de Zod) e indica el error de cada campo del formulario.
// El frontend espera exactamente esta estructura. No modificar sin coordinar con frontend-guide.
export interface FieldError {
  field: string;    // ruta del campo, ej. "email" o "items.0.price"
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: string | null;
  details?: FieldError[];
  requestId?: string;
}

// Roles disponibles en el sistema.
// FUENTE DE VERDAD: este tipo es el autoritativo en el backend.
// Sincronizar con: frontend → src/store/interfaces/response.interface.ts → UserRole
// Si se agrega un rol aquí, debe agregarse también en el frontend y en la BD (ENUM o CHECK).
export type UserRole = "admin" | "editor" | "viewer";
```

```typescript
// src/interfaces/auth.ts
import type { UserRole } from "./response";

export interface JwtPayload {
  sub: string;        // user id
  email: string;
  role: UserRole;     // tipado estricto — sincronizado con UserRole en response.ts
  iat?: number;
  exp?: number;
  iss?: string;
  jti?: string;       // JWT ID único para blacklisting
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// Extensión global de Express.Request para incluir el usuario autenticado
// Esto habilita req.user en cualquier parte del código con tipado completo
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
```

```typescript
// src/interfaces/models/user.ts
// Las interfaces reflejan exactamente el jsonb que retornan las funciones de PostgreSQL
// (db-guide.md, secciones 13.4 y 13.5). Ninguna incluye passwordHash salvo UserWithPassword.
import type { UserRole } from "../response";

// user_get_all / user_get_by_id / user_upsert (CRUD de administración)
export interface User {
  id: string;
  email: string;
  role: UserRole;       // sincronizado con UserRole en response.ts
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date | null; // null = nunca modificado
}

// user_get_by_email (solo login)
export interface UserWithPassword extends User {
  passwordHash: string;
}

// user_get_active_by_id: vista parcial usada en el payload JWT y en /api/v1/auth/me
export interface UserPublic {
  id: string;
  email: string;
  role: UserRole;       // sincronizado con UserRole en response.ts
}

// user_refresh_token_get_by_hash
export interface StoredRefreshToken {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null; // != null → token ya usado/revocado (posible robo si se reutiliza)
}
```

```typescript
// src/interfaces/models/area.ts — Entidad de dominio usada como ejemplo en toda la guía
// Refleja exactamente el jsonb de app.area_get_by_id (db-guide.md, sección 7.2).
// Nunca incluye deletedAt: las funciones solo retornan registros activos.
export interface Area {
  id: string;
  name: string;           // normalizado en BD con UPPER(TRIM())
  createdAt: Date;
  updatedAt: Date | null; // null = nunca modificado
}
```

```typescript
// src/interfaces/models/post.ts — Otro ejemplo de entidad de dominio
export interface Post {
  id: string;
  userId: string;
  message: string;
  image: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}
```

> **Convención de interfaces de modelos:** reflejan exactamente las claves del `jsonb` que retorna la stored function (camelCase). `updatedAt` siempre es `Date | null` y **no** se declara `deletedAt`, porque las funciones nunca retornan registros eliminados (`db-guide.md`, secciones 2 y 3).
>
> **Sobre el tipo `Date`:** `node-pg` no convierte las fechas que vienen dentro de un `jsonb`: llegan como string ISO 8601 (`"2026-11-09T16:52:09.039803-03:00"`) y así se serializan al cliente. Se tipan como `Date` por convención del backend; si un service necesita operar con ellas, debe convertirlas con `new Date(valor)`.

> **Convención de roles:** Los roles válidos son `admin`, `editor` y `viewer`. Están centralizados en el tipo `UserRole` de `src/interfaces/response.ts`, que es la fuente de verdad del backend. Todas las interfaces que usen roles deben importar `UserRole` desde ahí, nunca redefinir el literal union. El frontend debe mantener su propio `UserRole` sincronizado con este.

---

## 11. Seguridad

### 11.1 Principios Generales

La seguridad de un servicio backend se basa en **defensa en profundidad** — múltiples capas que, combinadas, protegen contra distintos vectores de ataque:

1. **Autenticación:** Verificar la identidad del solicitante (JWT, API keys)
2. **Autorización:** Verificar permisos del solicitante autenticado (roles)
3. **Validación de entrada:** Todo input es hostil hasta que se valide con Zod
4. **Cifrado en tránsito:** HTTPS obligatorio (TLS 1.3)
5. **Cifrado en reposo:** Passwords hasheados con bcrypt (cost ≥ 12), refresh tokens hasheados en BD
6. **Rate limiting:** Prevenir abuso y ataques de fuerza bruta
7. **Logging y monitoreo:** Detectar anomalías y responder a incidentes
8. **Principio de menor privilegio:** Cada componente accede solo a lo necesario

### 11.2 Helmet y Security Headers

```typescript
// src/middlewares/securityHeaders.ts
import helmet from "helmet";

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],    // NUNCA 'unsafe-inline' ni 'unsafe-eval'
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "same-origin" },
  dnsPrefetchControl: { allow: false },
  hsts: {
    maxAge: 63072000, // 2 años
    includeSubDomains: true,
    preload: true,
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  noSniff: true,
  xssFilter: false, // Deprecado en navegadores modernos, CSP lo reemplaza
  frameguard: { action: "deny" },
});
```

> **CRÍTICO:** Nunca incluir `'unsafe-inline'` ni `'unsafe-eval'` en las directivas CSP, ya que anulan por completo la protección contra XSS. Si se necesita inline scripting, utilizar nonces CSP. Verificar los headers con [securityheaders.com](https://securityheaders.com) antes de cada deploy.

### 11.3 Rate Limiting

```typescript
// src/middlewares/rateLimiter.ts
import rateLimit from "express-rate-limit";
import config from "../utils/config";

// Rate limiter general — aplica a todos los endpoints
export const generalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs, // 15 minutos por defecto
  max: config.rateLimit.maxRequests,   // 100 requests por ventana
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    error: "Demasiadas peticiones. Intente nuevamente más tarde.",
  },
  // Sin keyGenerator propio: el default usa req.ip, que ya considera el proxy gracias a
  // app.set("trust proxy", 1) (sección 22) y agrupa IPv6 por subred. Leer el header
  // X-Forwarded-For a mano permitiría a un cliente inventar una IP distinta en cada request.
});

// Rate limiter estricto para endpoints de autenticación
// Solo 10 intentos por ventana de 15 minutos para prevenir brute force
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    error: "Demasiados intentos de autenticación. Intente en 15 minutos.",
  },
  skipSuccessfulRequests: true, // No contar requests exitosos contra el límite
});
```

> **Producción con múltiples instancias:** En entornos con cluster o Kubernetes, reemplazar el store en memoria por Redis usando `rate-limit-redis` para que el conteo sea compartido entre instancias. El store en memoria es per-proceso y no escala horizontalmente.

### 11.4 CORS

```typescript
// src/middlewares/cors.ts
import cors from "cors";
import config from "../utils/config";
import logger from "../utils/logger";

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (curl, Postman, health checks, service-to-service)
    if (!origin) {
      callback(null, true);
      return;
    }

    if (config.corsAllowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn({ origin }, "Solicitud bloqueada por CORS");
      callback(new Error("No permitido por CORS"));
    }
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
  exposedHeaders: ["X-Request-ID"],   // Para trazabilidad en el cliente
  credentials: true,                  // Necesario para cookies (refresh tokens)
  maxAge: 86400,                      // Cachear preflight por 24 horas
  preflightContinue: false,
  optionsSuccessStatus: 204,
});
```

> **Nota:** Los orígenes permitidos se definen en variables de entorno (`CORS_ALLOWED_ORIGINS`), no hardcoded. En producción, esta lista debe contener solo los dominios del frontend. Nunca usar wildcard `*` en producción.

### 11.5 Validación y Sanitización de Entrada

```typescript
// src/middlewares/validateRequest.ts
import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

type RequestLocation = "body" | "params" | "query";

export function validateRequest(
  schema: ZodSchema,
  location: RequestLocation = "body",
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // schema.parse lanza ZodError si los datos son inválidos.
      // También transforma: trim(), toLowerCase(), strip de campos desconocidos.
      const parsed = schema.parse(req[location]);
      // Reemplazar con los datos validados y transformados. En Express 5, req.query es un
      // getter de solo lectura: defineProperty funciona igual para body, params y query.
      Object.defineProperty(req, location, { value: parsed, writable: true, configurable: true });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        // error: string (contrato ApiResponse) + details: error de cada campo
        res.status(400).json({
          success: false,
          data: null,
          error: "Datos de entrada inválidos",
          details: error.issues.map((e) => ({   // `issues` existe en Zod 3 y 4 (`errors` se eliminó en Zod 4)
            field: e.path.join("."),
            message: e.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
}
```

> **Principio:** Todo dato proveniente del exterior (body, params, query, headers) debe tratarse como potencialmente malicioso. Zod no solo valida sino que transforma, eliminando propiedades no declaradas en el schema (strip by default). Nunca acceder a `req.body.campo` sin haber pasado por `validateRequest` primero.

### 11.6 Protección contra Ataques Comunes

Los middlewares globales en `app.ts` activan las siguientes protecciones:

```typescript
// En app.ts (ver sección 22)
app.use(express.json({ limit: "10kb" }));           // Limitar tamaño del body
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(hpp());                                      // HTTP Parameter Pollution
```

**Resumen de protecciones activas:**

| Ataque | Protección |
| ----------------------- | ---------------------------------------------------------------------------- |
| SQL Injection | Queries parametrizadas (`$1`, `$2`, ...) — JAMÁS concatenar strings |
| XSS | Helmet CSP sin unsafe-inline, validación Zod, no renderizar HTML del usuario |
| CSRF | Cookies `SameSite=Strict`, verificación de Origin header via CORS |
| Brute Force | `authLimiter` (10 intentos / 15 min) en endpoints de auth |
| DDoS (capa app) | `generalLimiter`, `express.json({ limit })`, timeouts de pool de BD |
| Parameter Pollution | `hpp` middleware |
| Clickjacking | `X-Frame-Options: DENY` via Helmet |
| MIME Sniffing | `X-Content-Type-Options: nosniff` via Helmet |
| Man-in-the-Middle | HSTS con preload, TLS 1.3 obligatorio |
| Enumeración de usuarios | Respuestas genéricas en login (`"Credenciales inválidas"`) |
| Timing Attacks | `bcrypt.hash()` siempre se ejecuta, incluso si el usuario no existe |

---

## 12. Autenticación con JWT

### 12.1 Fundamentos de JWT

JSON Web Tokens (JWT) es el estándar para autenticación stateless en APIs. Se compone de tres partes codificadas en Base64URL separadas por puntos: `header.payload.signature`.

**Estrategia de doble token con cookies httpOnly:**

| Token | Propósito | Expiración | Almacenamiento |
| ----------------- | ---------------------------- | -------------- | ----------------------------------- |
| **Access Token** | Autenticar cada request | Corta (15 min) | Memoria del cliente (variable JS) |
| **Refresh Token** | Obtener nuevos access tokens | Larga (7 días) | Cookie `httpOnly` + `Secure` + `SameSite=Strict` |

**¿Por qué dos tokens?**
- Si un access token es interceptado, su ventana de uso es muy corta (15 min).
- El refresh token vive en una cookie `httpOnly`, completamente inaccesible desde JavaScript, protegiéndolo contra ataques XSS.
- Esta combinación es el estándar de la industria para SPAs y apps móviles.

**Flujo del cliente:**
1. Login → recibe `accessToken` en el body JSON, `refreshToken` en cookie httpOnly automática.
2. Requests autenticados → incluye `Authorization: Bearer <accessToken>` en el header.
3. Access token expirado → el cliente llama a `/api/v1/auth/refresh` (la cookie se envía automáticamente).
4. Logout → llama a `/api/v1/auth/logout` (la cookie se limpia en el servidor).
5. Recarga de página → el access token en memoria se pierde; el cliente llama a `/api/v1/auth/refresh` al iniciar para recuperar la sesión sin pedir credenciales.

### 12.2 Generación de Tokens

```typescript
// src/utils/jwt.ts
import jwt, { SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import config from "./config";
import { JwtPayload, TokenPair } from "../interfaces/auth";

const { jwt: jwtConfig } = config;

/**
 * Genera un par de tokens (access + refresh).
 * Cada token incluye un `jti` (JWT ID) único para permitir blacklisting individual.
 *
 * El `sub` va en el payload y por eso NO se pasa la opción `subject`:
 * jsonwebtoken lanza error si ambos están presentes
 * ('Bad "options.subject" option. The payload already has an "sub" property.').
 */
export function generateTokenPair(
  payload: Omit<JwtPayload, "iat" | "exp" | "iss" | "jti">,
): TokenPair {
  const accessTokenId = crypto.randomUUID();
  const refreshTokenId = crypto.randomUUID();

  const accessToken = jwt.sign(
    { ...payload, jti: accessTokenId },
    jwtConfig.accessSecret,
    {
      expiresIn: jwtConfig.accessExpiration as SignOptions["expiresIn"], // "15m", "1h", ...
      issuer: jwtConfig.issuer,
      algorithm: "HS256",
    },
  );

  const refreshToken = jwt.sign(
    { sub: payload.sub, jti: refreshTokenId },
    jwtConfig.refreshSecret,
    {
      expiresIn: jwtConfig.refreshExpiration as SignOptions["expiresIn"], // "7d", ...
      issuer: jwtConfig.issuer,
      algorithm: "HS256",
    },
  );

  return { accessToken, refreshToken };
}

/**
 * Hash SHA-256 (hex, 64 caracteres) de un refresh token, para guardarlo y buscarlo en BD.
 * No se usa bcrypt: solo considera los primeros 72 bytes, que en un JWT son iguales
 * para todos los tokens del mismo usuario (ver db-guide.md, sección 13.2).
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Fecha de expiración real de un token firmado (claim `exp`).
 * Se usa para expires_at en BD y para la cookie, de modo que ambos respeten
 * JWT_REFRESH_EXPIRATION en vez de un valor fijo.
 */
export function getTokenExpiration(token: string): Date {
  const decoded = jwt.decode(token) as JwtPayload | null;
  if (!decoded?.exp) throw new Error("El token no tiene claim exp");
  return new Date(decoded.exp * 1000);
}

/**
 * Verifica un access token y retorna su payload.
 * Lanza error si el token es inválido, expirado o fue manipulado.
 */
export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, jwtConfig.accessSecret, {
    issuer: jwtConfig.issuer,
    algorithms: ["HS256"],  // CRÍTICO: previene el ataque "algorithm none"
  }) as JwtPayload;
}

/**
 * Verifica un refresh token y retorna su payload.
 */
export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, jwtConfig.refreshSecret, {
    issuer: jwtConfig.issuer,
    algorithms: ["HS256"],
  }) as JwtPayload;
}
```

> **Seguridad:** Siempre especificar `algorithms: ["HS256"]` en `verify()` para prevenir el ataque "algorithm none" donde un atacante envía un token sin firma.
>
> **Producción avanzada:** Para servicios críticos o microservicios múltiples, considerar RS256 (asimétrico) donde el servicio de auth firma con la clave privada y los demás servicios verifican con la clave pública, sin necesidad de compartir el secreto.

### 12.3 Middleware de Verificación y Autorización

```typescript
// src/middlewares/auth.ts
import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt";
import * as AuthService from "../services/auth";
import type { JwtPayload } from "../interfaces/auth";
import type { UserRole } from "../interfaces/response";
import logger from "../utils/logger";

function rejectUnauthorized(req: Request, res: Response, message: string): void {
  logger.warn({ ip: req.ip }, `Autenticación fallida: ${message}`);
  res.status(401).json({ success: false, data: null, error: message });
}

/**
 * Middleware de autenticación.
 * 1. Verifica el JWT en el header Authorization: Bearer <token> (firma, issuer, expiración).
 * 2. Verifica que el token no esté en la blacklist (revocado por logout).
 * Si ambos pasan, adjunta el payload a req.user y llama next().
 *
 * Es async: un error de BD al consultar la blacklist se pasa a next(err) → 500.
 * Express 4 no captura promesas rechazadas, por eso el try/catch explícito.
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    rejectUnauthorized(req, res, "Token de autenticación no proporcionado");
    return;
  }

  const token = authHeader.split(" ")[1];

  let payload: JwtPayload;
  try {
    payload = verifyAccessToken(token);
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.name === "TokenExpiredError"
        ? "Token expirado"
        : "Token inválido";
    rejectUnauthorized(req, res, message);
    return;
  }

  // Todos los tokens emitidos llevan jti; uno sin jti no fue emitido por este servicio
  if (!payload.jti) {
    rejectUnauthorized(req, res, "Token inválido");
    return;
  }

  try {
    if (await AuthService.isTokenRevoked(payload.jti)) {
      rejectUnauthorized(req, res, "Token revocado");
      return;
    }
  } catch (err) {
    next(err);
    return;
  }

  req.user = payload;
  next();
}

/**
 * Middleware de autorización por roles.
 * SIEMPRE se usa después de authenticate().
 * Los roles permitidos son tipados con UserRole, por lo que TypeScript detecta
 * en compilación si se pasa un rol que no existe en el sistema.
 *
 * Uso en router:
 *   router.delete("/remove/:id", authenticate, authorize("admin"), AreaController.remove);
 *   router.post("/upsert", authenticate, authorize("admin", "editor"), AreaController.upsert);
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        data: null,
        error: "No autenticado",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(
        { userId: req.user.sub, role: req.user.role, required: allowedRoles },
        "Acceso denegado por rol insuficiente",
      );
      res.status(403).json({
        success: false,
        data: null,
        error: "No tiene permisos para acceder a este recurso",
      });
      return;
    }

    next();
  };
}
```

**Opcional — autenticación por API Key (service-to-service):** solo en servicios que reciben llamadas de otros servicios (ej. `api-files`, `api-email`), no en el servicio principal. Se activa con tres cambios juntos; sin ellos el proyecto no compila, por eso no forma parte del `middlewares/auth.ts` base:

```bash
# .env y .env.example
API_KEY=<clave-secreta-mínimo-64-caracteres>
```

```typescript
// src/utils/config.ts — agregar dentro del objeto config
  apiKey: requireEnv("API_KEY"),
```

```typescript
// src/middlewares/apiKey.ts
import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import config from "../utils/config";
import logger from "../utils/logger";

/**
 * Valida el header "X-API-Key" contra config.apiKey.
 * Usa timingSafeEqual para que el tiempo de respuesta no revele cuántos caracteres coinciden.
 */
export function apiKeyAuth(req: Request, res: Response, next: NextFunction): void {
  const received = Buffer.from((req.headers["x-api-key"] as string | undefined) ?? "");
  const expected = Buffer.from(config.apiKey);

  const isValid =
    received.length === expected.length && crypto.timingSafeEqual(received, expected);

  if (!isValid) {
    logger.warn({ ip: req.ip }, "API Key inválida o ausente");
    res.status(401).json({ success: false, data: null, error: "API key inválida" });
    return;
  }

  next();
}
```

**Roles disponibles en el sistema:**

| Rol | Descripción | Acceso |
|---|---|---|
| `admin` | Administrador total | Todos los endpoints, incluyendo crear usuarios y eliminar recursos |
| `editor` | Editor de contenido | Lectura y escritura (upsert), sin eliminación |
| `viewer` | Solo lectura | Solo endpoints GET |

**Cómo usar `authorize` en un router:**

```typescript
// Solo admins pueden eliminar
router.delete("/remove/:id", authenticate, authorize("admin"), AreaController.remove);

// Admins y editors pueden crear/actualizar
router.post("/upsert", authenticate, authorize("admin", "editor"), AreaController.upsert);

// Todos los roles autenticados pueden leer
router.get("/getAll", authenticate, AreaController.getAll);
```

### 12.4 Refresh Tokens y Rotación

El service de auth sigue el mismo patrón de capas que el resto del sistema: usa `models/user.ts` para acceder a la BD, no hace queries directamente. Las funciones de BD están en `db-guide.md`, secciones 13.4 y 13.5.

```typescript
// src/queries/user.ts
// ─── Autenticación ───
export const getByEmail = `SELECT app.user_get_by_email($1) AS data`;
export const getActiveById = `SELECT app.user_get_active_by_id($1) AS data`;
export const insertRefreshToken = `SELECT app.user_refresh_token_insert($1, $2, $3) AS data`;
export const getRefreshTokenByHash = `SELECT app.user_refresh_token_get_by_hash($1) AS data`;
export const revokeRefreshToken = `SELECT app.user_refresh_token_revoke($1) AS data`;
export const revokeAllRefreshTokens = `SELECT app.user_refresh_tokens_revoke_all($1) AS data`;
export const blacklistToken = `SELECT app.token_blacklist_insert($1, $2, $3) AS data`;
export const isTokenBlacklisted = `SELECT app.token_blacklist_exists($1) AS data`;

// ─── Gestión de usuarios (CRUD, sección 12.6) ───
export const getAll = `SELECT app.user_get_all() AS data`;
export const getById = `SELECT app.user_get_by_id($1) AS data`;
export const upsert = `SELECT app.user_upsert($1, $2, $3, $4, $5) AS data`; // id, email, role, passwordHash, isActive
export const remove = `SELECT app.user_delete_by_id($1) AS data`;
```

```typescript
// src/models/user.ts
// Todas las llamadas pasan por dbQuery: retornan el dato o lanzan el AppError correspondiente.
import { dbQuery } from "../utils/database";
import * as queries from "../queries/user";
import type { UserRole } from "../interfaces/response";
import {
  User,
  UserWithPassword,
  UserPublic,
  StoredRefreshToken,
} from "../interfaces/models/user";

// ─── Autenticación ───

/** Lanza NotFoundError (AP404) si el email no existe. Única función que trae passwordHash. */
export function getByEmail(email: string): Promise<UserWithPassword> {
  return dbQuery(queries.getByEmail, [email]);
}

/** Lanza NotFoundError (AP404) si el usuario no existe, fue eliminado o está inactivo. */
export function getActiveById(id: string): Promise<UserPublic> {
  return dbQuery(queries.getActiveById, [id]);
}

export function insertRefreshToken(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
): Promise<{ id: string }> {
  return dbQuery(queries.insertRefreshToken, [userId, tokenHash, expiresAt]);
}

/** Incluye tokens revocados (para detectar reuso). Lanza NotFoundError (AP404) si no existe. */
export function getRefreshTokenByHash(tokenHash: string): Promise<StoredRefreshToken> {
  return dbQuery(queries.getRefreshTokenByHash, [tokenHash]);
}

/** Lanza ConflictError (AP409) si el token ya estaba revocado. */
export function revokeRefreshToken(tokenId: string): Promise<{ id: string }> {
  return dbQuery(queries.revokeRefreshToken, [tokenId]);
}

export function revokeAllRefreshTokens(userId: string): Promise<{ revokedCount: number }> {
  return dbQuery(queries.revokeAllRefreshTokens, [userId]);
}

export function blacklistToken(
  jti: string,
  userId: string,
  expiresAt: Date,
): Promise<{ jti: string }> {
  return dbQuery(queries.blacklistToken, [jti, userId, expiresAt]);
}

export async function isTokenBlacklisted(jti: string): Promise<boolean> {
  const result = await dbQuery<{ blacklisted: boolean }>(queries.isTokenBlacklisted, [jti]);
  return result.blacklisted;
}

// ─── Gestión de usuarios (CRUD) ───

export function getAll(): Promise<User[]> {
  return dbQuery(queries.getAll);
}

/** Incluye usuarios inactivos. Lanza NotFoundError (AP404) si no existe o fue eliminado. */
export function getById(id: string): Promise<User> {
  return dbQuery(queries.getById, [id]);
}

/**
 * Crea (id null) o actualiza un usuario. passwordHash / isActive null = no cambiar.
 * AP422 (falta contraseña al crear) · AP404 · AP409 (email duplicado o último admin)
 */
export function upsert(
  id: string | null,
  email: string,
  role: UserRole,
  passwordHash: string | null,
  isActive: boolean | null,
): Promise<User> {
  return dbQuery(queries.upsert, [id, email, role, passwordHash, isActive]);
}

/** Lista actualizada. AP404 si no existe · AP409 si es el último admin activo. */
export function remove(id: string): Promise<User[]> {
  return dbQuery(queries.remove, [id]);
}
```

```typescript
// src/services/auth.ts
import bcrypt from "bcryptjs";
import * as UserModel from "../models/user";
import {
  generateTokenPair,
  verifyRefreshToken,
  hashToken,
  getTokenExpiration,
} from "../utils/jwt";
import { TokenPair, JwtPayload } from "../interfaces/auth";
import { UserPublic, UserWithPassword, StoredRefreshToken } from "../interfaces/models/user";
import { UnauthorizedError, NotFoundError, ConflictError } from "../utils/errors";
import logger from "../utils/logger";

const SALT_ROUNDS = 12;

/**
 * En auth, "no encontrado" y "conflicto" NUNCA se exponen como 404/409:
 * revelarían si un email o token existe. Se convierten siempre en 401 genérico.
 */
function toUnauthorized(err: unknown, message: string): never {
  if (err instanceof NotFoundError || err instanceof ConflictError) {
    throw new UnauthorizedError(message);
  }
  throw err; // cualquier otro error (BD caída, bug) sigue su curso → 500
}

/**
 * Emite un par de tokens y guarda el SHA-256 del refresh token.
 * expires_at se toma del claim `exp` del token firmado: respeta JWT_REFRESH_EXPIRATION.
 */
async function issueTokens(user: UserPublic): Promise<TokenPair> {
  const tokenPair = generateTokenPair({ sub: user.id, email: user.email, role: user.role });

  await UserModel.insertRefreshToken(
    user.id,
    hashToken(tokenPair.refreshToken),
    getTokenExpiration(tokenPair.refreshToken),
  );

  return tokenPair;
}

/**
 * Login: verifica credenciales y retorna par de tokens.
 * IMPORTANTE: los mensajes de error son deliberadamente genéricos
 * para evitar enumeración de usuarios (no revelar si el email existe).
 */
export async function login(email: string, password: string): Promise<TokenPair> {
  let user: UserWithPassword;

  try {
    user = await UserModel.getByEmail(email);
  } catch (err) {
    if (err instanceof NotFoundError) {
      // Ejecutar hash igualmente para prevenir timing attacks
      // (así un email inexistente tarda lo mismo que uno incorrecto)
      await bcrypt.hash(password, SALT_ROUNDS);
    }
    return toUnauthorized(err, "Credenciales inválidas");
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError("Credenciales inválidas");
  }

  if (!user.isActive) {
    throw new UnauthorizedError("Credenciales inválidas"); // No revelar que el usuario está inactivo
  }

  return issueTokens(user);
}

/**
 * Refresh: rota el refresh token (el antiguo queda invalidado).
 * Implementa "Refresh Token Rotation" con detección de reuso:
 * si se presenta un refresh token que YA fue revocado → se invalidan TODOS
 * los tokens del usuario (posible robo detectado).
 */
export async function refresh(currentRefreshToken: string): Promise<TokenPair> {
  let decoded: JwtPayload;

  try {
    decoded = verifyRefreshToken(currentRefreshToken);
  } catch {
    throw new UnauthorizedError("Refresh token inválido o expirado");
  }

  // Búsqueda directa por hash (índice único), incluso si está revocado
  let stored: StoredRefreshToken;
  try {
    stored = await UserModel.getRefreshTokenByHash(hashToken(currentRefreshToken));
  } catch (err) {
    return toUnauthorized(err, "Refresh token inválido"); // AP404: nunca emitido o ya purgado
  }

  if (stored.userId !== decoded.sub) {
    throw new UnauthorizedError("Refresh token inválido");
  }

  if (stored.revokedAt) {
    // Reuso de un token ya rotado/revocado: posible robo → cerrar todas las sesiones
    logger.error(
      { userId: decoded.sub },
      "Posible robo de refresh token: reuso de token revocado",
    );
    await UserModel.revokeAllRefreshTokens(decoded.sub);
    throw new UnauthorizedError("Refresh token inválido");
  }

  try {
    // Revocar el token actual (rotación). AP409 si otra request concurrente ya lo usó.
    await UserModel.revokeRefreshToken(stored.id);

    // Datos actualizados del usuario. AP404 si fue eliminado o desactivado.
    const user = await UserModel.getActiveById(decoded.sub);

    return await issueTokens(user);
  } catch (err) {
    return toUnauthorized(err, "Refresh token inválido");
  }
}

/**
 * Logout: invalida el access token actual (blacklist) y todas las sesiones del usuario.
 */
export async function logout(user: JwtPayload): Promise<void> {
  if (user.jti && user.exp) {
    await UserModel.blacklistToken(user.jti, user.sub, new Date(user.exp * 1000));
  }
  await UserModel.revokeAllRefreshTokens(user.sub);
}

/**
 * ¿El access token fue revocado (logout)? Lo usa el middleware authenticate.
 */
export function isTokenRevoked(jti: string): Promise<boolean> {
  return UserModel.isTokenBlacklisted(jti);
}

/**
 * Me: retorna el perfil del usuario autenticado (solo si sigue activo).
 */
export async function me(userId: string): Promise<UserPublic> {
  try {
    return await UserModel.getActiveById(userId);
  } catch (err) {
    return toUnauthorized(err, "Usuario no encontrado");
  }
}
```

> **Refresh Token Rotation:** Cada vez que se usa un refresh token, se genera uno nuevo y el anterior se revoca (pero se conserva hasta expirar). Si se presenta un refresh token **revocado**, se invalidan **todos** los tokens del usuario, asumiendo que hubo un robo: el atacante y el usuario legítimo quedan ambos fuera, y el usuario vuelve a iniciar sesión.

### 12.5 Blacklisting de Tokens

Un access token es válido hasta su expiración (15 min) aunque el usuario cierre sesión. Para revocarlo antes, el logout guarda su `jti` en `app.token_blacklist` y el middleware `authenticate` (sección 12.3) lo consulta **en cada request autenticado**:

```
POST /api/v1/auth/logout → AuthService.logout → token_blacklist_insert(jti, userId, exp)
                                               → user_refresh_tokens_revoke_all(userId)

Cada request      → authenticate → verifyAccessToken (firma, issuer, exp)
                                 → AuthService.isTokenRevoked(jti) → token_blacklist_exists(jti)
                                     · blacklisted = true → 401 "Token revocado"
```

- Las tablas, funciones y la limpieza diaria de tokens expirados están en `db-guide.md`, secciones 13.2–13.6 (las migraciones están en la sección 24 de esta guía).
- **Costo:** una consulta por PK (`jti`) por request autenticado. La tabla se mantiene pequeña porque solo contiene tokens aún no expirados (como máximo 15 min de logouts).

> **Producción con alto tráfico:** reemplazar la consulta a PostgreSQL por Redis (consulta O(1), TTL automático igual a la expiración del token), manteniendo la misma firma de `AuthService.isTokenRevoked`:
> ```typescript
> export async function isTokenRevoked(jti: string): Promise<boolean> {
>   return (await redis.exists(`blacklist:${jti}`)) === 1;
> }
> ```

### 12.6 Gestión de Usuarios

No existe `/register` público: los usuarios los crea un administrador vía `/api/v1/users/*`. Las reglas de negocio (contraseña obligatoria al crear, protección del último admin, cierre de sesiones al cambiar contraseña o desactivar) viven en las stored functions (`db-guide.md`, sección 13.5); la API valida el input, hashea la contraseña y traduce los errores.

| Endpoint | Método | Acceso | Errores de negocio |
|---|---|---|---|
| `/users/getAll` | GET | `admin` | — |
| `/users/getById/:id` | GET | `admin` | 404 |
| `/users/upsert` | POST | `admin` | 400 (falta contraseña al crear) · 404 · 409 (email duplicado, último admin) |
| `/users/remove/:id` | DELETE | `admin` | 404 · 409 (último admin) |

```typescript
// src/schemas/user.ts
import { z } from "zod";

export const upsertUserSchema = z
  .object({
    id: z.string().uuid().optional(),                          // ausente → crear, presente → actualizar
    email: z.string().trim().toLowerCase().email("El email no es válido").max(255), // limpiar antes de validar
    role: z.enum(["admin", "editor", "viewer"]),               // sincronizado con UserRole
    password: z.string().min(12, "Mínimo 12 caracteres").max(72).optional(), // 72: límite de bcrypt
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.id !== undefined || data.password !== undefined, {
    message: "La contraseña es requerida para crear un usuario",
    path: ["password"],
  });

export type UpsertUserInput = z.infer<typeof upsertUserSchema>;
```

```typescript
// src/services/user.ts
import bcrypt from "bcryptjs";
import * as UserModel from "../models/user";
import { User } from "../interfaces/models/user";
import { UpsertUserInput } from "../schemas/user";

const SALT_ROUNDS = 12;

export function getAll(): Promise<User[]> {
  return UserModel.getAll();
}

export function getById(id: string): Promise<User> {
  return UserModel.getById(id);                    // AP404 → 404
}

export async function upsert(data: UpsertUserInput): Promise<User> {
  // La contraseña llega en texto plano solo hasta aquí: a la BD va únicamente el hash
  const passwordHash = data.password ? await bcrypt.hash(data.password, SALT_ROUNDS) : null;

  return UserModel.upsert(
    data.id ?? null,
    data.email,
    data.role,
    passwordHash,                                  // null = no cambiar (solo en update)
    data.isActive ?? null,                         // null = no cambiar
  );
}

export function remove(id: string): Promise<User[]> {
  return UserModel.remove(id);                     // AP404 → 404 · AP409 (último admin) → 409
}
```

```typescript
// src/controllers/user.ts
import { Request, Response, NextFunction } from "express";
import * as UserService from "../services/user";
import { sendResponse } from "../utils/sendResponse";

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await UserService.getAll()); } catch (err) { next(err); }
}
export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await UserService.getById(req.params.id as string)); } catch (err) { next(err); }
}
export async function upsert(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await UserService.upsert(req.body), req.body.id ? 200 : 201); } catch (err) { next(err); }
}
export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await UserService.remove(req.params.id as string)); } catch (err) { next(err); }
}
```

```typescript
// src/routers/user.ts — todas las rutas exigen rol admin
import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validateRequest";
import { upsertUserSchema } from "../schemas/user";
import * as UserController from "../controllers/user";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get("/getAll", UserController.getAll);
router.get("/getById/:id", UserController.getById);
router.post("/upsert", validateRequest(upsertUserSchema, "body"), UserController.upsert);
router.delete("/remove/:id", UserController.remove);

export default router;
```

> **Respuestas:** las funciones de usuarios nunca retornan `passwordHash` (solo `user_get_by_email`, que usa exclusivamente el login). Ejemplo de error de negocio al intentar degradar al único administrador:
> ```json
> HTTP/1.1 409 Conflict
> { "success": false, "data": null, "error": "No se puede quitar el último administrador activo" }
> ```

---

## 13. Manejo de Sesiones

### 13.1 Estrategia Stateless vs Stateful

| Aspecto | Stateless (JWT) | Stateful (Sesiones en servidor) |
| -------------------- | ---------------------------- | ------------------------------- |
| Almacenamiento | Token en cliente | Sesión en servidor (Redis/BD) |
| Escalabilidad | Alta (sin estado compartido) | Requiere store compartido |
| Revocación inmediata | Requiere blacklist | Nativa (eliminar sesión) |
| Ideal para | APIs REST, microservicios | Apps monolíticas, admin panels |

**Esta guía usa un enfoque híbrido:** JWT stateless para access tokens (rendimiento) con refresh tokens almacenados en BD (control de revocación) y entregados en cookies httpOnly (seguridad).

### 13.2 Flujo Completo de Autenticación

```
┌──────────┐                           ┌──────────┐                    ┌──────────┐
│  Cliente  │                           │   API    │                    │    BD    │
└────┬─────┘                           └────┬─────┘                    └────┬─────┘
     │  POST /api/v1/auth/login              │                              │
     │  { email, password }                  │                              │
     │──────────────────────────────────────>│                              │
     │                                       │  Verificar credenciales      │
     │                                       │─────────────────────────────>│
     │                                       │<─────────────────────────────│
     │                                       │  Guardar refresh hash en BD  │
     │                                       │─────────────────────────────>│
     │  { accessToken } (body JSON)          │                              │
     │  Set-Cookie: refreshToken (httpOnly)  │                              │
     │<──────────────────────────────────────│                              │
     │                                       │                              │
     │  GET /api/v1/areas/getAll             │                              │
     │  Authorization: Bearer <accessToken>  │                              │
     │──────────────────────────────────────>│                              │
     │                                       │  Verificar JWT               │
     │  { success: true, data: [...] }       │                              │
     │<──────────────────────────────────────│                              │
     │                                       │                              │
     │  [Access token expira en 15 min]      │                              │
     │                                       │                              │
     │  POST /api/v1/auth/refresh            │                              │
     │  (cookie refreshToken enviada auto)   │                              │
     │──────────────────────────────────────>│                              │
     │                                       │  Verificar + revocar actual  │
     │                                       │  Guardar nuevo hash en BD    │
     │                                       │─────────────────────────────>│
     │  { accessToken } (body JSON)          │                              │
     │  Set-Cookie: refreshToken (httpOnly)  │                              │
     │<──────────────────────────────────────│                              │
```

### 13.3 Logout y Revocación

```typescript
// src/controllers/auth.ts
import { Request, Response, NextFunction } from "express";
import * as AuthService from "../services/auth";
import config from "../utils/config";
import { getTokenExpiration } from "../utils/jwt";
import { sendResponse } from "../utils/sendResponse";

// La cookie solo viaja al endpoint de refresh: /api/v1/auth/refresh
const REFRESH_COOKIE_PATH = `/api/${config.apiVersion}/auth/refresh`;

/**
 * Configuración de la cookie del refresh token.
 * Se usa tanto en login como en refresh para consistencia.
 * La cookie expira exactamente cuando expira el token (claim `exp`),
 * de modo que respeta JWT_REFRESH_EXPIRATION sin duplicar el valor.
 */
function setRefreshTokenCookie(res: Response, refreshToken: string): void {
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,                // No accesible desde JavaScript
    secure: !config.isDev,         // Solo HTTPS (en desarrollo, http://localhost)
    sameSite: "strict",            // Previene CSRF (requiere front y api en el mismo sitio, ver nota)
    path: REFRESH_COOKIE_PATH,     // Solo se envía al endpoint de refresh
    expires: getTokenExpiration(refreshToken),
  });
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password } = req.body;
    const tokens = await AuthService.login(email, password);

    // Refresh token en cookie httpOnly — inaccesible para JS
    setRefreshTokenCookie(res, tokens.refreshToken);

    // Solo el access token va en el body
    sendResponse(req, res, { accessToken: tokens.accessToken }, 200);
  } catch (err) {
    next(err);
  }
}

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // El refresh token viene de la cookie httpOnly, no del body
    const refreshToken = req.cookies?.refreshToken as string;

    if (!refreshToken) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Refresh token no proporcionado",
      });
      return;
    }

    const tokens = await AuthService.refresh(refreshToken);

    setRefreshTokenCookie(res, tokens.refreshToken);
    sendResponse(req, res, { accessToken: tokens.accessToken }, 200);
  } catch (err) {
    next(err);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // 1 y 2. Blacklistear el access token actual y revocar todos los refresh tokens
    // (el controller delega en el service: nunca llama a un model directamente)
    await AuthService.logout(req.user!);

    // 3. Limpiar la cookie del refresh token
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: !config.isDev,
      sameSite: "strict",
      path: REFRESH_COOKIE_PATH,
    });

    sendResponse(req, res, { message: "Sesión cerrada correctamente" }, 200);
  } catch (err) {
    next(err);
  }
}

export async function me(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await AuthService.me(req.user!.sub);
    sendResponse(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}
```

> **Front y API deben estar en el mismo *sitio*.** Con `sameSite: "strict"` el navegador solo envía la cookie si el front y la API comparten dominio registrable: `app.empresa.cl` + `api.empresa.cl` ✅, o la API detrás de un proxy en `app.empresa.cl/api` ✅; en desarrollo `localhost:3000` + `localhost:3001` ✅ (el puerto no cuenta). Con dominios distintos (`empresa-app.com` + `empresa-api.com`) la cookie **no se envía** y el refresh nunca funciona; esa topología exige `sameSite: "none"` + protección CSRF explícita y no está cubierta por esta guía.
>
> **`secure: !config.isDev`:** en producción la cookie solo viaja por HTTPS. En desarrollo se permite HTTP porque algunos navegadores (Safari) no aceptan cookies `Secure` en `http://localhost`.

> **Nota sobre el schema de auth:** El endpoint `/api/v1/auth/refresh` lee el token de la cookie httpOnly, no del body. El schema `refreshSchema` en `schemas/auth.ts` ya no es necesario para este endpoint. El router de auth no aplica `validateRequest` en `/refresh`.

---

## 14. Middlewares

### Error Handler Centralizado

```typescript
// src/utils/errors.ts
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

// Recibe el mensaje completo (no solo el nombre del recurso): el mensaje puede venir
// directamente de un RAISE EXCEPTION de PostgreSQL ("Área no encontrada").
export class NotFoundError extends AppError {
  constructor(message: string = "Recurso no encontrado") {
    super(message, 404);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "Datos de entrada inválidos") {
    super(message, 400);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "No autorizado") {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Acceso denegado") {
    super(message, 403);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "El recurso ya existe") {
    super(message, 409);
  }
}
```

```typescript
// src/middlewares/errorHandler.ts
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";
import logger from "../utils/logger";
import config from "../utils/config";

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    // Errores no operacionales (bugs, estados inconsistentes) → fatal
    if (!err.isOperational) {
      logger.fatal(
        {
          err,
          stack: err.stack,   // stack trace siempre en fatal
          url: req.originalUrl,
          method: req.method,
        },
        "Error no operacional — requiere atención inmediata",
      );
    } else {
      // Errores operacionales (NotFound, Unauthorized, etc.) → error sin stack en prod
      logger.error({
        err: err.message,
        statusCode: err.statusCode,
        url: req.originalUrl,
        method: req.method,
        // Stack trace solo en desarrollo: en producción infla los logs innecesariamente
        ...(config.isDev && { stack: err.stack }),
      });
    }

    res.status(err.statusCode).json({
      success: false,
      data: null,
      error: err.message,
    });
    return;
  }

  // Error inesperado (bug, error de programación, librería externa, etc.)
  logger.fatal(
    {
      err,
      stack: err.stack,   // stack trace siempre en errores inesperados
      url: req.originalUrl,
      method: req.method,
    },
    "Error inesperado no controlado",
  );

  res.status(500).json({
    success: false,
    data: null,
    // NUNCA exponer stack trace, mensaje interno ni detalles al cliente
    error: "Error interno del servidor",
  });
}
```

**Mapeo de clases de error → códigos HTTP:**

| Clase | Código | Cuándo usarla | SQLSTATE que la produce (vía `mapDbError`) |
|---|---|---|---|
| `ValidationError` | 400 | Input inválido que Zod no atrapó, regla de negocio violada | `AP422`, `23502`, `23514`, `22P02`, `22001` |
| `UnauthorizedError` | 401 | Token ausente, expirado o inválido; credenciales incorrectas | — (en auth, el service convierte `AP404`/`AP409` en 401) |
| `ForbiddenError` | 403 | Token válido pero rol insuficiente para la operación | — |
| `NotFoundError` | 404 | Recurso no existe o fue eliminado (soft delete) | `AP404` |
| `ConflictError` | 409 | Violación de unicidad (email duplicado, nombre ya existe) | `AP409`, `23505`, `23503` |
| `AppError` (genérico) | cualquiera | Base para crear errores con código HTTP personalizado | — |
| *(error no traducido)* | 500 | Bug o falla de infraestructura | cualquier otro SQLSTATE |

> **Los errores de BD ya llegan como `AppError`:** `dbQuery` (sección 9) traduce el SQLSTATE con `mapDbError` (sección 21) antes de que el error salga del model. Por eso los services no necesitan verificar `null` ni capturar errores de BD: si el registro no existe, el model ya lanzó `NotFoundError`.

> **Regla:** El stack trace **nunca** debe llegar al cliente ni a logs de producción en errores operacionales. En desarrollo (`config.isDev = true`) sí aparece en logs para facilitar el debugging. Los errores inesperados (500) siempre loguean el stack, independiente del entorno, porque indican un bug que debe investigarse.

### Not Found Handler

```typescript
// src/middlewares/notFoundHandler.ts
import { Request, Response } from "express";
import logger from "../utils/logger";

export function notFoundHandler(req: Request, res: Response): void {
  logger.warn(
    { url: req.originalUrl, method: req.method },
    "Ruta no encontrada",
  );

  res.status(404).json({
    success: false,
    data: null,
    error: `Ruta ${req.method} ${req.originalUrl} no encontrada`,
  });
}
```

### Request Logger con Request ID

```typescript
// src/middlewares/requestLogger.ts
import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import logger from "../utils/logger";

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // Generar o reutilizar un Request ID para trazabilidad entre servicios
  const requestId =
    (req.headers["x-request-id"] as string) || crypto.randomUUID();
  req.headers["x-request-id"] = requestId;
  res.setHeader("X-Request-ID", requestId);

  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    const logData = {
      requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    };

    if (res.statusCode >= 400) {
      logger.warn(logData, "Request completado con error");
    } else {
      logger.info(logData, "Request completado");
    }
  });

  next();
}
```

> **Request ID:** Permite rastrear una petición a través de múltiples servicios y logs. El cliente puede enviar un `X-Request-ID` propio (útil para debugging desde el frontend) o el servidor genera uno automáticamente.

---

## 15. Routes (Rutas)

### Convención de Rutas — Verbos Explícitos

Las rutas usan verbos explícitos en lugar de REST puro. Esta decisión evita ambigüedad en el endpoint `upsert` (que combina create y update) y hace las intenciones más legibles.

| Endpoint | Método | Auth requerida | Descripción |
| ------------------ | ------ | ---- | ----------------------------------------- |
| `/getAll` | GET | `authenticate` | Lista completa del recurso |
| `/getById/:id` | GET | `authenticate` | Un recurso por UUID |
| `/upsert` | POST | `authenticate` | Crear (sin `id`) o actualizar (con `id`) |
| `/remove/:id` | DELETE | `authenticate` + `authorize("admin")` | Eliminar por UUID |

### Router Index (registro central de rutas)

```typescript
// src/routers/index.ts
// Este archivo registra TODAS las rutas de la API bajo el prefijo /api/v1
// Para agregar una nueva entidad: importar su router y registrarlo aquí.
import { Router } from "express";
import authRouter from "./auth";
import areaRouter from "./area";
import userRouter from "./user";
// import productRouter from "./product"; // ← así se agrega una nueva entidad

const router = Router();

router.use("/auth", authRouter);    // /api/v1/auth/login, /refresh, /logout, /me
router.use("/areas", areaRouter);
router.use("/users", userRouter);
// router.use("/products", productRouter);

export default router;
```

### Router de Recurso

```typescript
// src/routers/{entity}.ts — Ejemplo con area
import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validateRequest";
import { upsertAreaSchema } from "../schemas/area";
import * as AreaController from "../controllers/area";

const router = Router();

router.get("/getAll", authenticate, AreaController.getAll);
router.get("/getById/:id", authenticate, AreaController.getById);
router.post(
  "/upsert",
  authenticate,
  authorize("admin", "editor"),  // Solo admin y editor pueden crear/editar
  validateRequest(upsertAreaSchema, "body"),
  AreaController.upsert,
);
router.delete(
  "/remove/:id",
  authenticate,
  authorize("admin"),            // Solo admin puede eliminar
  AreaController.remove,
);

export default router;
```

### Router de Auth

```typescript
// src/routers/auth.ts
// No tiene /register. Los usuarios se crean vía /users/upsert (protegido por admin).
import { Router } from "express";
import { authenticate } from "../middlewares/auth";
import { authLimiter } from "../middlewares/rateLimiter";  // authLimiter vive en rateLimiter, no en auth
import { validateRequest } from "../middlewares/validateRequest";
import { loginSchema } from "../schemas/auth";
import * as AuthController from "../controllers/auth";

const router = Router();

// authLimiter solo en login: protección contra brute force
router.post("/login", authLimiter, validateRequest(loginSchema, "body"), AuthController.login);

// /refresh lee el token de la cookie httpOnly, no del body
router.post("/refresh", AuthController.refresh);

// logout requiere estar autenticado
router.post("/logout", authenticate, AuthController.logout);

// me retorna el perfil del usuario autenticado
router.get("/me", authenticate, AuthController.me);

export default router;
```

> **¿Por qué no hay `/register` público?** Los usuarios se crean a través del endpoint `/users/upsert` protegido por autenticación (solo un admin puede crear usuarios). Esto elimina el vector de registro masivo/spam y centraliza el control de acceso.

---

## 16. Controllers (Controladores)

Los controllers son adaptadores HTTP puros: extraen datos del request, delegan al service, retornan la respuesta estándar. **No contienen lógica de negocio ni condicionales de dominio.** Si el controller necesita más de una línea de lógica, esa lógica pertenece al service.

```typescript
// src/controllers/{entity}.ts — Ejemplo con area
import { Request, Response, NextFunction } from "express";
import * as AreaService from "../services/area";
import { sendResponse } from "../utils/sendResponse";

export async function getAll(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await AreaService.getAll();
    sendResponse(req, res, result);
  } catch (err) {
    next(err);
  }
}

export async function getById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const item = await AreaService.getById(id);
    sendResponse(req, res, item);
  } catch (err) {
    next(err);
  }
}

export async function upsert(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const item = await AreaService.upsert(req.body);
    sendResponse(req, res, item, req.body.id ? 200 : 201);   // 201 = creado, 200 = actualizado
  } catch (err) {
    next(err);
  }
}

export async function remove(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const result = await AreaService.remove(id);
    sendResponse(req, res, result);
  } catch (err) {
    next(err);
  }
}
```

---

## 17. Services (Capa de Servicio)

Los services contienen **toda la lógica de negocio**: validaciones de dominio, cálculos, orquestación de múltiples models, y lanzamiento de errores de negocio.

**Reglas:**
- El service nunca importa nada de `express` (ni Request, ni Response).
- El service solo lanza errores de `utils/errors.ts`.
- El service puede llamar a múltiples models si la lógica lo requiere.
- El service **no** verifica `null` ni "pre-consulta" la existencia de un registro: la stored function lanza `AP404` y el model ya lo convierte en `NotFoundError`. Solo captura un error de BD cuando necesita **cambiar su significado** (ej. auth convierte `NotFoundError` en `UnauthorizedError`, sección 12.4).

```typescript
// src/services/{entity}.ts — Ejemplo con area
import * as AreaModel from "../models/area";
import { Area } from "../interfaces/models/area";
import { UpsertAreaInput } from "../schemas/area";

export async function getAll(): Promise<Area[]> {
  return AreaModel.getAll();
}

export async function getById(id: string): Promise<Area> {
  return AreaModel.getById(id);            // AP404 → NotFoundError("Área no encontrada")
}

export async function upsert(data: UpsertAreaInput): Promise<Area> {
  // Si viene id → UPDATE, si no → INSERT (la stored function maneja la lógica).
  // AP404 (id inexistente) → 404 · AP409 / 23505 (nombre duplicado) → 409
  return AreaModel.upsert(data.id ?? null, data.name);
}

export async function remove(id: string): Promise<Area[]> {
  return AreaModel.remove(id);             // AP404 → 404; éxito → lista actualizada
}
```

> Antes, `remove` hacía un `getById` previo para verificar existencia: eran dos consultas y una condición de carrera (el registro podía eliminarse entre ambas). Ahora la verificación ocurre de forma atómica dentro de `area_delete_by_id`.

---

## 18. Models (Modelos)

Los models son la **única capa que habla con PostgreSQL**. Llaman stored functions del esquema `app` **siempre a través de `dbQuery`** (sección 9), nunca con `pool.query` directo.

**Contrato:** cada stored function retorna un único `jsonb` en la columna `data` (la entidad o un array) o lanza una excepción con SQLSTATE. `dbQuery` devuelve `rows[0].data` en el primer caso y lanza el `AppError` correspondiente en el segundo. Por eso los models no tienen `?? null`, `?? []` ni `try/catch`: si la promesa se resuelve, el dato es válido.

```typescript
// src/models/{entity}.ts — Ejemplo con area
import { dbQuery } from "../utils/database";
import * as queries from "../queries/area";
import { Area } from "../interfaces/models/area";

export function getAll(): Promise<Area[]> {
  return dbQuery<Area[]>(queries.getAll);                 // [] si no hay datos (no es error)
}

export function getById(id: string): Promise<Area> {
  return dbQuery<Area>(queries.getById, [id]);            // AP404 → NotFoundError
}

export function upsert(id: string | null, name: string): Promise<Area> {
  return dbQuery<Area>(queries.upsert, [id, name]);       // AP404 / AP409 / 23505
}

export function remove(id: string): Promise<Area[]> {
  return dbQuery<Area[]>(queries.remove, [id]);           // lista actualizada; AP404 si no existe
}
```

---

## 19. Queries

Las queries son strings que llaman **stored procedures de PostgreSQL** del esquema `app`. No contienen SQL inline — ninguna lógica SQL vive en la API.

```typescript
// src/queries/{entity}.ts — Ejemplo con area
export const getAll = `SELECT app.area_get_all() AS data`;
export const getById = `SELECT app.area_get_by_id($1) AS data`;
export const upsert = `SELECT app.area_upsert($1, $2) AS data`; // $1=id (nullable), $2=name
export const remove = `SELECT app.area_delete_by_id($1) AS data`;
```

**Convención de nombres de stored functions** (idéntica a `db-guide.md`):

| Acción | Nombre de la stored function | Retorna | Errores propios |
|---|---|---|---|
| Listar todos | `app.{entity}_get_all()` | array (`[]` si vacío) | — |
| Buscar por ID | `app.{entity}_get_by_id($1)` | objeto | `AP404` |
| Crear/Actualizar | `app.{entity}_upsert($1, $2, ...)` con `$1` = id (nullable) | objeto | `AP404`, `AP409` |
| Eliminar | `app.{entity}_delete_by_id($1)` | array (lista actualizada) | `AP404` |

> **Por qué stored procedures:** La lógica SQL compleja (JOINs, validaciones de integridad, upsert condicional) vive en la BD. La API solo orquesta llamadas. Esto reduce el acoplamiento entre la capa de aplicación y el esquema de tablas, y centraliza los permisos de BD (la app solo puede ejecutar funciones, no acceder a tablas directamente).

---

## 20. Schemas (Validación)

Cada recurso tiene un único `upsertXxxSchema` con el campo `id` opcional. La presencia de `id` determina si el stored procedure crea o actualiza el registro.

```typescript
// src/schemas/{entity}.ts — Ejemplo con area
import { z } from "zod";

export const upsertAreaSchema = z.object({
  id: z.string().uuid().optional(),   // ausente → INSERT, presente → UPDATE
  name: z.string().trim().min(1, "El nombre es requerido").max(255),   // trim antes de min: "   " no pasa
});

export type UpsertAreaInput = z.infer<typeof upsertAreaSchema>;
```

**Schema de auth:**

```typescript
// src/schemas/auth.ts
import { z } from "zod";

export const loginSchema = z.object({
  // trim() y toLowerCase() ANTES de email(): Zod aplica las validaciones en orden, y con
  // " Ana@X.cl " el email() fallaría por los espacios antes de llegar a limpiarlos.
  email: z.string().trim().toLowerCase().email("El email no es válido").max(255),
  password: z.string().min(1, "La contraseña es requerida"),
});

export type LoginInput = z.infer<typeof loginSchema>;
```

> **¿Por qué un solo schema upsert?** Elimina duplicación y divergencia entre schemas de create y update. El stored procedure en PostgreSQL maneja la lógica `INSERT ... ON CONFLICT DO UPDATE` (o `IF id IS NULL THEN INSERT ELSE UPDATE`) internamente.

---

## 21. Utilidades

### sendResponse

Helper que garantiza un formato de respuesta consistente en toda la API:

```typescript
// src/utils/sendResponse.ts
import { Request, Response } from "express";

export function sendResponse<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode: number = 200,
): void {
  res.status(statusCode).json({
    success: true,
    data,
    error: null,
    requestId: req.headers["x-request-id"],
  });
}
```

**Formato de respuesta estándar:**

```json
// Respuesta exitosa
{
  "success": true,
  "data": { "id": "...", "name": "..." },
  "error": null,
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}

// Respuesta de error (generada por errorHandler)
{
  "success": false,
  "data": null,
  "error": "Área no encontrada"
}
```

### mapDbError

Traduce las excepciones de PostgreSQL a las clases de error de la API (sección 14). Es el **espejo exacto del catálogo de códigos** de `db-guide.md` (sección 6.3): un código nuevo se agrega en ambos lados al mismo tiempo.

```typescript
// src/utils/dbError.ts
import { AppError, NotFoundError, ConflictError, ValidationError } from "./errors";
import logger from "./logger";

// Forma del error que entrega node-pg (subset de DatabaseError)
interface PgError {
  code?: string;        // SQLSTATE: "AP404", "23505", ...
  message: string;      // mensaje principal
  detail?: string;      // información adicional (solo para logs)
  constraint?: string;  // constraint violado (errores de integridad)
  table?: string;
  schema?: string;
}

function isPgError(err: unknown): err is PgError {
  return typeof err === "object" && err !== null && typeof (err as PgError).code === "string";
}

/**
 * Convierte un error de PostgreSQL en un AppError.
 *
 * - Códigos propios (clase AP): el mensaje fue escrito para el usuario en la stored function → se usa tal cual.
 * - Códigos nativos (23xxx, 22xxx): el mensaje contiene nombres de tablas/constraints → se reemplaza
 *   por uno genérico; el detalle original queda en el log.
 * - Cualquier otro error se retorna sin cambios → errorHandler responde 500.
 */
export function mapDbError(err: unknown): unknown {
  if (err instanceof AppError || !isPgError(err)) return err;

  const { code, message, detail, constraint, table } = err;

  switch (code) {
    // ─── Códigos propios (RAISE EXCEPTION ... USING ERRCODE) ───
    case "AP404": return new NotFoundError(message);
    case "AP409": return new ConflictError(message);
    case "AP422": return new ValidationError(message);
  }

  // ─── Códigos nativos: log con el detalle técnico, mensaje genérico al cliente ───
  const nativeLog = { code, detail, constraint, table };

  switch (code) {
    case "23505": // unique_violation
      logger.warn(nativeLog, "Violación de unicidad en BD");
      return new ConflictError("El registro ya existe");
    case "23503": // foreign_key_violation
      logger.warn(nativeLog, "Violación de FK en BD");
      return new ConflictError("Referencia a un registro inexistente o en uso");
    case "23502": // not_null_violation
    case "23514": // check_violation
    case "22P02": // invalid_text_representation (uuid, número, booleano mal formado)
    case "22001": // string_data_right_truncation
      logger.warn(nativeLog, "Dato inválido rechazado por la BD");
      return new ValidationError("Datos inválidos");
    default:
      return err; // bug o infraestructura → 500 (errorHandler loguea el stack completo)
  }
}
```

**Ejemplos de ejecución** (con `app.area_upsert`, ver `db-guide.md` sección 6.5):

| Caso | PostgreSQL | `err.code` | `dbQuery` lanza / retorna | Respuesta HTTP |
|---|---|---|---|---|
| Crear "Tecnología" | retorna jsonb | — | retorna `{ id, name, ... }` | `201` `{ success: true, data: {...} }` |
| Actualizar id inexistente | `RAISE ... 'AP404'` | `AP404` | `NotFoundError("Área no encontrada")` | `404` `{ success: false, error: "Área no encontrada" }` |
| Crear nombre ya activo | `RAISE ... 'AP409'` | `AP409` | `ConflictError("Ya existe un área con ese nombre")` | `409` `{ success: false, error: "Ya existe un área con ese nombre" }` |
| Renombrar a nombre usado | unique violation nativo | `23505` | `ConflictError("El registro ya existe")` | `409` `{ success: false, error: "El registro ya existe" }` |
| Columna inexistente (bug) | error nativo | `42703` | error original sin traducir | `500` `{ success: false, error: "Error interno del servidor" }` |

**Qué ve el backend en cada caso:**

```typescript
// Éxito: la promesa se resuelve
const area = await dbQuery<Area>(queries.upsert, [null, "Tecnología"]);
// area → { id: "550e8400-...", name: "TECNOLOGÍA", createdAt: "2026-11-09T10:15:00.604069-03:00", updatedAt: null }

// Error: la promesa se rechaza. Error original de node-pg (antes de mapDbError):
// {
//   code:     "AP404",
//   message:  "Área no encontrada",
//   detail:   "id=00000000-0000-0000-0000-000000000000",
//   severity: "ERROR",
//   where:    "PL/pgSQL function area_upsert(uuid,character varying) line 26 at RAISE"
// }
// Después de mapDbError → NotFoundError { statusCode: 404, message: "Área no encontrada" }
```

> **Regla:** ningún service, controller ni model compara `err.code` con SQLSTATEs. Esa lógica vive **solo** en `mapDbError`. Si un service necesita reinterpretar un error (como auth), lo hace sobre las clases (`instanceof NotFoundError`), no sobre códigos de PostgreSQL.

---

## 22. Archivos Principales (app.ts y server.ts)

### app.ts

```typescript
// src/app.ts
import express from "express";
import cookieParser from "cookie-parser";
import hpp from "hpp";
import config from "./utils/config";
import { securityHeaders } from "./middlewares/securityHeaders";
import { corsMiddleware } from "./middlewares/cors";
import { generalLimiter } from "./middlewares/rateLimiter";
import { requestLogger } from "./middlewares/requestLogger";
import { errorHandler } from "./middlewares/errorHandler";
import { notFoundHandler } from "./middlewares/notFoundHandler";
import pool from "./utils/database";
import router from "./routers";

const app = express();

// ─── Confianza en Proxy/LB (obligatorio si está detrás de nginx, AWS ALB, etc.) ───
app.set("trust proxy", 1);

// ─── Middlewares de Seguridad (el orden importa) ───
app.use(securityHeaders);   // Headers de seguridad (Helmet) — primero siempre
app.use(corsMiddleware);    // CORS — antes de parsear el body
app.use(generalLimiter);   // Rate limiting global
app.use(hpp());            // HTTP Parameter Pollution

// ─── Parseo de Body y Cookies ───
app.use(express.json({ limit: "10kb" }));                       // Limitar tamaño del body (protección DoS)
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(cookieParser());                                         // Para leer refresh tokens en cookies

// ─── Logging de Requests ───
app.use(requestLogger);

// ─── Health Check (sin autenticación, para load balancers y orquestadores) ───
app.get("/health", async (_req, res) => {
  // Health check enriquecido: verifica conectividad a la BD
  try {
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();

    res.status(200).json({
      status: "ok",
      service: config.apiName,
      version: config.apiVersion,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      db: "connected",
    });
  } catch {
    res.status(503).json({
      status: "error",
      service: config.apiName,
      timestamp: new Date().toISOString(),
      db: "disconnected",
    });
  }
});

// ─── Rutas de la API (con prefijo de versión), incluida la autenticación: /api/v1/auth/* ───
app.use(`/api/${config.apiVersion}`, router);

// ─── Manejo de errores (SIEMPRE al final, después de todas las rutas) ───
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
```

### server.ts

```typescript
// src/server.ts
import config from "./utils/config";
import logger from "./utils/logger";
import pool, { testConnection } from "./utils/database";
import app from "./app";

async function startServer(): Promise<void> {
  // Verificar conexión a BD antes de aceptar requests
  // Si falla, el proceso termina con exit(1)
  await testConnection();

  const server = app.listen(config.apiPort, () => {
    logger.info(
      {
        port: config.apiPort,
        env: config.nodeEnv,
        version: config.apiVersion,
      },
      `${config.apiName} iniciado correctamente`,
    );
  });

  // ─── Graceful Shutdown ───
  const shutdown = async (signal: string) => {
    logger.info(`Señal ${signal} recibida. Cerrando servidor...`);

    server.close(async () => {
      logger.info("Servidor HTTP cerrado. Cerrando pool de BD...");

      try {
        await pool.end();
        logger.info("Pool de base de datos cerrado. Saliendo.");
      } catch (err) {
        logger.error({ err }, "Error al cerrar pool de base de datos");
      }

      process.exit(0);
    });

    // Forzar cierre si las conexiones activas tardan más de 30 segundos
    setTimeout(() => {
      logger.error("Cierre forzado después de 30 segundos");
      process.exit(1);
    }, 30000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM")); // Kubernetes, Docker stop
  process.on("SIGINT", () => shutdown("SIGINT"));   // Ctrl+C local

  // Capturar errores no manejados a nivel de proceso
  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "Unhandled Rejection — cerrando proceso");
    process.exit(1);
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ error }, "Uncaught Exception — cerrando proceso");
    process.exit(1);
  });
}

startServer();
```

> **Graceful shutdown:** Crítico en Kubernetes y Docker. Al recibir `SIGTERM`, el servidor deja de aceptar conexiones nuevas, espera que las activas terminen, cierra el pool de BD, y sale limpiamente. Sin esto, las conexiones en vuelo se cortan abruptamente.

---

## 23. Docker

### .dockerignore

```dockerignore
node_modules
dist
.env
.env.*
.git
.gitignore
coverage
tests
migrations
*.md
.vscode
.idea
```

### Dockerfile (Multi-stage Build)

```dockerfile
# ─── Etapa 1: Build ───
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY tsconfig.json ./
COPY src ./src
RUN yarn build

# ─── Etapa 2: Producción ───
FROM node:22-alpine AS production

RUN apk add --no-cache tzdata dumb-init
ENV TZ=America/Santiago

# Ejecutar como usuario no-root (principio de menor privilegio)
RUN addgroup -g 1001 appgroup && \
    adduser -u 1001 -G appgroup -s /bin/sh -D appuser

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production && yarn cache clean

COPY --from=builder /app/dist ./dist

# NUNCA copiar .env dentro de la imagen Docker
# Las variables de entorno se inyectan en runtime via orquestador o env_file

USER appuser

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/health || exit 1

# dumb-init maneja señales correctamente (graceful shutdown desde PID 1)
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
```

### docker-compose.yml (Solo para desarrollo local)

```yaml
# ATENCIÓN: Este archivo es SOLO para desarrollo local.
# En producción, las variables se inyectan via orquestador (K8s secrets, ECS task definition, etc.)
# y NUNCA se usa env_file con el .env real.

services:
  api:
    build:
      context: .
      target: production
    ports:
      - "3001:3001"
    env_file: .env         # Solo en desarrollo — en prod las variables se inyectan externamente
    environment:
      DB_HOST: db          # Dentro de la red de compose la BD es "db", no "localhost" del .env
    depends_on:
      migrate:
        condition: service_completed_successfully   # La API arranca solo con el schema al día
    restart: unless-stopped

  # Aplica las migraciones pendientes y termina (sección 24)
  migrate:
    image: ghcr.io/amacneil/dbmate:2.37.0
    command: ["--migrations-dir", "/migrations", "--no-dump-schema", "--wait", "up"]
    environment:
      DATABASE_URL: postgres://postgres:password@db:5432/mydb?sslmode=disable
    volumes:
      - ./migrations:/migrations:ro
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: mydb
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      # Sin docker-entrypoint-initdb.d: las migraciones las aplica el servicio "migrate"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  pgdata:
```

**Mejoras del Dockerfile:**
- **Multi-stage build:** Reduce tamaño de imagen ~60% al no incluir dependencias de build ni código TypeScript.
- **Usuario no-root:** El proceso corre como `appuser` (UID 1001), no como root.
- **NO se copia `.env`:** Las variables se inyectan en runtime.
- **HEALTHCHECK:** Permite a Docker/Kubernetes saber si el servicio está listo para recibir tráfico.
- **dumb-init:** Manejo correcto de señales en PID 1 para graceful shutdown.

---

## 24. Gestión del Schema de Base de Datos

El proyecto usa **migraciones SQL versionadas** en la carpeta `migrations/`, aplicadas con **dbmate**. Cada archivo es incremental, se nombra con un número secuencial y se ejecuta una sola vez por base de datos.

### Herramienta de Migraciones (dbmate)

[dbmate](https://github.com/amacneil/dbmate) ejecuta archivos `.sql` planos en orden y registra cuáles ya se aplicaron en la tabla `public.schema_migrations` (una fila por archivo, con su número como `version`). Así cada migración corre **exactamente una vez** en cada ambiente, y `yarn db:migrate` solo aplica las pendientes.

| Característica | Detalle |
|---|---|
| Formato | SQL puro: las stored functions se escriben tal cual (sin DSL ni JavaScript) |
| Transacción | Cada archivo se aplica en una transacción: si un paso falla, no queda nada a medias |
| Control | `public.schema_migrations` — versión = prefijo numérico del archivo (`001`, `002`, ...) |
| Conexión | Variable `DATABASE_URL` (sección 5); dbmate lee `.env` automáticamente |
| Instalación | `yarn add -D dbmate@2.37.0` (sección 4) o la imagen Docker `ghcr.io/amacneil/dbmate:2.37.0` (sección 23) |

**Formato obligatorio de cada archivo:** dbmate exige un bloque `-- migrate:up` y un bloque `-- migrate:down` (el reverso, usado por `yarn db:rollback`):

```sql
-- migrate:up
CREATE TABLE app.ejemplo (...);
CREATE OR REPLACE FUNCTION app.ejemplo_get_all() ...;

-- migrate:down
DROP FUNCTION IF EXISTS app.ejemplo_get_all;
DROP TABLE IF EXISTS app.ejemplo;
```

**Comandos** (scripts en la sección 26):

| Comando | Qué hace |
|---|---|
| `yarn db:migrate` | Aplica todas las migraciones pendientes, en orden |
| `yarn db:status` | Lista cada migración como aplicada `[X]` o pendiente `[ ]` |
| `yarn db:rollback` | Revierte **la última** migración aplicada (ejecuta su bloque `down`) |
| `yarn db:new <nombre>` | Crea un archivo nuevo con los bloques `up`/`down` vacíos |

> `yarn db:new` nombra los archivos con un timestamp (`20261109153000_nombre.sql`). Esta guía usa números cortos (`004_nombre.sql`); ambos formatos funcionan porque dbmate solo compara el prefijo numérico, pero **no mezclarlos** en un mismo proyecto: renombrar el archivo generado al siguiente número libre.

### Estructura de Migraciones

```
migrations/
├── 001_initial_schema.sql   # Schema app + tabla users
├── 002_auth_tokens.sql      # Tokens + funciones de auth, usuarios y limpieza
└── 003_area.sql             # Ejemplo: entidad area
```

> **Convención:** Los números son secuenciales y nunca se reeditan. Si hay un error en una migración ya desplegada, se crea una nueva migración que lo corrige. Nunca modificar un archivo de migración existente: dbmate no vuelve a ejecutar un archivo ya registrado en `schema_migrations`, así que el cambio nunca llegaría a los ambientes donde ya se aplicó.

### Migración Base: Schema de Auth

Las tablas y funciones de autenticación y de gestión de usuarios son **idénticas** a las de `db-guide.md` (sección 13), que es la referencia con la explicación de cada una. Todas siguen el contrato de errores con SQLSTATE (`db-guide.md`, sección 6).

```sql
-- migrate:up

-- migrations/001_initial_schema.sql

-- Crear schema de la aplicación
CREATE SCHEMA IF NOT EXISTS app;

-- Tabla de usuarios
-- Nombre en plural por excepción documentada: "user" es palabra reservada en PostgreSQL (db-guide.md, sección 2)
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

-- migrate:down

DROP TABLE IF EXISTS app.users;
DROP SCHEMA IF EXISTS app;
```

```sql
-- migrate:up

-- migrations/002_auth_tokens.sql — Tablas de tokens + funciones de auth y de gestión de usuarios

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

-- Access tokens revocados antes de expirar (logout)
CREATE TABLE app.token_blacklist (
  jti         VARCHAR(36) PRIMARY KEY,
  user_id     UUID NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_token_blacklist_expires ON app.token_blacklist (expires_at);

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

-- migrate:down

DROP FUNCTION IF EXISTS
  app.user_delete_by_id, app.user_upsert, app.user_ensure_admin_remains,
  app.user_get_by_id, app.user_get_all,
  app.auth_tokens_cleanup, app.token_blacklist_exists, app.token_blacklist_insert,
  app.user_refresh_tokens_revoke_all, app.user_refresh_token_revoke,
  app.user_refresh_token_get_by_hash, app.user_refresh_token_insert,
  app.user_get_active_by_id, app.user_get_by_email;
DROP TABLE IF EXISTS app.token_blacklist, app.refresh_tokens;
```

### Migración de Ejemplo: Entidad `area`

```sql
-- migrate:up

-- migrations/003_area.sql — Ejemplo de entidad de dominio
-- Sigue las convenciones de db-guide.md (secciones 2, 5, 6 y 7)

CREATE TABLE app.area (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NULL,              -- NULL = nunca modificado
  deleted_at TIMESTAMPTZ NULL               -- NULL = activo (soft delete)
);

CREATE UNIQUE INDEX area_name_idx ON app.area (name);

-- Lista de áreas activas. Retorna [] si no hay.
CREATE OR REPLACE FUNCTION app.area_get_all()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id, 'name', a.name,
        'createdAt', a.created_at, 'updatedAt', a.updated_at
      )
      ORDER BY a.name
    ),
    '[]'::jsonb
  )
  FROM app.area a
  WHERE a.deleted_at IS NULL;
$function$;

-- Un área por id. No existe / eliminada → AP404.
CREATE OR REPLACE FUNCTION app.area_get_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', a.id, 'name', a.name,
    'createdAt', a.created_at, 'updatedAt', a.updated_at
  )
  INTO v_result
  FROM app.area a
  WHERE a.id = p_id AND a.deleted_at IS NULL;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Área no encontrada'
      USING ERRCODE = 'AP404',
            DETAIL  = format('id=%s', p_id);
  END IF;

  RETURN v_result;
END;
$function$;

-- $1 = id (NULL para INSERT, UUID para UPDATE), $2 = name
-- Crear con nombre de un área eliminada → la reactiva. Nombre de un área activa → AP409.
-- Actualizar id inexistente → AP404. Renombrar a un nombre ya usado → 23505 nativo.
CREATE OR REPLACE FUNCTION app.area_upsert(p_id uuid, p_name varchar)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE
  v_id   uuid;
  v_name varchar := UPPER(TRIM(p_name));
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO app.area AS a (id, name, created_at)
    VALUES (gen_random_uuid(), v_name, now())
    ON CONFLICT (name) DO UPDATE
      SET deleted_at = NULL, updated_at = now()
      WHERE a.deleted_at IS NOT NULL
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Ya existe un área con ese nombre'
        USING ERRCODE = 'AP409',
              DETAIL  = format('name=%s', v_name);
    END IF;
  ELSE
    UPDATE app.area
    SET name = v_name, updated_at = now()
    WHERE id = p_id AND deleted_at IS NULL
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Área no encontrada'
        USING ERRCODE = 'AP404',
              DETAIL  = format('id=%s', p_id);
    END IF;
  END IF;

  RETURN app.area_get_by_id(v_id);
END;
$function$;

-- Soft delete. Retorna la lista actualizada. No existe / ya eliminada → AP404.
CREATE OR REPLACE FUNCTION app.area_delete_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
  UPDATE app.area
  SET deleted_at = now()
  WHERE id = p_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Área no encontrada'
      USING ERRCODE = 'AP404',
            DETAIL  = format('id=%s', p_id);
  END IF;

  RETURN app.area_get_all();
END;
$function$;

-- migrate:down

DROP FUNCTION IF EXISTS app.area_delete_by_id, app.area_upsert, app.area_get_by_id, app.area_get_all;
DROP TABLE IF EXISTS app.area;
```

### Actualizar un Proyecto Existente (guías anteriores)

Los proyectos creados con las versiones anteriores de las guías (api-guide v3.1) tienen un esquema distinto: funciones que retornan `JSON`/`VOID`, refresh tokens con bcrypt, tabla `areas`, `updated_at NOT NULL`, email `UNIQUE` en toda la tabla. **Un proyecto nuevo no necesita nada de esta sección.**

**Paso 1 — Registrar en dbmate las migraciones ya aplicadas.** Esos proyectos aplicaban las migraciones con el `docker-entrypoint-initdb.d` de PostgreSQL, sin tabla de control. Antes del primer `yarn db:migrate`, marcar como aplicadas las que ya existen en la BD (ajustar la lista a los archivos reales del proyecto):

```sql
CREATE TABLE IF NOT EXISTS public.schema_migrations (version varchar(128) PRIMARY KEY);
INSERT INTO public.schema_migrations (version) VALUES ('001'), ('002'), ('003')
ON CONFLICT DO NOTHING;
```

**Paso 2 — Crear la migración de actualización** con el siguiente número libre del proyecto:

```sql
-- migrate:up

-- migrations/004_upgrade_guides_2026_11.sql
-- SOLO para proyectos creados con las guías anteriores (api-guide v3.1 / db-guide sin versión).
-- Usar el siguiente número libre del proyecto. Un proyecto nuevo NO necesita este archivo.
-- dbmate ejecuta todo en una transacción: si un paso falla, no se aplica nada.

-- ─── 1. users ───
-- updated_at: NULL = nunca modificado (convención db-guide §2)
ALTER TABLE app.users
  ALTER COLUMN updated_at DROP NOT NULL,
  ALTER COLUMN updated_at DROP DEFAULT;
UPDATE app.users SET updated_at = NULL WHERE updated_at = created_at;

-- Emails normalizados. Si dos emails difieren solo en mayúsculas/espacios, este paso
-- falla por unicidad y la migración se revierte: resolver esos duplicados a mano antes.
UPDATE app.users SET email = LOWER(TRIM(email)) WHERE email <> LOWER(TRIM(email));

-- Email único solo entre usuarios no eliminados (permite reutilizar el de un eliminado)
ALTER TABLE app.users DROP CONSTRAINT IF EXISTS users_email_key;
DROP INDEX IF EXISTS app.idx_users_email;
CREATE UNIQUE INDEX users_email_active_idx ON app.users (email) WHERE deleted_at IS NULL;

-- ─── 2. refresh_tokens: bcrypt → SHA-256 ───
-- Los hashes bcrypt no se pueden convertir: se eliminan todos los refresh tokens.
-- Efecto: todos los usuarios deberán iniciar sesión de nuevo tras el deploy.
DELETE FROM app.refresh_tokens;
ALTER TABLE app.refresh_tokens
  ALTER COLUMN token_hash TYPE CHAR(64),
  ALTER COLUMN created_at SET NOT NULL,
  DROP CONSTRAINT IF EXISTS refresh_tokens_user_id_fkey,
  ADD CONSTRAINT refresh_tokens_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES app.users (id) ON DELETE CASCADE;

DROP INDEX IF EXISTS app.idx_refresh_tokens_user_active;  -- versión antigua usaba NOW() en el predicado
CREATE UNIQUE INDEX refresh_tokens_hash_idx ON app.refresh_tokens (token_hash);
CREATE INDEX idx_refresh_tokens_user_active ON app.refresh_tokens (user_id) WHERE revoked_at IS NULL;
CREATE INDEX idx_refresh_tokens_expires ON app.refresh_tokens (expires_at);

-- ─── 3. token_blacklist ───
UPDATE app.token_blacklist SET revoked_at = NOW() WHERE revoked_at IS NULL;
ALTER TABLE app.token_blacklist ALTER COLUMN revoked_at SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_token_blacklist_expires ON app.token_blacklist (expires_at);

-- ─── 4. areas → area (tabla de ejemplo; repetir el patrón en cada entidad de dominio) ───
ALTER TABLE app.areas RENAME TO area;
ALTER INDEX app.areas_pkey RENAME TO area_pkey;
ALTER TABLE app.area
  ALTER COLUMN updated_at DROP NOT NULL,
  ALTER COLUMN updated_at DROP DEFAULT;
UPDATE app.area SET updated_at = NULL WHERE updated_at = created_at;
-- Normalización UPPER(TRIM()). Falla (y revierte) si quedan nombres duplicados: resolverlos antes.
UPDATE app.area SET name = UPPER(TRIM(name)) WHERE name <> UPPER(TRIM(name));
ALTER TABLE app.area DROP CONSTRAINT IF EXISTS areas_name_key;
CREATE UNIQUE INDEX area_name_idx ON app.area (name);

-- Entidades que siguieron la db-guide anterior (columnas `timestamp` sin zona):
-- ALTER TABLE app.<entidad>
--   ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'America/Santiago',
--   ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'America/Santiago',
--   ALTER COLUMN deleted_at TYPE timestamptz USING deleted_at AT TIME ZONE 'America/Santiago';

-- ─── 5. Funciones antiguas ───
-- Cambian su tipo de retorno (JSON / VOID → jsonb) o su nombre, así que CREATE OR REPLACE
-- no basta: se eliminan primero.
DROP FUNCTION IF EXISTS
  app.user_get_by_email(varchar),
  app.user_get_by_id(uuid),
  app.user_refresh_token_insert(uuid, varchar, timestamptz),
  app.user_refresh_tokens_get_active(uuid),
  app.user_refresh_token_revoke(uuid),
  app.user_refresh_tokens_revoke_all(uuid),
  app.token_blacklist_insert(varchar, uuid, timestamptz),
  app.area_get_all(),
  app.area_get_by_id(uuid),
  app.area_upsert(uuid, varchar),
  app.area_delete(uuid);

-- ─── 6. Funciones nuevas ───
-- Copiar aquí, sin cambios, el contenido de funciones de 002_auth_tokens.sql
-- (auth, gestión de usuarios y limpieza) y de 003_area.sql de esta guía.

-- (pegar aquí las funciones de 002_auth_tokens.sql y 003_area.sql)

-- migrate:down

-- Irreversible (los refresh tokens bcrypt se eliminaron): restaurar desde backup.
```

**Paso 3 — Desplegar** el backend nuevo junto con `yarn db:migrate`.

> **Impacto en producción:** todos los usuarios deben iniciar sesión de nuevo (sus refresh tokens se eliminan), y la migración falla — sin aplicar nada — si hay emails o nombres de área que solo difieren en mayúsculas o espacios. Ejecutar antes en staging y hacer backup.

### Limpieza Periódica

Un único job diario elimina los tokens expirados de `token_blacklist` y `refresh_tokens` llamando a `app.auth_tokens_cleanup()` (definida en `002_auth_tokens.sql`; detalle en `db-guide.md`, sección 13.6):

```sql
-- Con pg_cron (diariamente a las 03:00)
SELECT cron.schedule('auth-tokens-cleanup', '0 3 * * *', 'SELECT app.auth_tokens_cleanup()');

-- Sin pg_cron: cron del sistema / CronJob de Kubernetes
-- psql "$DATABASE_URL" -c "SELECT app.auth_tokens_cleanup();"
-- → {"blacklist": 12, "refreshTokens": 87}
```

---

## 25. Testing

### Configuración de Vitest

```typescript
// vitest.config.ts
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      exclude: [
        "node_modules/",
        "dist/",
        "tests/",
        "src/server.ts",           // Punto de entrada, difícil de testear
        "src/utils/config.ts",     // Configuración de entorno
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 70,
      },
    },
    setupFiles: ["./tests/setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

### Setup de Tests

```typescript
// tests/setup.ts
import { vi } from "vitest";

// Mock del módulo de base de datos para tests unitarios
// Los tests unitarios nunca deben conectarse a una BD real
vi.mock("../src/utils/database", () => ({
  dbQuery: vi.fn(),        // usado por todos los models
  testConnection: vi.fn(),
  default: {
    query: vi.fn(),
    connect: vi.fn(),
    end: vi.fn(),
  },
}));
```

### Test Unitario de Service

```typescript
// tests/unit/services/area.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as AreaService from "../../../src/services/area";
import * as AreaModel from "../../../src/models/area";
import { NotFoundError, ConflictError } from "../../../src/utils/errors";

vi.mock("../../../src/models/area");

const mockArea = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "TECNOLOGÍA",
  createdAt: new Date(),
  updatedAt: null,
};

describe("AreaService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getById", () => {
    it("debería retornar el área si existe", async () => {
      vi.mocked(AreaModel.getById).mockResolvedValue(mockArea);

      const result = await AreaService.getById(mockArea.id);

      expect(result).toEqual(mockArea);
      expect(AreaModel.getById).toHaveBeenCalledWith(mockArea.id);
      expect(AreaModel.getById).toHaveBeenCalledTimes(1);
    });

    it("debería propagar NotFoundError si no existe (AP404)", async () => {
      // El model ya traduce AP404 → NotFoundError (vía dbQuery + mapDbError)
      vi.mocked(AreaModel.getById).mockRejectedValue(new NotFoundError("Área no encontrada"));

      await expect(AreaService.getById("id-inexistente")).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe("upsert", () => {
    it("debería crear un área sin id (INSERT)", async () => {
      vi.mocked(AreaModel.upsert).mockResolvedValue(mockArea);

      const result = await AreaService.upsert({ name: "Tecnología" });

      expect(AreaModel.upsert).toHaveBeenCalledWith(null, "Tecnología");
      expect(result).toEqual(mockArea);
    });

    it("debería actualizar un área con id (UPDATE)", async () => {
      vi.mocked(AreaModel.upsert).mockResolvedValue({ ...mockArea, name: "Tech" });

      const result = await AreaService.upsert({ id: mockArea.id, name: "Tech" });

      expect(AreaModel.upsert).toHaveBeenCalledWith(mockArea.id, "Tech");
      expect(result.name).toBe("Tech");
    });

    it("debería propagar ConflictError si el nombre ya existe (AP409)", async () => {
      vi.mocked(AreaModel.upsert).mockRejectedValue(
        new ConflictError("Ya existe un área con ese nombre"),
      );

      await expect(AreaService.upsert({ name: "Tecnología" })).rejects.toThrow(
        "Ya existe un área con ese nombre",
      );
    });
  });

  describe("remove", () => {
    it("debería propagar NotFoundError si el área a eliminar no existe (AP404)", async () => {
      vi.mocked(AreaModel.remove).mockRejectedValue(new NotFoundError("Área no encontrada"));

      await expect(AreaService.remove("id-inexistente")).rejects.toThrow("Área no encontrada");
      expect(AreaModel.remove).toHaveBeenCalledTimes(1);   // una sola consulta, sin getById previo
    });
  });
});
```

### Test Unitario de `mapDbError`

Verifica que el contrato con la BD (catálogo de `db-guide.md`, sección 6.3) se traduzca correctamente. No requiere BD: se simulan los objetos de error que entrega `node-pg`.

```typescript
// tests/unit/utils/dbError.test.ts
import { describe, it, expect } from "vitest";
import { mapDbError } from "../../../src/utils/dbError";
import { NotFoundError, ConflictError, ValidationError } from "../../../src/utils/errors";

const pgError = (code: string, message = "msg", extra: object = {}) =>
  Object.assign(new Error(message), { code, ...extra });

describe("mapDbError", () => {
  it("AP404 → NotFoundError con el mensaje de la stored function", () => {
    const err = mapDbError(pgError("AP404", "Área no encontrada"));
    expect(err).toBeInstanceOf(NotFoundError);
    expect((err as NotFoundError).message).toBe("Área no encontrada");
  });

  it("AP409 → ConflictError, AP422 → ValidationError", () => {
    expect(mapDbError(pgError("AP409"))).toBeInstanceOf(ConflictError);
    expect(mapDbError(pgError("AP422"))).toBeInstanceOf(ValidationError);
  });

  it("23505 → ConflictError con mensaje genérico (no expone el constraint)", () => {
    const err = mapDbError(
      pgError("23505", 'duplicate key value violates unique constraint "area_name_idx"', {
        constraint: "area_name_idx",
      }),
    ) as ConflictError;
    expect(err).toBeInstanceOf(ConflictError);
    expect(err.message).toBe("El registro ya existe");
  });

  it("22P02 → ValidationError", () => {
    expect(mapDbError(pgError("22P02"))).toBeInstanceOf(ValidationError);
  });

  it("código desconocido → retorna el error original (500)", () => {
    const original = pgError("42703", 'column "nme" does not exist');
    expect(mapDbError(original)).toBe(original);
  });

  it("error sin code (ej. timeout de conexión) → retorna el error original", () => {
    const original = new Error("Connection terminated");
    expect(mapDbError(original)).toBe(original);
  });
});
```

### Test de Integración (con supertest)

```typescript
// tests/integration/routes/area.test.ts
import { describe, it, expect, vi, beforeAll } from "vitest";
import request from "supertest";
import app from "../../../src/app";
import * as AreaService from "../../../src/services/area";
import * as AuthService from "../../../src/services/auth";
import * as jwt from "../../../src/utils/jwt";

// Mock de los services para no necesitar BD real
vi.mock("../../../src/services/area");
vi.mock("../../../src/services/auth");

// authenticate consulta la blacklist en cada request: por defecto, token no revocado
vi.mocked(AuthService.isTokenRevoked).mockResolvedValue(false);

// Usuario de prueba para firmar un access token real
const mockUser = {
  sub: "user-123",
  email: "test@example.com",
  role: "admin" as const,
};

function getAuthHeader(): string {
  const token = jwt.generateTokenPair(mockUser).accessToken;
  return `Bearer ${token}`;
}

describe("GET /api/v1/areas/getAll", () => {
  const mockAreas = [
    { id: "1", name: "Tecnología", createdAt: new Date(), updatedAt: new Date() },
  ];

  it("debería retornar 200 con la lista de áreas", async () => {
    vi.mocked(AreaService.getAll).mockResolvedValue(mockAreas);

    const response = await request(app)
      .get("/api/v1/areas/getAll")
      .set("Authorization", getAuthHeader());

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
  });

  it("debería retornar 401 sin token", async () => {
    const response = await request(app).get("/api/v1/areas/getAll");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});
```

### Estructura de Tests

```
tests/
├── setup.ts                        # Setup global (mocks de BD)
├── unit/
│   ├── services/
│   │   ├── area.test.ts
│   │   └── auth.test.ts
│   └── utils/
│       ├── jwt.test.ts
│       ├── errors.test.ts
│       └── dbError.test.ts         # Contrato SQLSTATE → AppError
└── integration/
    └── routes/
        ├── area.test.ts
        └── auth.test.ts
```

**Qué testear en cada capa:**

| Capa | Qué testear | Qué mockear |
|---|---|---|
| **Service** | Lógica de negocio, errores lanzados | Models (no BD real) |
| **Controller** | Códigos HTTP, formato de respuesta | Services |
| **Integration** | Flujo completo request → response | Services (o nada para tests E2E) |
| **Utils** | jwt, errors, `mapDbError` (cada SQLSTATE del catálogo) | Nada (son funciones puras) |
| **Stored functions** | Éxito y cada `RAISE` (AP404/AP409/AP422) contra una BD de prueba | Nada (test de integración con PostgreSQL real, ej. en docker-compose) |

---

## 26. Scripts de Ejecución

```json
{
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "typecheck": "tsc --noEmit",
    "db:migrate": "dbmate --migrations-dir ./migrations --no-dump-schema up",
    "db:status": "dbmate --migrations-dir ./migrations status",
    "db:rollback": "dbmate --migrations-dir ./migrations --no-dump-schema rollback",
    "db:new": "dbmate --migrations-dir ./migrations new"
  }
}
```

> Los scripts `db:*` usan `DATABASE_URL` (dbmate lo lee de `.env`). `--no-dump-schema` evita que dbmate genere un `schema.sql`, que requeriría `pg_dump` instalado.

| Script | Cuándo usarlo |
|---|---|
| `yarn dev` | Desarrollo local con hot reload |
| `yarn build` | Compilar TypeScript a JavaScript |
| `yarn start` | Producción (requiere `yarn build` previo) |
| `yarn test` | CI/CD y verificación previa al merge |
| `yarn test:watch` | Desarrollo de tests |
| `yarn test:coverage` | Verificar cobertura |
| `yarn typecheck` | Verificar tipos sin compilar |
| `yarn db:migrate` | Aplicar migraciones pendientes (local, CI y cada deploy) |
| `yarn db:status` | Ver qué migraciones están aplicadas y cuáles pendientes |
| `yarn db:rollback` | Revertir la última migración (solo desarrollo) |
| `yarn db:new <nombre>` | Crear un archivo de migración vacío (renombrar al siguiente número, sección 24) |

---

## 27. Cómo Agregar una Nueva Entidad

Esta sección describe el proceso completo para agregar una nueva entidad al sistema. Usar como checklist en cada feature nueva.

**Ejemplo: agregar la entidad `Product`**

### Paso 1: Migración SQL

Crear `migrations/004_product.sql` con la tabla y las stored functions, siguiendo los patrones de `db-guide.md` (secciones 5–7):

```sql
-- migrate:up

CREATE TABLE app.product (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  price       NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  area_id     UUID NULL REFERENCES app.area(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NULL,
  deleted_at  TIMESTAMPTZ NULL
);

-- Todas: RETURNS jsonb, SECURITY DEFINER, SET search_path = app, pg_temp, sin EXCEPTION WHEN OTHERS
CREATE OR REPLACE FUNCTION app.product_get_all() RETURNS jsonb ...                       -- array, [] si vacío
CREATE OR REPLACE FUNCTION app.product_get_by_id(p_id uuid) RETURNS jsonb ...            -- objeto | AP404
CREATE OR REPLACE FUNCTION app.product_upsert(
  p_id uuid, p_name varchar, p_price numeric, p_area_id uuid
) RETURNS jsonb ...                                                                      -- objeto | AP404, 23503, 23514
CREATE OR REPLACE FUNCTION app.product_delete_by_id(p_id uuid) RETURNS jsonb ...         -- array  | AP404

-- migrate:down

DROP FUNCTION IF EXISTS app.product_delete_by_id, app.product_upsert, app.product_get_by_id, app.product_get_all;
DROP TABLE IF EXISTS app.product;
```

Aplicarla con `yarn db:migrate` y verificar con `yarn db:status` (sección 24).

> **Errores que no hay que programar:** si `p_area_id` no existe, el FK lanza `23503` (→ 409); si `p_price <= 0` llega a la BD, el `CHECK` lanza `23514` (→ 400). La stored function solo programa los errores de negocio que PostgreSQL no puede detectar solo (`AP404` al actualizar un id inexistente).

### Paso 2: Interface

```typescript
// src/interfaces/models/product.ts
export interface Product {
  id: string;
  name: string;
  price: number;
  areaId: string | null;
  createdAt: Date;
  updatedAt: Date | null;   // null = nunca modificado
}
```

### Paso 3: Schema de Validación

```typescript
// src/schemas/product.ts
import { z } from "zod";

export const upsertProductSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(255),
  price: z.number().positive("El precio debe ser mayor a 0"),
  areaId: z.string().uuid().optional(),
});

export type UpsertProductInput = z.infer<typeof upsertProductSchema>;
```

### Paso 4: Queries

```typescript
// src/queries/product.ts
export const getAll = `SELECT app.product_get_all() AS data`;
export const getById = `SELECT app.product_get_by_id($1) AS data`;
export const upsert = `SELECT app.product_upsert($1, $2, $3, $4) AS data`; // $1 = id (nullable)
export const remove = `SELECT app.product_delete_by_id($1) AS data`;
```

### Paso 5: Model

```typescript
// src/models/product.ts
import { dbQuery } from "../utils/database";
import * as queries from "../queries/product";
import { Product } from "../interfaces/models/product";
import { UpsertProductInput } from "../schemas/product";

export function getAll(): Promise<Product[]> {
  return dbQuery<Product[]>(queries.getAll);
}

export function getById(id: string): Promise<Product> {
  return dbQuery<Product>(queries.getById, [id]);   // AP404 → NotFoundError
}

export function upsert(data: UpsertProductInput): Promise<Product> {
  return dbQuery<Product>(queries.upsert, [
    data.id ?? null,
    data.name,
    data.price,
    data.areaId ?? null,
  ]);
}

export function remove(id: string): Promise<Product[]> {
  return dbQuery<Product[]>(queries.remove, [id]);  // AP404 → NotFoundError
}
```

### Paso 6: Service

```typescript
// src/services/product.ts
// Sin chequeos de null ni consultas previas de existencia: los errores llegan como AppError desde el model.
import * as ProductModel from "../models/product";
import { Product } from "../interfaces/models/product";
import { UpsertProductInput } from "../schemas/product";

export async function getAll(): Promise<Product[]> {
  return ProductModel.getAll();
}

export async function getById(id: string): Promise<Product> {
  return ProductModel.getById(id);
}

export async function upsert(data: UpsertProductInput): Promise<Product> {
  return ProductModel.upsert(data);
}

export async function remove(id: string): Promise<Product[]> {
  return ProductModel.remove(id);
}
```

### Paso 7: Controller

```typescript
// src/controllers/product.ts
import { Request, Response, NextFunction } from "express";
import * as ProductService from "../services/product";
import { sendResponse } from "../utils/sendResponse";

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await ProductService.getAll()); } catch (err) { next(err); }
}
export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await ProductService.getById(req.params.id as string)); } catch (err) { next(err); }
}
export async function upsert(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await ProductService.upsert(req.body), req.body.id ? 200 : 201); } catch (err) { next(err); }
}
export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendResponse(req, res, await ProductService.remove(req.params.id as string)); } catch (err) { next(err); }
}
```

### Paso 8: Router

```typescript
// src/routers/product.ts
import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth";
import { validateRequest } from "../middlewares/validateRequest";
import { upsertProductSchema } from "../schemas/product";
import * as ProductController from "../controllers/product";

const router = Router();

router.get("/getAll", authenticate, ProductController.getAll);
router.get("/getById/:id", authenticate, ProductController.getById);
router.post("/upsert", authenticate, authorize("admin", "editor"), validateRequest(upsertProductSchema), ProductController.upsert);
router.delete("/remove/:id", authenticate, authorize("admin"), ProductController.remove);

export default router;
```

### Paso 9: Registrar en el Router Index

```typescript
// src/routers/index.ts — Agregar la nueva línea
import { Router } from "express";
import authRouter from "./auth";
import areaRouter from "./area";
import userRouter from "./user";
import productRouter from "./product"; // ← Agregar import

const router = Router();

router.use("/auth", authRouter);    // /api/v1/auth/login, /refresh, /logout, /me
router.use("/areas", areaRouter);
router.use("/users", userRouter);
router.use("/products", productRouter); // ← Registrar ruta

export default router;
```

### Paso 10: Tests

Crear `tests/unit/services/product.test.ts` siguiendo el mismo patrón de `area.test.ts`.

### Resumen — Archivos a crear por entidad nueva

| # | Archivo | Acción |
|---|---|---|
| 1 | `migrations/00N_{entity}.sql` | Crear tabla + stored functions (jsonb + RAISE con SQLSTATE), con bloques `-- migrate:up` / `-- migrate:down` |
| 2 | `src/interfaces/models/{entity}.ts` | Definir interface TypeScript |
| 3 | `src/schemas/{entity}.ts` | Schema de validación Zod |
| 4 | `src/queries/{entity}.ts` | Strings de stored procedures |
| 5 | `src/models/{entity}.ts` | Acceso a BD |
| 6 | `src/services/{entity}.ts` | Lógica de negocio |
| 7 | `src/controllers/{entity}.ts` | Adaptador HTTP |
| 8 | `src/routers/{entity}.ts` | Definición de rutas |
| 9 | `src/routers/index.ts` | **Modificar:** registrar el nuevo router |
| 10 | `tests/unit/services/{entity}.test.ts` | Tests unitarios |

---

## 28. Checklist de Seguridad Pre-Deploy

Verificar antes de llevar cualquier servicio a producción:

**Variables y Secretos**
- [ ] `.env` NO está en el repositorio ni en la imagen Docker
- [ ] JWT secrets generados con al menos 64 caracteres aleatorios (dos claves distintas)
- [ ] `DB_PASSWORD` y otras credenciales provienen de un gestor de secretos

**Seguridad de la API**
- [ ] CSP NO contiene `unsafe-inline` ni `unsafe-eval`
- [ ] Rate limiting activo en todos los endpoints, estricto (10 intentos) en auth
- [ ] CORS configurado solo con orígenes explícitos (no wildcard `*`)
- [ ] Todas las queries usan parámetros posicionales (`$1`, `$2`, ...) — nunca concatenación de strings
- [ ] Todos los models usan `dbQuery` (ningún `pool.query` directo fuera de `utils/database.ts` y el health check)
- [ ] Ninguna stored function usa `EXCEPTION WHEN OTHERS` ni retorna `{ status: 'error' }`; todas declaran `SET search_path`
- [ ] Cada código `APxxx` usado en la BD está en el catálogo de `db-guide.md` (6.3) y en `mapDbError`
- [ ] Ningún endpoint expone stack traces ni mensajes de error internos al cliente

**Autenticación y Tokens**
- [ ] Passwords hasheados con bcrypt (cost factor ≥ 12)
- [ ] Refresh tokens almacenados como hash SHA-256 en BD (nunca bcrypt ni plain text), con índice único por hash
- [ ] Cookies de refresh con `httpOnly`, `secure`, `sameSite=strict`, `path=/api/v1/auth/refresh` y `expires` = `exp` del token
- [ ] Front y API publicados en el mismo sitio (mismo dominio registrable), requisito de `sameSite=strict`
- [ ] `CORS_ALLOWED_ORIGINS` contiene exactamente el origen del front (en desarrollo `http://localhost:3000`)
- [ ] Blacklisting de access tokens: insert en logout **y** verificación en `authenticate` (`token_blacklist_exists`)
- [ ] Job diario `app.auth_tokens_cleanup()` programado (pg_cron o equivalente)
- [ ] Existe al menos un usuario `admin` activo (la BD impide quitar el último)

**Observabilidad**
- [ ] Logs no contienen passwords, tokens ni datos sensibles (`redact` activo en pino)
- [ ] Health check endpoint disponible y retornando estado de BD
- [ ] Request IDs en todos los logs para trazabilidad

**Infraestructura**
- [ ] Graceful shutdown implementado (SIGTERM/SIGINT)
- [ ] HTTPS obligatorio (TLS 1.3) — nunca HTTP en producción
- [ ] Headers de seguridad verificados con [securityheaders.com](https://securityheaders.com)
- [ ] Docker corre como usuario no-root (UID 1001)
- [ ] Dependencias auditadas (`yarn audit`) sin vulnerabilidades críticas
- [ ] Imagen Docker usa multi-stage build (sin código fuente en imagen final)

**Calidad**
- [ ] `yarn typecheck` pasa sin errores
- [ ] `yarn test` pasa con cobertura ≥ 70%
- [ ] Migraciones de BD probadas en staging antes de producción (`yarn db:migrate` + `yarn db:status` sin pendientes)
- [ ] El deploy ejecuta `yarn db:migrate` (o el servicio `migrate`) antes de arrancar la API; nunca `docker-entrypoint-initdb.d`
- [ ] `UserRole` en `src/interfaces/response.ts` está sincronizado con el frontend y con la BD

---

## 29. Estructura Final del Proyecto

```
api-<nombre>/
├── src/
│   ├── interfaces/
│   │   ├── auth.ts
│   │   ├── response.ts
│   │   └── models/
│   │       ├── user.ts
│   │       └── {entity}.ts
│   ├── middlewares/
│   │   ├── auth.ts
│   │   ├── cors.ts
│   │   ├── errorHandler.ts
│   │   ├── notFoundHandler.ts
│   │   ├── rateLimiter.ts
│   │   ├── requestLogger.ts
│   │   ├── securityHeaders.ts
│   │   └── validateRequest.ts
│   ├── routers/
│   │   ├── index.ts          ← Registra todos los routers bajo /api/v1
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── controllers/
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── services/
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── models/
│   │   ├── user.ts           ← Siempre existe: auth lo necesita
│   │   └── {entity}.ts
│   ├── queries/
│   │   ├── user.ts
│   │   └── {entity}.ts
│   ├── schemas/
│   │   ├── auth.ts
│   │   └── {entity}.ts
│   ├── utils/
│   │   ├── config.ts
│   │   ├── database.ts
│   │   ├── dbError.ts
│   │   ├── errors.ts
│   │   ├── jwt.ts
│   │   ├── logger.ts
│   │   └── sendResponse.ts
│   ├── app.ts
│   └── server.ts
├── tests/
│   ├── setup.ts
│   ├── unit/
│   │   ├── services/
│   │   └── utils/
│   └── integration/
│       └── routes/
├── migrations/
│   ├── 001_initial_schema.sql
│   ├── 002_auth_tokens.sql
│   └── 003_{entity}.sql
├── .dockerignore
├── .env
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
└── vitest.config.ts
```
