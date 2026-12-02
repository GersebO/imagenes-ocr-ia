# Referencia Técnica — Aplicación FrontEnd

> **Versión:** 2.4 (2026-11) — Capa `ui` como sistema de diseño en atomic design, documentado y testeado con Storybook. Versión 2.3: alineada con api-guide v3.3 y db-guide 2026-11: una sola URL base (`/api/v1`, auth incluida), mensajes de error de la API visibles en la UI, sesión restaurada al recargar con `AuthGuard` (sin `middleware.ts`), módulo de usuarios, Next.js 16
> **Stack:** Next.js (última versión estable) · TypeScript · Zustand · Axios · Tailwind CSS · shadcn/ui · Storybook · Vitest
> **Propósito:** Guía definitiva de desarrollo para el equipo. Explica **cómo funciona el sistema**, las decisiones de diseño y los patrones adoptados. Cada sección incluye el código completo y listo para usar.

---

## Tabla de Contenidos

1. [Visión General y Arquitectura](#1-visión-general-y-arquitectura)
2. [Creación del Proyecto](#2-creación-del-proyecto)
3. [Configuración de TypeScript](#3-configuración-de-typescript)
4. [Dependencias](#4-dependencias)
5. [Variables de Entorno](#5-variables-de-entorno)
6. [Estructura de Directorios](#6-estructura-de-directorios)
7. [Configuración Next.js](#7-configuración-nextjs)
8. [Utilidades (utils)](#8-utilidades-utils)
9. [Interfaces y Tipos](#9-interfaces-y-tipos)
10. [Services](#10-services)
11. [Zustand (Store)](#11-zustand-store)
    - 11.1 [Store de Autenticación](#111-store-de-autenticación)
    - 11.2 [Store de Entidad](#112-store-de-entidad)
    - 11.3 [Store de Usuarios](#113-store-de-usuarios)
12. [Hooks](#12-hooks)
13. [Protección de Rutas (AuthGuard)](#13-protección-de-rutas-authguard)
14. [Componentes UI (sistema de diseño)](#14-componentes-ui-sistema-de-diseño)
    - 14.1 [Niveles de atomic design](#141-niveles-de-atomic-design)
    - 14.2 [Storybook](#142-storybook)
15. [Componentes Layout](#15-componentes-layout)
16. [Componentes Functional](#16-componentes-functional)
17. [App y Pages](#17-app-y-pages)
18. [Flujo Completo de Datos](#18-flujo-completo-de-datos)
    - 18.1 [Flujo de Autenticación](#181-flujo-de-autenticación)
    - 18.2 [GET (lectura)](#182-get-lectura)
    - 18.3 [POST / DELETE (escritura)](#183-post--delete-escritura)
19. [Convenciones de Naming](#19-convenciones-de-naming)
20. [Cómo Agregar una Nueva Entidad](#20-cómo-agregar-una-nueva-entidad)
21. [Docker](#21-docker)
22. [Testing](#22-testing)
23. [Scripts de Ejecución](#23-scripts-de-ejecución)
24. [Checklist Pre-Deploy](#24-checklist-pre-deploy)
25. [Estructura Final del Proyecto](#25-estructura-final-del-proyecto)

---

## 1. Visión General y Arquitectura

Cada proyecto frontend es una aplicación Next.js que se comunica exclusivamente con el servicio `api` (gateway). Nunca se conecta directamente a microservicios como `api-pdf` o `api-email`.

### Arquitectura por Capas

```
Page (Next.js App Router)
  └── Functional Component
        └── Hook
              └── Zustand Store
                    └── Service (Axios)
                          └── API (backend)
```

| Capa | Directorio | Responsabilidad única |
|---|---|---|
| **Page** | `src/app/{feature}/page.tsx` | Punto de entrada por ruta. Solo invoca el componente functional. |
| **Functional** | `src/components/functional/` | Componentes del dominio. Consumen hooks y componen UI. |
| **UI** | `src/components/ui/` | Sistema de diseño en atomic design (atoms, molecules, organisms, templates) sobre shadcn/ui. Presentacional: todo llega por props, sin store ni services. Documentado en Storybook. |
| **Layout** | `src/components/layout/` | Piezas estructurales (Header, Sidebar). Conectan los organisms y templates de `ui` con los hooks (`useAuth`, `usePathname`). Usadas desde `layout.tsx`. |
| **Hook** | `src/store/hooks/` | Encapsulamiento del store de Zustand. Única interfaz que consume el componente. |
| **Zustand** | `src/store/zustand/` | Estado global. Llama al service y almacena la respuesta. |
| **Service** | `src/store/services/` | Llamadas HTTP con Axios. Sin lógica de negocio. |
| **Interface** | `src/store/interfaces/` | Tipado de requests, responses y modelos. |
| **Utils** | `src/utils/` | Funciones y configuraciones transversales al proyecto. |

**Por qué esta separación:** Permite que cualquier desarrollador que conozca el flujo estándar pueda navegar y resolver problemas en cualquier proyecto del repositorio sin necesidad de explicaciones adicionales. La consistencia entre proyectos es el valor principal.

> **REGLA ESTRICTA:** Ninguna capa puede saltarse a otra. El componente functional nunca importa un service directamente. El store nunca importa nada de React. Si algo no encaja, es señal de que pertenece a otra capa.

> **NOTA:** El árbol de `src/app/` refleja exactamente la estructura del menú del sistema. Cada sección del menú tiene su carpeta correspondiente. Esto permite ubicar el código de cualquier sección de forma inmediata.

---

## 2. Creación del Proyecto

```bash
npx create-next-app@latest app --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd app
```

> **NOTA:** Las opciones `--app` y `--src-dir` habilitan el App Router y el directorio `src/` respectivamente. El alias `@/*` permite importar desde `src/` sin rutas relativas (`@/utils/api` en lugar de `../../utils/api`).

> **IMPORTANTE para asistentes de IA:** No asumir la versión de Next.js (ni la de otras dependencias) por memoria del modelo. El training cutoff puede quedar desactualizado respecto a los lanzamientos reales, generando proyectos con versiones antiguas aunque el comando use `@latest`. Verificar la versión mayor estable vigente (ej. ejecutando `npm view next version` o consultando la documentación oficial) antes de generar el proyecto, y usarla explícitamente si no se puede ejecutar `create-next-app@latest` de forma real en una terminal.

> **Versión verificada para esta guía: Next.js 16.4** (noviembre 2026). Cambios de Next.js 16 que la guía ya incorpora:
> - Requiere **Node.js ≥ 20.9** y TypeScript ≥ 5.1.
> - **Turbopack** es el bundler por defecto en `next dev` y `next build` (no se usa `--turbopack`).
> - El comando **`next lint` fue eliminado** y `next build` ya no ejecuta el lint: se usa `eslint .` (sección 23).
> - `middleware.ts` pasó a llamarse **`proxy.ts`**. Esta guía no lo usa (sección 13).

---

## 3. Configuración de TypeScript

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

> **Nota:** `noUnusedLocals`, `noUnusedParameters` y `noImplicitReturns` elevan la calidad del código y previenen errores silenciosos. `moduleResolution: bundler` es el modo correcto para proyectos Next.js con Turbopack.

---

## 4. Dependencias

### Producción

```bash
yarn add axios zustand jwt-decode
```

### shadcn/ui

shadcn/ui no es una dependencia tradicional: sus componentes se **copian al proyecto** vía CLI. Viven en el repositorio, sin una dependencia que mantener; las reglas sobre cuándo se pueden tocar están en la sección 14.

```bash
# 1. Inicializar shadcn en el proyecto (solo una vez)
npx shadcn@latest init --template next --base radix --preset nova
```

- **`--base radix` es obligatorio.** Desde shadcn v4 el CLI ofrece tres librerías base (`radix`, `base` = Base UI, `aria` = React Aria) y, si no se indica, usa Base UI. Todo el código de esta guía usa la API de **Radix** (por ejemplo `<DropdownMenuTrigger asChild>`), que no existe en Base UI.
- **`--preset nova`** define tipografía, íconos (Lucide) y colores base. Es intercambiable: elegir otro preset solo cambia la apariencia, no el código.
- Las variables CSS quedan activadas por defecto y se escriben en `src/app/globals.css`.

Esto genera `components.json` (con `"style": "radix-nova"`). Antes de agregar componentes, apuntar el alias `ui` a la carpeta de átomos (sección 14), para que el CLI deje ahí los archivos de shadcn:

```json
// components.json
"aliases": {
  "components": "@/components",
  "utils": "@/lib/utils",
  "ui": "@/components/ui/atoms",
  "lib": "@/lib",
  "hooks": "@/hooks"
}
```

```bash
# 2. Agregar los componentes que el proyecto necesita
npx shadcn@latest add button
npx shadcn@latest add input
npx shadcn@latest add label
npx shadcn@latest add select
npx shadcn@latest add dialog
npx shadcn@latest add table
npx shadcn@latest add alert
npx shadcn@latest add badge
npx shadcn@latest add dropdown-menu
npx shadcn@latest add avatar
npx shadcn@latest add card
npx shadcn@latest add checkbox
npx shadcn@latest add popover
npx shadcn@latest add calendar      # instala react-day-picker y date-fns
```

> **Si el CLI pregunta si sobrescribir un archivo existente** (por ejemplo `button.tsx` al agregar `calendar`), responder **no**: el archivo local ya tiene las variantes del proyecto (sección 14).

> **¿Por qué shadcn/ui sobre componentes custom?** Los componentes propios requieren mantener accesibilidad (ARIA), manejo de teclado, focus traps, portals y animaciones — trabajo significativo y propenso a errores. shadcn/ui delega todo eso a Radix UI (probado en producción) y permite personalizar el estilo via Tailwind sin restricciones. El resultado es código más simple en los componentes functional y mejor UX sin esfuerzo adicional.

### Desarrollo

```bash
yarn add -D @types/node@^22 vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @vitest/coverage-v8
```

> **NOTA:** Next.js, TypeScript, Tailwind CSS, PostCSS y ESLint son instalados por `create-next-app`. Solo se agregan las dependencias propias del stack. `@types/node` se sube a `^22` porque `create-next-app` instala `^20` y Vitest 5 exige `^22` o superior (con npm, el conflicto impide instalar).

### Storybook

```bash
npx storybook@latest init        # elegir el framework @storybook/nextjs-vite
yarn add -D @storybook/addon-a11y @storybook/addon-vitest @tailwindcss/vite @vitest/browser-playwright playwright
npx playwright install chromium
```

La configuración (`.storybook/`) y la convención de historias están en la sección 14.2.

### Decisiones de dependencias

| Paquete | Razón |
|---|---|
| `axios` | Instancia configurable con `axios.create`, interceptores de request/response y manejo centralizado de errores HTTP |
| `zustand` | Estado global minimalista, sin boilerplate, compatible con SSR de Next.js |
| `jwt-decode` | Decodificación de tokens JWT en el cliente sin necesidad de verificar la firma (la verificación ocurre en el backend) |
| `shadcn/ui` | Biblioteca de componentes construida sobre Radix UI y Tailwind CSS. Los componentes se copian al proyecto (no se instalan como dependencia); se extienden con variantes, sin reescribirlos (sección 14) |
| `cn` | Helper de clases de shadcn (paquete oficial `cn`, reemplaza a `clsx` + `tailwind-merge`). Lo instala `shadcn init` ≥ 4.23 y lo reexporta `src/lib/utils.ts` |
| `storybook` | Catálogo vivo de la capa `ui`: cada componente con sus variantes editables, el código de la instancia y el del componente. Sus historias corren como tests en Chromium (sección 22) |
| `vitest` | Testing moderno y rápido, compatible con TypeScript sin configuración extra. Mismo ecosistema que el backend |

> **¿Por qué `jwt-decode` en lugar de `jsonwebtoken`?** En el cliente solo necesitamos *leer* el payload del token (para obtener email, rol, expiración), no *firmar* ni *verificar*. `jwt-decode` es 10x más liviano y no tiene dependencias nativas que generen problemas en el browser.

---

## 5. Variables de Entorno

Crear el archivo `.env.local` en la raíz del proyecto:

```bash
# ─── API ───
# URL base única de la API: todos los endpoints, incluida la autenticación, cuelgan de aquí
# (/api/v1/auth/login, /api/v1/areas/getAll, ...)
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
```

> **IMPORTANTE:** Solo las variables con prefijo `NEXT_PUBLIC_` son accesibles en el browser, y Next.js las **incrusta en el bundle en tiempo de build**. Las variables sin ese prefijo solo están disponibles en el servidor (SSR, Server Actions, API Routes). **Nunca exponer secretos con el prefijo `NEXT_PUBLIC_`.**

> **Front y API en el mismo sitio:** el refresh token viaja en una cookie `SameSite=Strict`, que el navegador solo envía si el front y la API comparten dominio registrable: `app.empresa.cl` + `api.empresa.cl`, o la API detrás de un proxy en `app.empresa.cl/api`. En desarrollo, `localhost:3000` + `localhost:3001` funciona (el puerto no cuenta). Con dominios distintos la sesión no se puede renovar (ver `api-guide.md`, sección 13.3).

### .env.example

Mantener siempre este archivo en el repositorio con las claves pero sin valores reales:

```bash
# ─── API ───
NEXT_PUBLIC_API_URL=
```

### .gitignore

```gitignore
# Dependencias
node_modules/

# Build
.next/
out/
storybook-static/

# Entorno
.env.local
.env.*.local
!.env.example

# IDE
.vscode/
.idea/

# OS
.DS_Store
Thumbs.db

# Testing
coverage/
```

---

## 6. Estructura de Directorios

```
src/
├── app/                              # Enrutador de Next.js (App Router)
│   ├── layout.tsx                        # Layout raíz: solo <html>, <body> y estilos globales
│   ├── globals.css                       # Tailwind + variables de shadcn (generado por create-next-app / shadcn init)
│   ├── page.tsx                          # "/" → redirige a /dashboard
│   ├── (public)/                         # Grupo de rutas públicas (no aparece en la URL)
│   │   ├── layout.tsx                        # Layout centrado, sin Sidebar
│   │   └── login/
│   │       └── page.tsx                      # /login
│   └── (app)/                            # Grupo de rutas autenticadas (no aparece en la URL)
│       ├── layout.tsx                        # AuthGuard + Sidebar + Header
│       ├── dashboard/
│       │   └── page.tsx                      # /dashboard
│       └── {feature}/
│           └── page.tsx                      # /{feature} (delgada, solo invoca Functional)
├── components/
│   ├── functional/                   # Componentes del dominio
│   │   ├── auth/
│   │   │   └── LoginForm.tsx
│   │   └── {feature}/
│   │       ├── {Feature}List.tsx
│   │       └── {Feature}Form.tsx
│   ├── layout/                       # Piezas estructurales
│   │   ├── AuthGuard.tsx                 # Restaura la sesión y protege rutas (sección 13)
│   │   ├── Header.tsx
│   │   └── Sidebar.tsx
│   └── ui/                           # Sistema de diseño (atomic design, sección 14)
│       ├── atoms/                        # shadcn (generados por el CLI) + átomos propios
│       │   ├── button.tsx
│       │   ├── button.stories.tsx            # Cada componente con su historia al lado
│       │   ├── spinner.tsx                   # Átomo propio
│       │   └── ...
│       ├── molecules/                    # Combinaciones de átomos (form-field, date-picker)
│       ├── organisms/                    # Secciones de pantalla (app-sidebar, {entity}-form)
│       ├── templates/                    # Estructura de página con slots (app-shell, auth-layout)
│       ├── pages/                        # Solo historias: pantallas completas del prototipo
│       └── fixtures/                     # Datos y helpers para las historias (no se usan en la app)
├── config/
│   └── brand.ts                      # Datos de marca para los templates (sección 15)
├── lib/
│   └── utils.ts                      # cn() helper (generado por shadcn init)
├── store/
│   ├── hooks/                        # Encapsulamiento de Zustand
│   │   ├── useAuth.hook.ts
│   │   └── use{Entity}.hook.ts
│   ├── interfaces/                   # Tipos e interfaces TypeScript
│   │   ├── response.interface.ts
│   │   ├── auth.interface.ts
│   │   └── {entity}.interface.ts
│   ├── services/                     # Llamadas Axios a la API
│   │   ├── auth.service.ts
│   │   └── {entity}.service.ts
│   └── zustand/                      # Estados globales
│       ├── auth.store.ts
│       └── {entity}.store.ts
└── utils/
    ├── api.ts                        # Instancia de Axios con interceptores
    ├── apiError.ts                   # Traducción de errores HTTP a mensajes para el usuario
    └── config.ts                     # Variables de entorno centralizadas y validadas

.storybook/                           # Configuración de Storybook (sección 14.2)
├── main.ts
├── preview.tsx
└── docs-page.tsx
```

> 💡 **¿Qué es un grupo de rutas `(carpeta)`?** En el App Router, una carpeta entre paréntesis agrupa rutas **sin aparecer en la URL**: `src/app/(app)/areas/page.tsx` responde en `/areas`. Sirve para dar un layout distinto a cada grupo: las páginas de `(app)` comparten Sidebar, Header y protección de sesión; las de `(public)` no. Es la forma correcta de tener un login sin Sidebar: un `layout.tsx` anidado **no reemplaza** al layout padre, se renderiza **dentro** de él.

> **Sin `middleware.ts` / `proxy.ts`:** la protección de rutas se hace en el cliente con `AuthGuard` (sección 13), porque el access token vive solo en memoria y el servidor de Next.js no lo conoce.

---

## 7. Configuración Next.js

`create-next-app` genera un `next.config.ts` con opciones que **deben conservarse**: en Next.js 16.4, Tailwind CSS se procesa con la regla `turbopack.rules` (paquete `@tailwindcss/turbopack`, sin `postcss.config`), y además activa `cacheComponents` y `partialPrefetching`. Si se reemplaza el archivo completo, el CSS deja de compilar (`Unknown at rule: @apply`). Se **agregan** a lo generado las opciones propias de la guía (`output`, `images`, `headers`):

```typescript
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // ─── Generado por create-next-app (Next.js 16.4): NO quitar ───
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],   // Tailwind CSS v4 integrado en Turbopack
        as: '*.css',
      },
    },
  },

  // ─── Agregado por esta guía ───
  // Requerido para Docker: genera un servidor Node.js standalone sin node_modules completos
  output: 'standalone',

  // Configuración de imágenes externas (agregar dominios según necesidad)
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'example.com', // reemplazar con el dominio real
      },
    ],
  },

  // Headers de seguridad para todas las respuestas
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options',        value: 'DENY' },
          { key: 'X-Content-Type-Options',  value: 'nosniff' },
          { key: 'Referrer-Policy',         value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy',      value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
```

> **Al actualizar Next.js:** comparar este archivo con el que genera la nueva versión de `create-next-app` y conservar sus opciones; la integración de Tailwind ha cambiado entre versiones.

> **Nota sobre `output: 'standalone'`:** Genera una carpeta `.next/standalone` que contiene solo los archivos necesarios para producción. Reduce el tamaño de la imagen Docker en un 60-70%. **Requerido** para que el Dockerfile funcione correctamente (ver sección 21).

---

## 8. Utilidades (utils)

### config.ts

Centraliza y **valida** todas las variables de entorno. Ningún otro archivo accede a `process.env` directamente.

**Por qué:** Si una variable crítica falta o cambia de nombre, el error aparece en un único lugar con un mensaje claro, en lugar de fallar silenciosamente con un `undefined` en runtime.

```typescript
// src/utils/config.ts
//
// IMPORTANTE: Next.js solo reemplaza en el bundle del navegador los accesos LITERALES
// (process.env.NEXT_PUBLIC_API_URL). Un acceso dinámico como process.env[key] NO se
// reemplaza y en el browser vale undefined. Por eso cada variable se lee de forma literal
// y la función solo valida el valor ya leído.
function requireValue(key: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Variable de entorno requerida no encontrada: ${key}`)
  }
  return value
}

export const config = {
  apiUrl: requireValue('NEXT_PUBLIC_API_URL', process.env.NEXT_PUBLIC_API_URL),
} as const
```

### api.ts

Instancia única de Axios configurada con la URL base de la API y dos interceptores: uno de *request* (adjuntar token) y uno de *response* (renovar el token ante un 401). Todos los services importan esta instancia, nunca crean la propia.

**Por qué:** Centraliza la configuración HTTP. El refresh automático de token se implementa aquí una sola vez y aplica a todos los services automáticamente.

**Sin dependencia circular:** `api.ts` no importa el store de auth. El store se **registra** en `api.ts` con `registerAuthHandlers` (sección 11.1), entregándole cómo leer el token y qué hacer cuando se renueva o expira la sesión.

```typescript
// src/utils/api.ts
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { config } from './config'
import type { IDataResponse } from '@/store/interfaces/response.interface'

interface AuthHandlers {
  getAccessToken: () => string | null
  onTokenRefreshed: (token: string) => void
  onSessionExpired: () => void
}

let authHandlers: AuthHandlers | null = null

/** El store de auth se registra aquí al crearse (evita el import circular api ↔ store). */
export function registerAuthHandlers(handlers: AuthHandlers): void {
  authHandlers = handlers
}

export const api = axios.create({
  baseURL: config.apiUrl,            // http://localhost:3001/api/v1 — única URL base
  withCredentials: true,             // Envía la cookie httpOnly del refresh token
  headers: { 'Content-Type': 'application/json' },
})

// ─── Request: adjuntar el access token (vive en memoria, en el store) ───
api.interceptors.request.use((axiosConfig) => {
  const token = authHandlers?.getAccessToken()
  if (token) {
    axiosConfig.headers.Authorization = `Bearer ${token}`
  }
  return axiosConfig
})

// ─── Refresh compartido ───
// Si varias requests reciben 401 al mismo tiempo, todas esperan la MISMA promesa:
// se hace un solo refresh. Dos refresh simultáneos con la misma cookie harían que la API
// rechace el segundo (token ya rotado) y cerraría la sesión.
let refreshPromise: Promise<string> | null = null

export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<IDataResponse<{ accessToken: string }>>('/auth/refresh')
      .then(({ data }) => {
        const token = data.data!.accessToken
        authHandlers?.onTokenRefreshed(token)
        return token
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

// En estos endpoints un 401 NO significa "access token expirado": no se intenta refresh.
// (/auth/login → credenciales inválidas; /auth/refresh → la sesión ya no se puede renovar)
const NO_REFRESH_URLS = ['/auth/login', '/auth/refresh']

type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean }

// ─── Response: ante un 401, renovar el token y reintentar UNA vez ───
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequest | undefined
    const isAuthEndpoint = NO_REFRESH_URLS.some((url) => original?.url?.endsWith(url))

    if (error.response?.status !== 401 || !original || original._retry || isAuthEndpoint) {
      return Promise.reject(error)
    }

    original._retry = true
    try {
      const token = await refreshAccessToken()
      original.headers.Authorization = `Bearer ${token}`
      return api(original)
    } catch {
      // La sesión no se pudo renovar: se limpia el store y AuthGuard redirige a /login
      authHandlers?.onSessionExpired()
      return Promise.reject(error)
    }
  },
)
```

> **¿Por qué el access token en memoria (Zustand) y no en `localStorage`?**
> `localStorage` es accesible desde JavaScript, lo que lo hace vulnerable a ataques XSS. Un access token de vida corta (15 min) en memoria ofrece mejor protección: si la pestaña se cierra, el token desaparece. El refresh token, de vida larga, vive en una cookie `httpOnly` completamente inaccesible desde JavaScript, enviada automáticamente por el browser gracias a `withCredentials: true`. Al recargar la página, `AuthGuard` recupera la sesión con un refresh silencioso (sección 13).

> **¿Por qué no se intenta refresh en `/auth/login`?** Credenciales incorrectas también responden 401. Sin esta excepción, el interceptor intentaría renovar un token que no existe y el usuario nunca vería el mensaje "Credenciales inválidas".

### apiError.ts

La API responde **todos** los errores con un status 4xx/5xx y el cuerpo `{ success: false, error: "mensaje", details? }` (`api-guide.md`, secciones 10 y 21). Axios **rechaza** la promesa ante cualquier status ≥ 400, así que el mensaje del backend nunca llega como `response.data.success === false`: está en `error.response.data`. Este helper lo extrae en un solo lugar.

```typescript
// src/utils/apiError.ts
import axios from 'axios'
import type { IDataResponse } from '@/store/interfaces/response.interface'

export interface IParsedApiError {
  message: string                       // mensaje general para mostrar al usuario
  fieldErrors: Record<string, string>   // errores por campo (400 de validación): { email: '...' }
}

export function parseApiError(
  err: unknown,
  fallback = 'Ocurrió un error inesperado',
): IParsedApiError {
  if (axios.isAxiosError<IDataResponse<unknown>>(err)) {
    const body = err.response?.data

    // Error con respuesta de la API: usar su mensaje (ya está escrito para el usuario)
    if (body?.error) {
      const fieldErrors = Object.fromEntries(
        (body.details ?? []).map((detail) => [detail.field, detail.message]),
      )
      return { message: body.error, fieldErrors }
    }

    // Sin respuesta: la API no está disponible o hay un problema de red / CORS
    if (!err.response) {
      return { message: 'No se pudo conectar con el servidor', fieldErrors: {} }
    }
  }

  return { message: fallback, fieldErrors: {} }
}
```

**Qué muestra cada caso:**

| Respuesta de la API | `message` | `fieldErrors` |
|---|---|---|
| `409 { error: "Ya existe un área con ese nombre" }` | `Ya existe un área con ese nombre` | `{}` |
| `400 { error: "Datos de entrada inválidos", details: [{ field: "name", message: "El nombre es requerido" }] }` | `Datos de entrada inválidos` | `{ name: "El nombre es requerido" }` |
| `500 { error: "Error interno del servidor" }` | `Error interno del servidor` | `{}` |
| Sin respuesta (API caída, CORS) | `No se pudo conectar con el servidor` | `{}` |

> **Convención `isLoading / hasError / errorMessage / fieldErrors`:** Todos los stores usan estos nombres de campo para el estado de carga y error. `isLoading` es un booleano que describe un estado (no un evento como `onLoading`), y es la convención estándar en el ecosistema React.

---

## 9. Interfaces y Tipos

Las interfaces viven en `src/store/interfaces/`. El backend es siempre la **fuente de verdad**: ante cualquier cambio en el contrato de la API, actualizar ambos lados manualmente.

### Interfaz base de respuesta

```typescript
// src/store/interfaces/response.interface.ts
//
// CONTRATO DE API — debe estar sincronizado con: api/src/interfaces/response.ts (ApiResponse)
// Formato estándar de todas las respuestas del backend:
//   { success: true,  data: T,    error: null,  requestId?: string }        → éxito (2xx)
//   { success: false, data: null, error: "msg", details?: IFieldError[] }   → error (4xx/5xx)
//
// `error` es siempre un string para el usuario. `details` solo viene en errores de validación (400).
// Si el backend cambia este formato, actualizar esta interfaz de inmediato.
// T es el tipo del campo `data`. Ejemplo: IDataResponse<IUser[]>
export interface IFieldError {
  field: string     // ruta del campo, ej. "email"
  message: string
}

export interface IDataResponse<T = unknown> {
  success: boolean
  data: T | null
  error: string | null
  details?: IFieldError[]
  requestId?: string
}

// Roles disponibles en el sistema.
// SINCRONIZAR con: api/src/interfaces/response.ts → UserRole (fuente de verdad del backend)
// Si se agrega un rol en el backend, agregarlo aquí también.
export type UserRole = 'admin' | 'editor' | 'viewer'
```

> **¿Por qué genérico `<T>` en lugar de `any`?** El tipo `any` anula por completo los beneficios de TypeScript. Con `IDataResponse<IUser[]>` el compilador sabe exactamente qué viene en `data` y puede detectar errores en tiempo de compilación.

### Interfaces de autenticación

```typescript
// src/store/interfaces/auth.interface.ts
import type { UserRole } from './response.interface'

export interface ILoginPayload {
  email: string
  password: string
}

export interface ITokenPayload {
  sub: string    // user id
  email: string
  role: UserRole // sincronizado con UserRole en response.interface.ts
  exp: number    // timestamp de expiración
  iat: number    // timestamp de emisión
}

export interface IAuthUser {
  id: string
  email: string
  role: UserRole // sincronizado con UserRole en response.interface.ts
}
```

### Interfaces de modelos

Las fechas llegan como string ISO 8601 con zona horaria (`"2026-11-09T16:52:09.039803-03:00"`). `updatedAt` es `null` si el registro nunca fue modificado.

```typescript
// src/store/interfaces/user.interface.ts
// Sincronizar con: api/src/interfaces/models/user.ts (User) y api/src/schemas/user.ts
import type { UserRole } from './response.interface'

export interface IUser {
  id: string
  email: string
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string | null
}

export interface IUserUpsertPayload {
  id?: string           // ausente → crear, presente → actualizar
  email: string
  role: UserRole
  password?: string     // obligatorio al crear (mín. 12 caracteres); al editar, ausente = no cambiar
  isActive?: boolean    // ausente = no cambiar (al crear: true)
}
```

```typescript
// src/store/interfaces/area.interface.ts
// Sincronizar con: api/src/interfaces/models/area.ts
export interface IArea {
  id: string
  name: string              // la API lo guarda normalizado en mayúsculas
  createdAt: string
  updatedAt: string | null
}

export interface IAreaUpsertPayload {
  id?: string
  name: string
}
```

> **Convención:** Los payloads de escritura tienen el sufijo `Payload`. Las interfaces de modelos (lo que retorna la API) no tienen sufijo. Esto distingue visualmente qué se envía al backend y qué se recibe.

---

## 10. Services

Los services son la **única capa que realiza llamadas HTTP**. Usan la instancia `api` de `utils/api.ts` y retornan la respuesta tipada. No contienen lógica de negocio ni manejan errores: esa responsabilidad es del store de Zustand.

**Convención de endpoints:** Los paths son relativos a `NEXT_PUBLIC_API_URL` (`.../api/v1`) y coinciden exactamente con los del backend: `/auth/login`, `/users/getAll`, `/areas/upsert`, `/areas/remove/:id`.

```typescript
// src/store/services/auth.service.ts
import { api, refreshAccessToken } from '@/utils/api'
import { IDataResponse } from '@/store/interfaces/response.interface'
import { ILoginPayload, IAuthUser } from '@/store/interfaces/auth.interface'

export const authService = {
  login: (payload: ILoginPayload) =>
    api.post<IDataResponse<{ accessToken: string }>>('/auth/login', payload),

  // Usa la cookie httpOnly. Comparte la promesa con el interceptor: nunca dos refresh a la vez.
  refresh: (): Promise<string> => refreshAccessToken(),

  logout: () =>
    api.post<IDataResponse<{ message: string }>>('/auth/logout'),

  me: () =>
    api.get<IDataResponse<IAuthUser>>('/auth/me'),
}
```

```typescript
// src/store/services/user.service.ts — endpoints solo para rol admin
import { api } from '@/utils/api'
import { IDataResponse } from '@/store/interfaces/response.interface'
import { IUser, IUserUpsertPayload } from '@/store/interfaces/user.interface'

export const userService = {
  getAll: () =>
    api.get<IDataResponse<IUser[]>>('/users/getAll'),

  getById: (id: string) =>
    api.get<IDataResponse<IUser>>(`/users/getById/${id}`),

  upsert: (payload: IUserUpsertPayload) =>
    api.post<IDataResponse<IUser>>('/users/upsert', payload),

  remove: (id: string) =>
    api.delete<IDataResponse<IUser[]>>(`/users/remove/${id}`),
}
```

```typescript
// src/store/services/area.service.ts
import { api } from '@/utils/api'
import { IDataResponse } from '@/store/interfaces/response.interface'
import { IArea, IAreaUpsertPayload } from '@/store/interfaces/area.interface'

export const areaService = {
  getAll: () =>
    api.get<IDataResponse<IArea[]>>('/areas/getAll'),

  getById: (id: string) =>
    api.get<IDataResponse<IArea>>(`/areas/getById/${id}`),

  upsert: (payload: IAreaUpsertPayload) =>
    api.post<IDataResponse<IArea>>('/areas/upsert', payload),

  remove: (id: string) =>
    api.delete<IDataResponse<IArea[]>>(`/areas/remove/${id}`),
}
```

---

## 11. Zustand (Store)

El store de Zustand es la **única fuente de verdad en el cliente**. Almacena el estado derivado de la API y expone las acciones que lo modifican. Siempre incluye los estados `isLoading`, `hasError`, `errorMessage` (y `fieldErrors` en los stores con formularios) para que el componente pueda reaccionar al ciclo de vida de cada petición.

**Patrón estándar del ciclo de vida de una acción:**

1. `set({ isLoading: true, hasError: false, errorMessage: '', fieldErrors: {} })` — antes de la llamada HTTP
2. Llamada al service
3. Éxito (2xx) → `set({ ...datos, isLoading: false })`
4. Error (4xx/5xx o red) → Axios **rechaza** la promesa → en el `catch`, `parseApiError(err)` obtiene el mensaje del backend → `set({ isLoading: false, hasError: true, errorMessage, fieldErrors })`
5. Las acciones de escritura (`upsert`, `remove`) retornan `boolean` (éxito / error), para que el componente sepa si cerrar el formulario sin leer el store directamente

> **No se revisa `response.data.success`:** una respuesta que llega al `try` siempre es 2xx y por lo tanto exitosa. Los errores del backend siempre llegan al `catch`.

### 11.1 Store de Autenticación

El store de auth es especial: gestiona el `accessToken` en memoria, decodifica el JWT para exponer los datos del usuario, restaura la sesión al cargar la app y se registra en el cliente HTTP.

```typescript
// src/store/zustand/auth.store.ts
import { create } from 'zustand'
import { jwtDecode } from 'jwt-decode'
import { authService } from '@/store/services/auth.service'
import { registerAuthHandlers } from '@/utils/api'
import { parseApiError } from '@/utils/apiError'
import { IAuthUser, ILoginPayload, ITokenPayload } from '@/store/interfaces/auth.interface'

interface AuthState {
  // State
  accessToken: string | null
  user: IAuthUser | null
  isInitialized: boolean   // true cuando terminó el intento de restaurar la sesión al cargar la app
  isLoading: boolean
  hasError: boolean
  errorMessage: string

  // Actions
  authLogin: (payload: ILoginPayload) => Promise<boolean>
  authLogout: () => Promise<void>
  authRestoreSession: () => Promise<void>   // Refresh silencioso con la cookie (recarga de página)
  setAccessToken: (token: string) => void   // Lo llama el interceptor al renovar el token
  clearSession: () => void                  // Limpieza local sin llamar a la API
}

function userFromToken(token: string): IAuthUser {
  const decoded = jwtDecode<ITokenPayload>(token)
  return { id: decoded.sub, email: decoded.email, role: decoded.role }
}

const EMPTY_SESSION = {
  accessToken: null,
  user: null,
  isLoading: false,
  hasError: false,
  errorMessage: '',
}

export const useAuthStore = create<AuthState>((set) => ({
  ...EMPTY_SESSION,
  isInitialized: false,

  authLogin: async (payload) => {
    set({ isLoading: true, hasError: false, errorMessage: '' })
    try {
      const { data: response } = await authService.login(payload)
      const token = response.data!.accessToken
      set({ accessToken: token, user: userFromToken(token), isLoading: false, isInitialized: true })
      return true
    } catch (err: unknown) {
      const { message } = parseApiError(err, 'No se pudo iniciar sesión')
      set({ isLoading: false, hasError: true, errorMessage: message })
      return false
    }
  },

  authLogout: async () => {
    set({ isLoading: true })
    try {
      await authService.logout()
    } catch {
      // Si la API falla, la sesión local se limpia igual
    } finally {
      set({ ...EMPTY_SESSION })
    }
  },

  authRestoreSession: async () => {
    try {
      const token = await authService.refresh()
      set({ accessToken: token, user: userFromToken(token) })
    } catch {
      // Sin cookie válida = sin sesión. No es un error que mostrar: AuthGuard redirige a /login
      set({ accessToken: null, user: null })
    } finally {
      set({ isInitialized: true })
    }
  },

  setAccessToken: (token) => set({ accessToken: token, user: userFromToken(token) }),

  clearSession: () => set({ ...EMPTY_SESSION }),
}))

// Conecta el store con el cliente HTTP (api.ts no importa el store: no hay import circular)
registerAuthHandlers({
  getAccessToken: () => useAuthStore.getState().accessToken,
  onTokenRefreshed: (token) => useAuthStore.getState().setAccessToken(token),
  onSessionExpired: () => useAuthStore.getState().clearSession(),
})
```

> **¿Por qué `useAuthStore.getState()` y no `useAuthStore()`?** El hook `useAuthStore()` solo funciona dentro de componentes React. Los handlers registrados en `api.ts` se ejecutan fuera del árbol de React, así que usan `.getState()`, que accede directamente al estado actual sin suscripciones.

> **Varias pestañas:** cada pestaña tiene su propio access token en memoria. Si dos pestañas renuevan la sesión exactamente al mismo tiempo, la API rechaza la segunda (el token ya fue rotado) y esa pestaña vuelve al login. Es poco frecuente y es el comportamiento seguro de la rotación de refresh tokens.

### 11.2 Store de Entidad

```typescript
// src/store/zustand/area.store.ts
import { create } from 'zustand'
import { IArea, IAreaUpsertPayload } from '@/store/interfaces/area.interface'
import { areaService } from '@/store/services/area.service'
import { parseApiError } from '@/utils/apiError'

interface AreaState {
  // State
  areaList: IArea[]
  selectedArea: IArea | null
  isLoading: boolean
  hasError: boolean
  errorMessage: string
  fieldErrors: Record<string, string>

  // Actions
  areaGetAll:     () => Promise<void>
  areaGetById:    (id: string) => Promise<void>
  areaUpsert:     (payload: IAreaUpsertPayload) => Promise<boolean>
  areaRemove:     (id: string) => Promise<boolean>
  areaSelect:     (area: IArea | null) => void  // Selección local, sin llamada HTTP
  areaClearError: () => void
}

const LOADING = { isLoading: true, hasError: false, errorMessage: '', fieldErrors: {} }

function failed(err: unknown, fallback: string) {
  const { message, fieldErrors } = parseApiError(err, fallback)
  return { isLoading: false, hasError: true, errorMessage: message, fieldErrors }
}

export const useAreaStore = create<AreaState>((set) => ({
  areaList: [],
  selectedArea: null,
  isLoading: false,
  hasError: false,
  errorMessage: '',
  fieldErrors: {},

  areaGetAll: async () => {
    set(LOADING)
    try {
      const { data: response } = await areaService.getAll()
      set({ areaList: response.data ?? [], isLoading: false })
    } catch (err: unknown) {
      set(failed(err, 'No se pudieron cargar las áreas'))
    }
  },

  areaGetById: async (id) => {
    set(LOADING)
    try {
      const { data: response } = await areaService.getById(id)
      set({ selectedArea: response.data, isLoading: false })
    } catch (err: unknown) {
      set(failed(err, 'No se pudo cargar el área'))
    }
  },

  areaUpsert: async (payload) => {
    set(LOADING)
    try {
      const { data: response } = await areaService.upsert(payload)
      const saved = response.data!
      // Actualizar la lista localmente, sin un getAll adicional
      set((state) => ({
        areaList: payload.id
          ? state.areaList.map((a) => (a.id === saved.id ? saved : a))
          : [...state.areaList, saved],
        isLoading: false,
        selectedArea: null,
      }))
      return true
    } catch (err: unknown) {
      set(failed(err, 'No se pudo guardar el área'))
      return false
    }
  },

  areaRemove: async (id) => {
    set(LOADING)
    try {
      const { data: response } = await areaService.remove(id)
      // El backend retorna la lista actualizada después de eliminar
      set({ areaList: response.data ?? [], isLoading: false })
      return true
    } catch (err: unknown) {
      set(failed(err, 'No se pudo eliminar el área'))
      return false
    }
  },

  areaSelect: (area) => set({ selectedArea: area }),
  areaClearError: () => set({ hasError: false, errorMessage: '', fieldErrors: {} }),
}))
```

### 11.3 Store de Usuarios

Gestión de usuarios para el rol `admin` (`api-guide.md`, sección 12.6). Mismo patrón que el store de entidad.

```typescript
// src/store/zustand/user.store.ts
import { create } from 'zustand'
import { IUser, IUserUpsertPayload } from '@/store/interfaces/user.interface'
import { userService } from '@/store/services/user.service'
import { parseApiError } from '@/utils/apiError'

interface UserState {
  userList: IUser[]
  selectedUser: IUser | null
  isLoading: boolean
  hasError: boolean
  errorMessage: string
  fieldErrors: Record<string, string>

  userGetAll:     () => Promise<void>
  userUpsert:     (payload: IUserUpsertPayload) => Promise<boolean>
  userRemove:     (id: string) => Promise<boolean>
  userSelect:     (user: IUser | null) => void
  userClearError: () => void
}

const LOADING = { isLoading: true, hasError: false, errorMessage: '', fieldErrors: {} }

function failed(err: unknown, fallback: string) {
  const { message, fieldErrors } = parseApiError(err, fallback)
  return { isLoading: false, hasError: true, errorMessage: message, fieldErrors }
}

export const useUserStore = create<UserState>((set) => ({
  userList: [],
  selectedUser: null,
  isLoading: false,
  hasError: false,
  errorMessage: '',
  fieldErrors: {},

  userGetAll: async () => {
    set(LOADING)
    try {
      const { data: response } = await userService.getAll()
      set({ userList: response.data ?? [], isLoading: false })
    } catch (err: unknown) {
      set(failed(err, 'No se pudieron cargar los usuarios'))
    }
  },

  userUpsert: async (payload) => {
    set(LOADING)
    try {
      const { data: response } = await userService.upsert(payload)
      const saved = response.data!
      set((state) => ({
        userList: payload.id
          ? state.userList.map((u) => (u.id === saved.id ? saved : u))
          : [...state.userList, saved],
        isLoading: false,
        selectedUser: null,
      }))
      return true
    } catch (err: unknown) {
      // Ej. 409 "Ya existe un usuario con ese email" o "No se puede quitar el último administrador activo"
      set(failed(err, 'No se pudo guardar el usuario'))
      return false
    }
  },

  userRemove: async (id) => {
    set(LOADING)
    try {
      const { data: response } = await userService.remove(id)
      set({ userList: response.data ?? [], isLoading: false })
      return true
    } catch (err: unknown) {
      set(failed(err, 'No se pudo eliminar el usuario'))
      return false
    }
  },

  userSelect: (user) => set({ selectedUser: user }),
  userClearError: () => set({ hasError: false, errorMessage: '', fieldErrors: {} }),
}))
```

---

## 12. Hooks

El hook encapsula el store de Zustand y expone únicamente lo que el componente necesita. **El componente nunca importa el store directamente.**

**Por qué:** El hook es la interfaz pública del estado. Si el store cambia internamente (se renombra una acción, se agrega un campo), el componente no se ve afectado. Además, facilita el testing y simplifica el código del componente.

```typescript
// src/store/hooks/useAuth.hook.ts
import { useAuthStore } from '@/store/zustand/auth.store'

export const useAuth = () => {
  const authLogin          = useAuthStore((s) => s.authLogin)
  const authLogout         = useAuthStore((s) => s.authLogout)
  const authRestoreSession = useAuthStore((s) => s.authRestoreSession)
  const user               = useAuthStore((s) => s.user)
  const isInitialized      = useAuthStore((s) => s.isInitialized)
  const isLoading          = useAuthStore((s) => s.isLoading)
  const hasError           = useAuthStore((s) => s.hasError)
  const errorMessage       = useAuthStore((s) => s.errorMessage)

  return {
    authLogin, authLogout, authRestoreSession,
    user, isInitialized, isLoading, hasError, errorMessage,
  }
}
```

```typescript
// src/store/hooks/useArea.hook.ts
import { useAreaStore } from '@/store/zustand/area.store'

export const useArea = () => {
  const areaGetAll     = useAreaStore((s) => s.areaGetAll)
  const areaUpsert     = useAreaStore((s) => s.areaUpsert)
  const areaRemove     = useAreaStore((s) => s.areaRemove)
  const areaSelect     = useAreaStore((s) => s.areaSelect)
  const areaClearError = useAreaStore((s) => s.areaClearError)
  const areaList       = useAreaStore((s) => s.areaList)
  const selectedArea   = useAreaStore((s) => s.selectedArea)
  const isLoading      = useAreaStore((s) => s.isLoading)
  const hasError       = useAreaStore((s) => s.hasError)
  const errorMessage   = useAreaStore((s) => s.errorMessage)
  const fieldErrors    = useAreaStore((s) => s.fieldErrors)

  return {
    areaGetAll, areaUpsert, areaRemove, areaSelect, areaClearError,
    areaList, selectedArea, isLoading, hasError, errorMessage, fieldErrors,
  }
}
```

```typescript
// src/store/hooks/useUser.hook.ts
import { useUserStore } from '@/store/zustand/user.store'

export const useUser = () => {
  const userGetAll     = useUserStore((s) => s.userGetAll)
  const userUpsert     = useUserStore((s) => s.userUpsert)
  const userRemove     = useUserStore((s) => s.userRemove)
  const userSelect     = useUserStore((s) => s.userSelect)
  const userClearError = useUserStore((s) => s.userClearError)
  const userList       = useUserStore((s) => s.userList)
  const selectedUser   = useUserStore((s) => s.selectedUser)
  const isLoading      = useUserStore((s) => s.isLoading)
  const hasError       = useUserStore((s) => s.hasError)
  const errorMessage   = useUserStore((s) => s.errorMessage)
  const fieldErrors    = useUserStore((s) => s.fieldErrors)

  return {
    userGetAll, userUpsert, userRemove, userSelect, userClearError,
    userList, selectedUser, isLoading, hasError, errorMessage, fieldErrors,
  }
}
```

> **Nota sobre suscripciones selectivas:** Cada `useAreaStore((s) => s.field)` es una suscripción independiente. Zustand solo re-renderiza el componente cuando el campo específico cambia, no ante cualquier cambio del store. Esto evita re-renders innecesarios. Las acciones son referencias estables: pueden ir en las dependencias de `useEffect` sin provocar re-ejecuciones.

---

## 13. Protección de Rutas (AuthGuard)

Las rutas autenticadas se protegen en el cliente con el componente `AuthGuard`, ubicado en el layout del grupo `(app)`. **No se usa `middleware.ts` / `proxy.ts`** de Next.js.

**Por qué en el cliente:** el access token vive solo en memoria (Zustand) y el refresh token en una cookie `httpOnly` que pertenece al dominio de la API. El servidor de Next.js no tiene ninguno de los dos, así que no puede decidir si hay sesión. Quien sí puede es el navegador, haciendo un refresh silencioso contra la API.

**Qué hace `AuthGuard`:**

1. Si la sesión aún no se inicializó (primera carga o recarga de página), llama a `authRestoreSession()`: un `POST /auth/refresh` que usa la cookie y, si es válida, recupera el access token **sin pedir credenciales**.
2. Mientras tanto muestra un `Spinner` (no hay "flash" de contenido protegido).
3. Si no hay sesión → redirige a `/login?next=<ruta actual>`.
4. Si se indican `roles` y el usuario no tiene uno de ellos → redirige a `/dashboard`.
5. Si la sesión expira más tarde (el interceptor no logra renovarla), el store se limpia y `AuthGuard` redirige a `/login` automáticamente.

```typescript
// src/components/layout/AuthGuard.tsx
'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/store/hooks/useAuth.hook'
import { Spinner } from '@/components/ui/atoms/spinner'
import type { UserRole } from '@/store/interfaces/response.interface'

interface AuthGuardProps {
  children: React.ReactNode
  roles?: UserRole[]          // sin roles = cualquier usuario autenticado
}

export function AuthGuard({ children, roles }: AuthGuardProps) {
  const { user, isInitialized, authRestoreSession } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  // 1. Restaurar la sesión una sola vez al cargar la app
  useEffect(() => {
    if (!isInitialized) authRestoreSession()
  }, [isInitialized, authRestoreSession])

  const isAllowed = user !== null && (!roles || roles.includes(user.role))

  // 3, 4 y 5. Redirigir cuando ya se sabe que no hay sesión o no hay permiso
  useEffect(() => {
    if (!isInitialized) return
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    } else if (!isAllowed) {
      router.replace('/dashboard')
    }
  }, [isInitialized, user, isAllowed, router, pathname])

  if (!isInitialized || !isAllowed) return <Spinner />
  return <>{children}</>
}
```

**Uso:**

```typescript
// Todas las páginas del grupo (app): en src/app/(app)/layout.tsx (sección 15)
<AuthGuard>{children}</AuthGuard>

// Páginas solo para algunos roles: en la page, alrededor del componente functional
<AuthGuard roles={['admin']}><UserList /></AuthGuard>
```

> **La seguridad real está en la API.** `AuthGuard` y el menú por rol solo evitan mostrar pantallas que el usuario no puede usar; cada endpoint vuelve a verificar el token y el rol (`authenticate` + `authorize` en `api-guide.md`, sección 12.3).

> **Next.js 16 — `proxy.ts`:** desde Next.js 16 el archivo `middleware.ts` se llama `proxy.ts` y corre en el runtime de Node.js. Esta guía no lo usa; si un proyecto lo necesitara para otra cosa (redirects, headers), crearlo como `proxy.ts` con la función exportada `proxy`.

---

## 14. Componentes UI (sistema de diseño)

`src/components/ui/` es el **sistema de diseño** del proyecto, organizado con **atomic design**. Su base son los archivos de **shadcn/ui** (en `ui/atoms/`); sobre ellos se construyen los componentes propios que piden el diseño o el prototipo.

> **Regla — archivos de shadcn:** los archivos generados por el CLI **no se reescriben**. Solo se permite **agregar una variante** siguiendo la convención de shadcn (la definición `cva` del propio archivo), sin cambiar las existentes.

> **Regla — componentes propios:** se permiten en cualquier nivel (atoms, molecules, organisms, templates) siempre que sean **presentacionales**:
> - Todo llega por props: datos, valores y callbacks (`value` / `onChange`, `onSubmit`, `onSelect`).
> - **Nunca** importan hooks de Zustand, services, `utils/api` ni `next/navigation` (`useRouter`, `usePathname`). Eso es de las capas Functional y Layout.
> - Los enlaces internos usan **`next/link`** (`<Link href>`), nunca un `<a>` suelto: navega en el cliente, precarga la ruta y no recarga la página (con un `<a>` se perdería el estado de Zustand y el access token en memoria). El destino (`href`) llega por props. En átomos de shadcn con `asChild` se compone: `<BreadcrumbLink asChild><Link href={href}>…</Link></BreadcrumbLink>`. `@storybook/nextjs-vite` simula el router, así que los enlaces funcionan en Storybook sin salir de la historia.
> - Solo pueden tener estado de interfaz (un popover abierto, una pestaña activa), nunca datos del dominio.
> - No validan ni envían formularios: muestran los valores y errores que reciben.
> - Todo componente de `ui/` tiene su historia de Storybook al lado (sección 14.2).

### Componentes de shadcn disponibles tras la instalación

Después de `npx shadcn@latest add ...` (sección 4), estos archivos quedan en `src/components/ui/atoms/`:

```
src/components/ui/atoms/
├── alert.tsx          # Alertas y mensajes de error/éxito
├── avatar.tsx         # Avatar de usuario
├── badge.tsx          # Etiquetas de estado (roles, estados)
├── button.tsx         # Botón con variantes (default, outline, ghost, destructive)
├── card.tsx           # Contenedor con cabecera (login)
├── checkbox.tsx       # Casilla de verificación (ej. usuario activo)
├── dialog.tsx         # Modal/diálogo accesible
├── dropdown-menu.tsx  # Menú desplegable (acciones de tabla, menú de usuario)
├── input.tsx          # Input de texto base
├── label.tsx          # Label accesible para formularios
├── select.tsx         # Select/dropdown de opciones
├── table.tsx          # Tabla estructurada (thead, tbody, th, td)
├── popover.tsx        # Contenido flotante anclado a un elemento
├── calendar.tsx       # Calendario (react-day-picker), base del selector de fechas
└── spinner.tsx        # Propio (no de shadcn): indicador de carga
```

### Uso del Dialog

```typescript
// Patrón estándar para dialogs en componentes functional
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/atoms/dialog'

<Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>{selectedArea ? 'Editar área' : 'Nueva área'}</DialogTitle>
    </DialogHeader>
    <AreaForm onSuccess={() => setIsFormOpen(false)} />
  </DialogContent>
</Dialog>
```

> **¿Por qué Dialog de shadcn sobre un Modal custom?** El Dialog de Radix UI maneja automáticamente: focus trap (el foco no sale del modal), cierre con Escape, scroll lock del body, aria-modal y aria-labelledby. Reimplementar todo eso manualmente es propenso a errores de accesibilidad.

### Uso de la Table

```typescript
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/atoms/table'

<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Nombre</TableHead>
      <TableHead>Fecha creación</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {areaList.map((area) => (
      <TableRow key={area.id}>
        <TableCell className="font-medium">{area.name}</TableCell>
        <TableCell>{new Date(area.createdAt).toLocaleDateString('es-CL')}</TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

> Las fechas llegan como string ISO con zona horaria; `new Date(...)` las interpreta correctamente y `toLocaleDateString('es-CL')` las muestra en la zona del navegador.

### Spinner (átomo propio)

shadcn no incluye un Spinner. Es el átomo propio que toda aplicación necesita:

```typescript
// src/components/ui/atoms/spinner.tsx  ← archivo propio, NO de shadcn
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SpinnerProps {
  className?: string
}

export function Spinner({ className }: SpinnerProps) {
  return (
    <div role="status" aria-label="Cargando" className="flex items-center justify-center py-8">
      <Loader2 className={cn('h-6 w-6 animate-spin text-muted-foreground', className)} />
    </div>
  )
}
```

> `role="status"` + `aria-label` hacen que los lectores de pantalla anuncien la carga (y permiten encontrarlo en los tests con `getByRole('status')`).

> **`lucide-react` ya está disponible** porque shadcn lo instala como dependencia al hacer `init`. No es necesario instalarlo por separado.

> **`cn()`** es la función helper de shadcn para combinar clases Tailwind condicionales (resuelve conflictos entre clases). `shadcn init` ≥ 4.23 genera `src/lib/utils.ts` reexportándola del paquete oficial `cn` (`export { cn } from "cn"`), que reemplaza a `clsx` + `tailwind-merge`. Los archivos que genera el CLI la importan directo de `"cn"`; en el código propio se importa de `@/lib/utils`. Usarla siempre para combinar clases.

### 14.1 Niveles de atomic design

| Nivel | Carpeta | Qué es | Ejemplos |
|---|---|---|---|
| **Atom** | `ui/atoms/` | Pieza mínima, no se divide. Los archivos de shadcn más los átomos propios | `button`, `input`, `badge`, `heading`, `text`, `spinner` |
| **Molecule** | `ui/molecules/` | Pocos átomos con **una sola función** | `form-field` (rótulo + control), `date-picker` (botón + popover + calendario), un buscador (input + botón) |
| **Organism** | `ui/organisms/` | Sección completa de pantalla que combina moléculas y átomos | `app-sidebar`, `app-header`, `{entity}-table`, un formulario de varios campos |
| **Template** | `ui/templates/` | Estructura de página con **slots** (`sidebar`, `header`, `children`), sin contenido propio. Los **templates de página** ocupan la pantalla completa y llevan el logo; los **layouts de contenido** van dentro de ellos | Página: `app-shell`, `auth-layout`. Contenido: `centered-layout` |
| **Page** | `ui/pages/` | **Solo historias:** pantallas completas armadas con datos de ejemplo, para comparar con el prototipo. Las pages reales de la app están en `src/app/` | `pages/{app}.stories.tsx` |

**Criterios:**
- **¿Molecule u organism?** Si cumple una sola función (un campo con su rótulo, un buscador de una línea) es molecule; si es una sección con varias partes (un formulario de varios campos con título y botones, una tabla con su cabecera) es organism.
- **Variantes antes que componentes nuevos:** una diferencia de estilo (tamaño, tono, estado) es una variante `cva` del mismo componente, no un componente aparte.
- **Sin repetición:** si dos organismos repiten la misma combinación, esa combinación es una molecule.
- **Imports solo hacia abajo:** un atom no importa molecules; una molecule no importa organisms.

**Templates de página:**

| Template | Uso |
|---|---|
| `app-shell` | **Toda la aplicación.** Cada pantalla es el contenido de una opción del menú, también los flujos de varios pasos (un diagnóstico, un asistente) y sus resultados |
| `auth-layout` | **Única pantalla completa:** inicio de sesión (y recuperación de contraseña). Sin menú |

- **El logo vive solo en los templates de página.** Ellos deciden su posición, su tono y si es enlace (en `app-shell` lleva al inicio; en `auth-layout` no). La capa Layout les entrega los datos de marca por la prop `brand` (`name`, `src`, `srcDark`, `href`). Ningún organism ni molecule incluye el logo.
- **`srcDark` cuando el logo va sobre fondo de marca.** Una imagen no hereda el color del texto (ni siquiera un SVG con `currentColor`), así que la versión para fondo oscuro es un archivo aparte.
- **`app-shell` es adaptativo con CSS.** Renderiza la versión de escritorio (menú lateral + cabecera) y la móvil (barra de marca + barra inferior) y muestra una u otra con *container queries* de Tailwind (`@container/shell`, `@3xl/shell:`). No detecta el dispositivo con JavaScript: el servidor no conoce el ancho de pantalla y eso provocaría errores de hidratación.

**Relación con las otras capas:** Functional y Layout **componen** `ui` y le pasan datos y callbacks desde los hooks. La lógica nunca baja a `ui`:

```
functional/area/AreaForm.tsx   → useArea() + organisms/area-form (presentacional)
layout/Sidebar.tsx             → useAuth() + usePathname() + organisms/app-sidebar
```

### 14.2 Storybook

Storybook es el catálogo de la capa `ui`. Cada componente aparece **una sola vez en el menú**; un clic abre su página **Docs**, que reúne:

- la vista previa con **controles** para todas sus variantes (variant, size, tone, estado…);
- **"Show code"**: el JSX de la instancia según los controles elegidos;
- **una historia por variante** relevante;
- **"Código del componente"**: el archivo `.tsx` completo.

> El **método** para construir la capa `ui` desde un prototipo (tokens, descomposición, patrones de historia, tests, diseño adaptativo, errores conocidos y verificación) está en **storybook-guide.md**.

**Configuración (`.storybook/`):**

```typescript
// .storybook/main.ts
import type { StorybookConfig } from '@storybook/nextjs-vite'
import tailwindcss from '@tailwindcss/vite'

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: '@storybook/nextjs-vite',
  staticDirs: ['../public'],
  // Next.js 16 compila Tailwind con Turbopack; Storybook usa Vite y necesita su plugin.
  viteFinal: async (viteConfig) => {
    viteConfig.plugins = [...(viteConfig.plugins ?? []), tailwindcss()]
    return viteConfig
  },
}

export default config
```

```typescript
// .storybook/preview.tsx
import type { Preview } from '@storybook/nextjs-vite'
import '../src/app/globals.css'
import { DocsPage } from './docs-page'

const preview: Preview = {
  // Una entrada por componente que abre su Docs: las historias ('!dev') se ven dentro de la Docs
  // y siguen corriendo como tests. Las pages usan ['dev', '!autodocs'].
  tags: ['autodocs', '!dev'],
  parameters: {
    nextjs: { appDirectory: true },
    layout: 'centered',
    docs: { page: DocsPage, source: { type: 'dynamic' } },
    // El snippet omite los callbacks fn(), que solo sirven para el panel Actions
    jsx: { filterProps: (value: unknown) => typeof value !== 'function' },
    // Las infracciones de accesibilidad se muestran en el panel, sin hacer fallar los tests
    a11y: { test: 'todo' },
    options: {
      storySort: { order: ['Fundamentos', 'Atoms', 'Molecules', 'Organisms', 'Templates', 'Pages'] },
    },
  },
}

export default preview
```

```typescript
// .storybook/docs-page.tsx — Docs estándar + el código fuente del componente
import { Controls, Description, Heading, Primary, Source, Stories, Subtitle, Title, useOf } from '@storybook/addon-docs/blocks'

export function DocsPage() {
  const { preparedMeta } = useOf('meta', ['meta'])
  const componentSource = preparedMeta.parameters.componentSource as string | undefined

  return (
    <>
      <Title />
      <Subtitle />
      <Description />
      <Primary />
      <Controls />
      <Stories title="Variantes" />
      {componentSource && (
        <>
          <Heading>Código del componente</Heading>
          <Source language="tsx" code={componentSource} dark />
        </>
      )}
    </>
  )
}
```

```typescript
// src/raw.d.ts — tipos para importar archivos como texto (?raw de Vite)
declare module '*?raw' {
  const content: string
  export default content
}
```

**Convención de una historia** (`{component}.stories.tsx`, junto al componente):

```typescript
// src/components/ui/atoms/button.stories.tsx
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { Button } from './button'
import source from './button.tsx?raw'

const meta = {
  title: 'Atoms/Button',                        // Nivel/Componente
  component: Button,
  parameters: { componentSource: source },      // Sección "Código del componente"
  args: { children: 'Guardar', variant: 'default', size: 'default', onClick: fn() },
  argTypes: {
    // Todas las opciones de cada variante cva como control
    variant: { control: 'select', options: ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] },
    size: { control: 'select', options: ['xs', 'sm', 'default', 'lg'] },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

/** Combina libremente las variantes desde los controles. */
export const Playground: Story = {}

/** Una historia por variante relevante, con un comentario que explica su uso. */
export const Destructive: Story = { args: { variant: 'destructive', children: 'Eliminar' } }
```

| Regla | Por qué |
|---|---|
| `Playground` sin `render`, solo `args` | Storybook genera "Show code" a partir de los args; un `render` con JSX fijo deja el snippet estático |
| Componentes compuestos (Card, Select, Table) usan `render: (args) => <Root {...args}>…</Root>` | Los controles se aplican a la raíz y el resto se arma con datos de ejemplo |
| Callbacks con `fn()` | Quedan registrados en el panel Actions y se pueden verificar en `play` |
| Componentes controlados guardan su valor en la historia (`useState`) | El componente no tiene estado propio; la historia hace el papel de la capa functional |
| Datos de ejemplo en `ui/fixtures/` | Una sola fuente para todas las historias, sin repetir datos |
| Interacciones con `play` (`userEvent`, `expect`) | Corren como tests en `yarn test` (sección 22) |
| Pages: `tags: ['dev', '!autodocs']` | Pantallas completas: aparecen en el menú, sin Docs ni controles |

---

## 15. Componentes Layout

Los componentes de layout son piezas estructurales. Se usan desde los `layout.tsx` de los grupos de rutas.

Son **envoltorios delgados**: leen la sesión y la ruta con hooks (`useAuth`, `usePathname`, `useRouter`) y se los pasan por props a los organisms y templates de `ui` (`app-sidebar`, `app-header`, `app-shell`). El markup y los estilos viven en `ui`; aquí no se escriben clases de diseño.

```typescript
// src/components/layout/Sidebar.tsx
'use client'

import { usePathname } from 'next/navigation'
import { LayoutDashboard, Layers, Users } from 'lucide-react'
import { useAuth } from '@/store/hooks/useAuth.hook'
import type { UserRole } from '@/store/interfaces/response.interface'
import { AppSidebar, type NavEntry } from '@/components/ui/organisms/app-sidebar'

interface NavItem extends NavEntry {
  roles?: UserRole[]   // sin roles = visible para todos los usuarios autenticados
}

// Los roles deben coincidir con los authorize(...) de cada router en la API
const navItems: NavItem[] = [
  { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'areas',     href: '/areas',     label: 'Áreas',     icon: Layers },
  { id: 'users',     href: '/users',     label: 'Usuarios',  icon: Users, roles: ['admin'] },
]

export const Sidebar: React.FC = () => {
  const pathname = usePathname()
  const { user } = useAuth()

  const visibleItems = navItems.filter(
    (item) => !item.roles || (user !== null && item.roles.includes(user.role)),
  )
  const activeId = visibleItems.find((item) => pathname.startsWith(item.href ?? ''))?.id ?? ''

  // Presentación en ui/organisms/app-sidebar; aquí solo datos de sesión y ruta
  return <AppSidebar items={visibleItems} activeId={activeId} />
}
```

> **Si el organism no tiene lo que la pantalla necesita** (por ejemplo, un botón de cerrar sesión en `app-header`), se agrega como prop al organism (`onLogout`) y su historia se actualiza; no se escribe markup propio en `layout/`. El `Header` de abajo usa átomos de `ui` directamente porque su contenido es mínimo; si crece, se mueve a `organisms/app-header`.

```typescript
// src/components/layout/Header.tsx
'use client'

import { useRouter } from 'next/navigation'
import { useAuth } from '@/store/hooks/useAuth.hook'
import { Badge } from '@/components/ui/atoms/badge'
import { Button } from '@/components/ui/atoms/button'

export const Header: React.FC = () => {
  const { user, authLogout } = useAuth()
  const router = useRouter()

  const handleLogout = async () => {
    await authLogout()
    router.replace('/login')
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-6">
      <div /> {/* Espacio izquierdo — agregar breadcrumbs si se necesita */}
      {user && (
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">{user.email}</span>
          <Badge variant="secondary">{user.role}</Badge>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </div>
      )}
    </header>
  )
}
```

### Layouts por grupo de rutas

```typescript
// src/app/layout.tsx — Layout raíz: común a TODAS las páginas (públicas y autenticadas)
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Mi Aplicación',
  description: 'Sistema de gestión',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-gray-50">{children}</body>
    </html>
  )
}
```

```typescript
// src/config/brand.ts — Datos de marca: los usan los dos layouts
import type { LogoBrand } from '@/components/ui/atoms/logo'

export const brand: LogoBrand = {
  name: 'Polite',
  src: '/brand/logo.svg',           // en public/
  srcDark: '/brand/logo-dark.svg',  // versión para el fondo de marca (menú lateral, barra móvil)
}
```

```typescript
// src/app/(app)/layout.tsx — Páginas autenticadas: sesión obligatoria + AppShell
import { AuthGuard } from '@/components/layout/AuthGuard'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { AppShell } from '@/components/ui/templates/app-shell'
import { brand } from '@/config/brand'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="h-screen">
        {/* El logo lo pone AppShell; en móvil, agregar mobileHeader, mobileActions y tabBar */}
        <AppShell brand={{ ...brand, href: '/dashboard' }} sidebar={<Sidebar />} header={<Header />}>
          {children}
        </AppShell>
      </div>
    </AuthGuard>
  )
}
```

```typescript
// src/app/(public)/layout.tsx — Páginas públicas: sin menú ni AuthGuard
import { AuthLayout } from '@/components/ui/templates/auth-layout'
import { brand } from '@/config/brand'

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-screen">
      <AuthLayout brand={brand}>{children}</AuthLayout>
    </div>
  )
}
```

> **Como el layout persiste entre navegaciones**, `AppShell` (con el logo y el menú) no se vuelve a montar al cambiar de página: solo cambia `children`.

> **Anidamiento de layouts:** en el App Router un `layout.tsx` hijo se renderiza **dentro** del padre, nunca lo reemplaza. Por eso el layout raíz solo contiene `<html>`/`<body>`, y el Sidebar vive en el layout del grupo `(app)`: así `/login`, que está en `(public)`, no lo muestra.

---

## 16. Componentes Functional

Los componentes functional son **específicos del dominio del proyecto**. Se arman componiendo componentes UI. Consumen hooks para acceder al estado y las acciones. No son reutilizables fuera del contexto del negocio.

**Relación con `ui`:** el functional pone el estado, la validación y las llamadas (vía hooks); la presentación viene de `ui`. Si el diseño ya tiene un organism o una molecule para la pantalla (una tabla, un formulario, un selector de fechas), el functional lo usa y le pasa datos y callbacks, en lugar de rearmarlo con átomos. Los ejemplos de esta sección usan átomos directamente porque son pantallas genéricas sin diseño propio.

**Regla:** Si la page tiene más de una línea de JSX propio, ese contenido debe moverse a un componente functional.

**Regla de formularios:** el estado inicial se toma de la selección **al montar** (`useState(selected?.campo ?? '')`) y la lista monta el formulario con `key={selected?.id ?? 'new'}`. No se usa un `useEffect` que copie la selección al estado: React 19 lo marca como error (`react-hooks/set-state-in-effect`) porque provoca un render extra.

> **Directiva `'use client'`:** Los componentes functional siempre necesitan `'use client'` porque consumen hooks (`useEffect`, hooks de Zustand, `useRouter`).

### LoginForm

```typescript
// src/components/functional/auth/LoginForm.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/store/hooks/useAuth.hook'
import { Button } from '@/components/ui/atoms/button'
import { Input } from '@/components/ui/atoms/input'
import { Label } from '@/components/ui/atoms/label'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/atoms/card'

/** Solo rutas internas: evita redirecciones abiertas a otros dominios (?next=https://...) */
function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}

export const LoginForm: React.FC = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { authLogin, authRestoreSession, user, isInitialized, isLoading, hasError, errorMessage } = useAuth()

  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')

  const target = safeNext(searchParams.get('next'))

  // Si ya hay una sesión válida (cookie de refresh), no pedir credenciales
  useEffect(() => {
    if (!isInitialized) authRestoreSession()
  }, [isInitialized, authRestoreSession])

  useEffect(() => {
    if (user) router.replace(target)
  }, [user, router, target])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await authLogin({ email, password })   // si es exitoso, el efecto anterior redirige
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Iniciar sesión</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              required
              disabled={isLoading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              disabled={isLoading}
            />
          </div>

          {/* Ej. "Credenciales inválidas" — el mensaje viene de la API */}
          {hasError && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" className="w-full" disabled={isLoading || !email || !password}>
            {isLoading ? 'Ingresando...' : 'Ingresar'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
```

> **Con el organism del diseño:** si `ui` tiene `organisms/login-panel` (formulario presentacional de inicio de sesión), el `return` se reemplaza por él. El estado, la llamada y la redirección siguen en el functional:
>
> ```typescript
> import { LoginPanel } from '@/components/ui/organisms/login-panel'
>
> return (
>   <LoginPanel
>     email={email}
>     password={password}
>     onEmailChange={setEmail}
>     onPasswordChange={setPassword}
>     onSubmit={() => authLogin({ email, password })}
>     loading={isLoading}
>     error={hasError ? errorMessage : undefined}
>   />
> )
> ```

### AreaList

```typescript
// src/components/functional/area/AreaList.tsx
'use client'

import { useEffect, useState } from 'react'
import { useArea } from '@/store/hooks/useArea.hook'
import { Button } from '@/components/ui/atoms/button'
import { Spinner } from '@/components/ui/atoms/spinner'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/atoms/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/atoms/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/atoms/dropdown-menu'
import { AreaForm } from './AreaForm'
import { IArea } from '@/store/interfaces/area.interface'

export const AreaList: React.FC = () => {
  const {
    areaGetAll, areaRemove, areaSelect, areaClearError,
    areaList, selectedArea, isLoading, hasError, errorMessage,
  } = useArea()

  const [isFormOpen, setIsFormOpen] = useState(false)

  useEffect(() => {
    areaGetAll()
  }, [areaGetAll])

  const handleEdit = (area: IArea) => {
    areaClearError()
    areaSelect(area)
    setIsFormOpen(true)
  }

  const handleCreate = () => {
    areaClearError()
    areaSelect(null)
    setIsFormOpen(true)
  }

  const handleRemove = async (id: string) => {
    if (!confirm('¿Eliminar esta área?')) return
    await areaRemove(id)   // si falla, hasError + errorMessage muestran el motivo
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    areaSelect(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Áreas</h2>
        <Button onClick={handleCreate}>Nueva área</Button>
      </div>

      {isLoading && !isFormOpen && <Spinner />}

      {hasError && !isFormOpen && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {!isLoading && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Fecha creación</TableHead>
                <TableHead className="w-[80px]">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {areaList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-12 text-center text-muted-foreground">
                    No hay áreas registradas
                  </TableCell>
                </TableRow>
              ) : (
                areaList.map((area) => (
                  <TableRow key={area.id}>
                    <TableCell className="font-medium">{area.name}</TableCell>
                    <TableCell>{new Date(area.createdAt).toLocaleDateString('es-CL')}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" aria-label="Acciones">•••</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(area)}>Editar</DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleRemove(area.id)}
                          >
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isFormOpen} onOpenChange={(open) => (open ? setIsFormOpen(true) : handleCloseForm())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedArea ? 'Editar área' : 'Nueva área'}</DialogTitle>
          </DialogHeader>
          {/* key: al cambiar de área (o pasar a "nueva") el formulario se monta de nuevo con sus datos */}
          <AreaForm key={selectedArea?.id ?? 'new'} onSuccess={handleCloseForm} onCancel={handleCloseForm} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
```

### AreaForm

```typescript
// src/components/functional/area/AreaForm.tsx
'use client'

import { useState } from 'react'
import { useArea } from '@/store/hooks/useArea.hook'
import { Button } from '@/components/ui/atoms/button'
import { Input } from '@/components/ui/atoms/input'
import { Label } from '@/components/ui/atoms/label'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'

// Se monta con key={selectedArea?.id ?? 'new'} (ver AreaList): el estado inicial se toma
// de la selección al montar, sin useEffect que lo sincronice.
interface AreaFormProps {
  onSuccess: () => void
  onCancel: () => void
}

export const AreaForm: React.FC<AreaFormProps> = ({ onSuccess, onCancel }) => {
  const { areaUpsert, selectedArea, isLoading, hasError, errorMessage, fieldErrors } = useArea()

  const [name, setName]           = useState(selectedArea?.name ?? '')   // precarga al editar
  const [nameError, setNameError] = useState('')

  const validate = (): boolean => {
    if (!name.trim()) { setNameError('El nombre es requerido'); return false }
    setNameError('')
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    // La acción retorna true/false: el componente no necesita leer el store directamente
    const ok = await areaUpsert({ id: selectedArea?.id, name: name.trim() })
    if (ok) onSuccess()
  }

  // Error de validación local, o el que devolvió la API para este campo (400 con details)
  const nameMessage = nameError || fieldErrors.name

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Nombre del área <span className="text-destructive">*</span></Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => { setName(e.target.value); setNameError('') }}
          placeholder="Ej: Tecnología"
          disabled={isLoading}
          aria-invalid={!!nameMessage}
          className={nameMessage ? 'border-destructive' : ''}
        />
        {nameMessage && <p className="text-xs text-destructive">{nameMessage}</p>}
      </div>

      {/* Ej. "Ya existe un área con ese nombre" (409) — el mensaje viene de la API */}
      {hasError && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Guardando...' : selectedArea ? 'Actualizar' : 'Crear'}
        </Button>
      </div>
    </form>
  )
}
```

### UserList (gestión de usuarios, solo admin)

Sigue el patrón de `AreaList`, usando `useUser`:

```typescript
// src/components/functional/user/UserList.tsx
'use client'

import { useEffect, useState } from 'react'
import { useUser } from '@/store/hooks/useUser.hook'
import { Badge } from '@/components/ui/atoms/badge'
import { Button } from '@/components/ui/atoms/button'
import { Spinner } from '@/components/ui/atoms/spinner'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/atoms/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/atoms/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/atoms/dropdown-menu'
import { UserForm } from './UserForm'
import { IUser } from '@/store/interfaces/user.interface'

export const UserList: React.FC = () => {
  const {
    userGetAll, userRemove, userSelect, userClearError,
    userList, selectedUser, isLoading, hasError, errorMessage,
  } = useUser()

  const [isFormOpen, setIsFormOpen] = useState(false)

  useEffect(() => {
    userGetAll()
  }, [userGetAll])

  const openForm = (user: IUser | null) => {
    userClearError()
    userSelect(user)
    setIsFormOpen(true)
  }

  const handleRemove = async (id: string) => {
    if (!confirm('¿Eliminar este usuario? Se cerrarán todas sus sesiones.')) return
    await userRemove(id)   // ej. 409 "No se puede quitar el último administrador activo"
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    userSelect(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Usuarios</h2>
        <Button onClick={() => openForm(null)}>Nuevo usuario</Button>
      </div>

      {isLoading && !isFormOpen && <Spinner />}

      {hasError && !isFormOpen && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {!isLoading && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-[80px]">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                    No hay usuarios registrados
                  </TableCell>
                </TableRow>
              ) : (
                userList.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell><Badge variant="secondary">{user.role}</Badge></TableCell>
                    <TableCell>
                      <Badge variant={user.isActive ? 'default' : 'outline'}>
                        {user.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" aria-label="Acciones">•••</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openForm(user)}>Editar</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => handleRemove(user.id)}>
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isFormOpen} onOpenChange={(open) => (open ? setIsFormOpen(true) : handleCloseForm())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedUser ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          </DialogHeader>
          <UserForm key={selectedUser?.id ?? 'new'} onSuccess={handleCloseForm} onCancel={handleCloseForm} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
```

### UserForm (gestión de usuarios, solo admin)

El formulario replica las reglas de la API (contraseña obligatoria al crear, mínimo 12 caracteres) para avisar antes de enviar; la API vuelve a validarlas:

```typescript
// src/components/functional/user/UserForm.tsx
'use client'

import { useState } from 'react'
import { useUser } from '@/store/hooks/useUser.hook'
import { Button } from '@/components/ui/atoms/button'
import { Input } from '@/components/ui/atoms/input'
import { Label } from '@/components/ui/atoms/label'
import { Checkbox } from '@/components/ui/atoms/checkbox'
import { Alert, AlertDescription } from '@/components/ui/atoms/alert'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/atoms/select'
import type { UserRole } from '@/store/interfaces/response.interface'

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'admin',  label: 'Administrador' },
  { value: 'editor', label: 'Editor' },
  { value: 'viewer', label: 'Solo lectura' },
]

const MIN_PASSWORD = 12   // igual que el schema Zod de la API (api-guide.md, sección 12.6)

interface UserFormProps {
  onSuccess: () => void
  onCancel: () => void
}

export const UserForm: React.FC<UserFormProps> = ({ onSuccess, onCancel }) => {
  const { userUpsert, selectedUser, isLoading, hasError, errorMessage, fieldErrors } = useUser()
  const isEditing = selectedUser !== null

  // Estado inicial desde la selección; UserList lo monta con key={selectedUser?.id ?? 'new'}
  const [email, setEmail]       = useState(selectedUser?.email ?? '')
  const [role, setRole]         = useState<UserRole>(selectedUser?.role ?? 'viewer')
  const [password, setPassword] = useState('')
  const [isActive, setIsActive] = useState(selectedUser?.isActive ?? true)
  const [errors, setErrors]     = useState<Record<string, string>>({})

  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (!email.trim()) next.email = 'El email es requerido'
    if (!isEditing && !password) next.password = 'La contraseña es requerida para crear un usuario'
    if (password && password.length < MIN_PASSWORD) next.password = `Mínimo ${MIN_PASSWORD} caracteres`
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    const ok = await userUpsert({
      id: selectedUser?.id,
      email: email.trim(),
      role,
      password: password || undefined,   // al editar, vacío = no cambiar
      isActive,
    })
    if (ok) onSuccess()
  }

  const messageFor = (field: string) => errors[field] || fieldErrors[field]

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={email} disabled={isLoading}
               onChange={(e) => setEmail(e.target.value)} aria-invalid={!!messageFor('email')} />
        {messageFor('email') && <p className="text-xs text-destructive">{messageFor('email')}</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Rol</Label>
        <Select value={role} onValueChange={(value) => setRole(value as UserRole)} disabled={isLoading}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {ROLE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" type="password" value={password} disabled={isLoading}
               placeholder={isEditing ? 'Dejar vacío para mantener la actual' : ''}
               onChange={(e) => setPassword(e.target.value)} aria-invalid={!!messageFor('password')} />
        {messageFor('password') && <p className="text-xs text-destructive">{messageFor('password')}</p>}
      </div>

      <div className="flex items-center gap-2">
        <Checkbox id="isActive" checked={isActive} disabled={isLoading}
                  onCheckedChange={(checked) => setIsActive(checked === true)} />
        <Label htmlFor="isActive">Usuario activo</Label>
      </div>

      {/* Ej. "Ya existe un usuario con ese email" o "No se puede quitar el último administrador activo" */}
      {hasError && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>Cancelar</Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}
        </Button>
      </div>
    </form>
  )
}
```

> Cambiar la contraseña o desactivar a un usuario **cierra todas sus sesiones** en la API: en su próxima petición recibirá 401 y volverá al login.

---

## 17. App y Pages

Las pages son la **capa más delgada** del proyecto. Su único propósito es ser el punto de entrada de una ruta y renderizar el componente functional correspondiente.

```typescript
// src/app/(public)/login/page.tsx
import { Suspense } from 'react'
import { LoginForm } from '@/components/functional/auth/LoginForm'

// Suspense es requerido porque LoginForm usa useSearchParams (?next=...)
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
```

```typescript
// src/app/(app)/areas/page.tsx
import { AreaList } from '@/components/functional/area/AreaList'

export default function AreasPage() {
  return <AreaList />
}
```

```typescript
// src/app/(app)/users/page.tsx — solo admin (además del authorize("admin") de la API)
import { AuthGuard } from '@/components/layout/AuthGuard'
import { UserList } from '@/components/functional/user/UserList'

export default function UsersPage() {
  return (
    <AuthGuard roles={['admin']}>
      <UserList />
    </AuthGuard>
  )
}
```

```typescript
// src/app/(app)/dashboard/page.tsx — página de inicio tras el login (reemplazar por un functional real)
export default function DashboardPage() {
  return <h1 className="text-lg font-semibold">Dashboard</h1>
}
```

```typescript
// src/app/page.tsx — "/" redirige al dashboard (AuthGuard decide si hay que ir a /login)
import { redirect } from 'next/navigation'

export default function HomePage() {
  redirect('/dashboard')
}
```

> **NOTA:** Las pages son Server Components por defecto en Next.js App Router. No agregar `'use client'` a las pages: esa directiva va en los componentes functional y de layout que consumen hooks.

---

## 18. Flujo Completo de Datos

### 18.1 Flujo de Autenticación

**Login:**

```
LoginForm → useAuth → authLogin (store) → authService.login → POST /api/v1/auth/login
                                               ↓
                     éxito: { accessToken } en el body + cookie httpOnly refreshToken
                     error: 401 → catch → parseApiError → "Credenciales inválidas"
                                               ↓
                     store decodifica el JWT → guarda user + accessToken en memoria
                                               ↓
                     useEffect detecta user ≠ null → router.replace(next ?? '/dashboard')
```

**Recarga de página (restaurar sesión):**

```
(app)/layout → AuthGuard (isInitialized = false) → muestra Spinner
      ↓
authRestoreSession → POST /api/v1/auth/refresh (cookie httpOnly enviada automáticamente)
      ↓
cookie válida   → nuevo accessToken + user en memoria → se renderiza la página
cookie inválida → user = null → router.replace('/login?next=...')
```

**Renovación automática de token:**

```
request con accessToken expirado → API retorna 401
      ↓
interceptor de response (si no es /auth/login ni /auth/refresh)
      ↓
POST /api/v1/auth/refresh (una sola vez aunque fallen varias requests a la vez)
      ↓
éxito → store.setAccessToken(nuevo) → la request original se reintenta con el nuevo token
error → store.clearSession() → AuthGuard redirige a /login
```

### 18.2 GET (lectura)

```
componente monta → useEffect → hook → store.areaGetAll() → areaService.getAll()
                                              ↓
                                   set({ isLoading: true })
                                              ↓
                       2xx → set({ areaList: data, isLoading: false })
                       4xx/5xx → set({ hasError: true, errorMessage: <mensaje de la API> })
                                              ↓
                           componente re-renderiza con datos o con el error
```

**Carga automática al montar el componente:**

```typescript
const { areaGetAll, areaList, isLoading, hasError, errorMessage } = useArea()

useEffect(() => {
  areaGetAll()
}, [areaGetAll])   // las acciones de Zustand son referencias estables: se ejecuta una vez
```

### 18.3 POST / DELETE (escritura)

```
handleSubmit → hook → store.areaUpsert(payload) → areaService.upsert(payload)
                              ↓
                    set({ isLoading: true })
                              ↓
          2xx → actualiza areaList localmente → return true → onSuccess() → cierra el dialog
          409 → errorMessage = "Ya existe un área con ese nombre" → return false → el dialog sigue abierto
          400 → errorMessage = "Datos de entrada inválidos" + fieldErrors.name → error junto al campo
```

---

## 19. Convenciones de Naming

### Idioma en el código

**Todo el código se escribe en inglés:** nombres de variables, funciones, interfaces, archivos, rutas, acciones del store, props, claves de objetos. El español se reserva exclusivamente para el texto que el usuario ve en pantalla (labels, mensajes, títulos, placeholders).

```typescript
// ✅ Correcto
const [isLoading, setIsLoading] = useState(false)
const handleSubmit = async () => { ... }
interface IAreaUpsertPayload { name: string }
export const areaService = { getAll: () => ... }

// ❌ Incorrecto
const [cargando, setCargando] = useState(false)
const manejarEnvio = async () => { ... }
interface IPayloadCrearArea { nombre: string }
```

```typescript
// ✅ Texto visible en pantalla → español
<Button>Guardar</Button>
<p>El nombre es requerido</p>
placeholder="Ingrese el nombre del área"

// ❌ Variable/función → nunca en español
onClick={guardar}
const mensajeError = 'El nombre es requerido'  // ❌ nombre de variable en español
const errorMessage = 'El nombre es requerido'   // ✅
```

### Tabla de convenciones

| Elemento | Convención | Ejemplo |
|---|---|---|
| Archivos de interface | `{entity}.interface.ts` | `user.interface.ts` |
| Archivos de service | `{entity}.service.ts` | `user.service.ts` |
| Archivos de store | `{entity}.store.ts` | `user.store.ts` |
| Archivos de hook | `use{Entity}.hook.ts` | `useUser.hook.ts` |
| Componentes UI | kebab-case en inglés, como los genera shadcn | `button.tsx`, `date-picker.tsx`, `app-sidebar.tsx` |
| Historias de Storybook | `{component}.stories.tsx`, junto al componente | `date-picker.stories.tsx` |
| Título de la historia | `{Nivel}/{Componente}` en PascalCase | `Molecules/DatePicker` |
| Componentes Functional | PascalCase en inglés | `AreaList.tsx`, `AreaForm.tsx` |
| Componentes Layout | PascalCase en inglés | `Header.tsx`, `Sidebar.tsx` |
| Interfaces | Prefijo `I` + PascalCase en inglés | `IUser`, `IDataResponse` |
| Payloads de escritura | `I{Entity}{Action}Payload` | `IAreaUpsertPayload` |
| Acciones del store | `{entity}{Action}` en inglés | `areaGetAll`, `areaUpsert` |
| Hook exportado | `use{Entity}` | `useArea` |
| Store exportado | `use{Entity}Store` | `useAreaStore` |
| Variables de estado | camelCase en inglés | `isLoading`, `hasError`, `errorMessage` |
| Handlers | `handle{Action}` en inglés | `handleSubmit`, `handleEdit`, `handleClose` |
| Pages | carpeta en minúscula en inglés, dentro de `(app)` o `(public)` | `src/app/(app)/areas/page.tsx` |

### Cuándo usar `'use client'`

| Situación | Directiva |
|---|---|
| Componente usa `useState`, `useEffect`, o cualquier hook de React | `'use client'` |
| Componente consume un hook de Zustand | `'use client'` |
| Componente maneja eventos del browser (`onClick`, `onChange`) | `'use client'` |
| Page que solo renderiza un componente functional | ❌ No necesita (el functional ya la tiene) |
| Componente de layout que usa `usePathname` o `useRouter` | `'use client'` |
| Componente UI puramente estático (sin interactividad) | ❌ No necesita |

---

## 20. Cómo Agregar una Nueva Entidad

Esta sección describe el proceso completo para agregar una nueva entidad al sistema. Usar como checklist en cada feature nueva.

**Ejemplo: agregar la entidad `Product`** (backend en `api-guide.md`, sección 27)

### Paso 1: Interface

```typescript
// src/store/interfaces/product.interface.ts
// Sincronizar con: api/src/interfaces/models/product.ts y api/src/schemas/product.ts
export interface IProduct {
  id: string
  name: string
  price: number
  areaId: string | null
  createdAt: string
  updatedAt: string | null
}

export interface IProductUpsertPayload {
  id?: string
  name: string
  price: number
  areaId?: string
}
```

### Paso 2: Service

```typescript
// src/store/services/product.service.ts
import { api } from '@/utils/api'
import { IDataResponse } from '@/store/interfaces/response.interface'
import { IProduct, IProductUpsertPayload } from '@/store/interfaces/product.interface'

export const productService = {
  getAll:  ()                               => api.get<IDataResponse<IProduct[]>>('/products/getAll'),
  getById: (id: string)                     => api.get<IDataResponse<IProduct>>(`/products/getById/${id}`),
  upsert:  (payload: IProductUpsertPayload) => api.post<IDataResponse<IProduct>>('/products/upsert', payload),
  remove:  (id: string)                     => api.delete<IDataResponse<IProduct[]>>(`/products/remove/${id}`),
}
```

### Paso 3: Store de Zustand

```typescript
// src/store/zustand/product.store.ts
import { create } from 'zustand'
import { IProduct, IProductUpsertPayload } from '@/store/interfaces/product.interface'
import { productService } from '@/store/services/product.service'
import { parseApiError } from '@/utils/apiError'

interface ProductState {
  productList: IProduct[]
  selectedProduct: IProduct | null
  isLoading: boolean
  hasError: boolean
  errorMessage: string
  fieldErrors: Record<string, string>

  productGetAll:     () => Promise<void>
  productUpsert:     (payload: IProductUpsertPayload) => Promise<boolean>
  productRemove:     (id: string) => Promise<boolean>
  productSelect:     (product: IProduct | null) => void
  productClearError: () => void
}

const LOADING = { isLoading: true, hasError: false, errorMessage: '', fieldErrors: {} }

function failed(err: unknown, fallback: string) {
  const { message, fieldErrors } = parseApiError(err, fallback)
  return { isLoading: false, hasError: true, errorMessage: message, fieldErrors }
}

export const useProductStore = create<ProductState>((set) => ({
  productList: [],
  selectedProduct: null,
  isLoading: false,
  hasError: false,
  errorMessage: '',
  fieldErrors: {},

  productGetAll: async () => {
    set(LOADING)
    try {
      const { data: response } = await productService.getAll()
      set({ productList: response.data ?? [], isLoading: false })
    } catch (err: unknown) {
      set(failed(err, 'No se pudieron cargar los productos'))
    }
  },

  productUpsert: async (payload) => {
    set(LOADING)
    try {
      const { data: response } = await productService.upsert(payload)
      const saved = response.data!
      set((state) => ({
        productList: payload.id
          ? state.productList.map((p) => (p.id === saved.id ? saved : p))
          : [...state.productList, saved],
        isLoading: false,
        selectedProduct: null,
      }))
      return true
    } catch (err: unknown) {
      set(failed(err, 'No se pudo guardar el producto'))
      return false
    }
  },

  productRemove: async (id) => {
    set(LOADING)
    try {
      const { data: response } = await productService.remove(id)
      set({ productList: response.data ?? [], isLoading: false })
      return true
    } catch (err: unknown) {
      set(failed(err, 'No se pudo eliminar el producto'))
      return false
    }
  },

  productSelect:     (product) => set({ selectedProduct: product }),
  productClearError: ()        => set({ hasError: false, errorMessage: '', fieldErrors: {} }),
}))
```

### Paso 4: Hook

```typescript
// src/store/hooks/useProduct.hook.ts
import { useProductStore } from '@/store/zustand/product.store'

export const useProduct = () => {
  const productGetAll     = useProductStore((s) => s.productGetAll)
  const productUpsert     = useProductStore((s) => s.productUpsert)
  const productRemove     = useProductStore((s) => s.productRemove)
  const productSelect     = useProductStore((s) => s.productSelect)
  const productClearError = useProductStore((s) => s.productClearError)
  const productList       = useProductStore((s) => s.productList)
  const selectedProduct   = useProductStore((s) => s.selectedProduct)
  const isLoading         = useProductStore((s) => s.isLoading)
  const hasError          = useProductStore((s) => s.hasError)
  const errorMessage      = useProductStore((s) => s.errorMessage)
  const fieldErrors       = useProductStore((s) => s.fieldErrors)

  return {
    productGetAll, productUpsert, productRemove, productSelect, productClearError,
    productList, selectedProduct, isLoading, hasError, errorMessage, fieldErrors,
  }
}
```

### Paso 5: Componentes Functional

Crear `src/components/functional/product/ProductList.tsx` y `ProductForm.tsx` siguiendo el mismo patrón de `AreaList.tsx` y `AreaForm.tsx` (sección 16): el formulario usa el `boolean` que retorna `productUpsert` para cerrarse y muestra `fieldErrors` junto a cada campo.

### Paso 6: Page

```typescript
// src/app/(app)/products/page.tsx
import { ProductList } from '@/components/functional/product/ProductList'

export default function ProductsPage() {
  return <ProductList />
}
```

> Si la entidad es solo para ciertos roles, envolver con `<AuthGuard roles={[...]}>` como en `users/page.tsx` (sección 17), con los mismos roles que el `authorize(...)` del router en la API.

### Paso 7: Agregar al Sidebar

```typescript
// src/components/layout/Sidebar.tsx — agregar la nueva ruta
const navItems: NavItem[] = [
  { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'areas',     href: '/areas',     label: 'Áreas',     icon: Layers },
  { id: 'products',  href: '/products',  label: 'Productos', icon: Package },   // ← nueva línea
  { id: 'users',     href: '/users',     label: 'Usuarios',  icon: Users, roles: ['admin'] },
]
```

### Paso 8: Tests

Crear `tests/unit/store/product.store.test.ts` siguiendo el patrón de la sección 22.

### Resumen — Archivos a crear por entidad nueva

| # | Archivo | Acción |
|---|---|---|
| 1 | `src/store/interfaces/{entity}.interface.ts` | Definir `I{Entity}` y `I{Entity}UpsertPayload` |
| 2 | `src/store/services/{entity}.service.ts` | Service con `getAll`, `getById`, `upsert`, `remove` |
| 3 | `src/store/zustand/{entity}.store.ts` | Store con estado, `parseApiError` y acciones de escritura que retornan `boolean` |
| 4 | `src/store/hooks/use{Entity}.hook.ts` | Hook que encapsula el store |
| 5 | `src/components/functional/{entity}/{Entity}List.tsx` | Componente de lista |
| 6 | `src/components/functional/{entity}/{Entity}Form.tsx` | Componente de formulario |
| 7 | `src/app/(app)/{entity}/page.tsx` | Page (una línea, o `AuthGuard` con roles) |
| 8 | `src/components/layout/Sidebar.tsx` | **Modificar:** agregar ítem de navegación (con `roles` si aplica) |
| 9 | `tests/unit/store/{entity}.store.test.ts` | Tests unitarios del store |

---

## 21. Docker

### .dockerignore

```dockerignore
node_modules
.next
.env.local
.env.*.local
.git
.gitignore
coverage
tests
.storybook
storybook-static
*.md
.vscode
.idea
```

### Dockerfile (Multi-stage Build)

```dockerfile
# ─── Etapa 1: Dependencias ───
FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

# ─── Etapa 2: Build ───
FROM node:22-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Desactivar telemetría de Next.js en build
ENV NEXT_TELEMETRY_DISABLED=1

# Las variables NEXT_PUBLIC_ deben estar disponibles en el build
# En CI/CD, inyectar vía --build-arg o variables del pipeline
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN yarn build

# ─── Etapa 3: Producción ───
FROM node:22-alpine AS production

RUN apk add --no-cache tzdata dumb-init
ENV TZ=America/Santiago
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Ejecutar como usuario no-root
RUN addgroup -g 1001 appgroup && \
    adduser -u 1001 -G appgroup -s /bin/sh -D appuser

WORKDIR /app

# Copiar solo los artefactos del build standalone
COPY --from=builder /app/public         ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static   ./.next/static

USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/login || exit 1

# dumb-init maneja señales correctamente (graceful shutdown desde PID 1)
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server.js"]
```

> **IMPORTANTE:** Las variables `NEXT_PUBLIC_*` se incrustan en el bundle de JavaScript en tiempo de **build**, no en runtime. Por eso el Dockerfile las recibe como `ARG`. En runtime, las variables del servidor (sin `NEXT_PUBLIC_`) sí pueden inyectarse vía orquestador.

### docker-compose.yml (solo desarrollo local)

```yaml
services:
  app:
    build:
      context: .
      target: production
      args:
        NEXT_PUBLIC_API_URL: http://localhost:3001/api/v1
    ports:
      - "3000:3000"
    restart: unless-stopped
```

---

## 22. Testing

### Configuración de Vitest

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    // Dos proyectos: tests unitarios en jsdom y las historias de Storybook en Chromium
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          globals: true,
          environment: 'jsdom',
          setupFiles: ['./tests/setup.ts'],
          include: ['tests/**/*.test.{ts,tsx}'],
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: path.join(__dirname, '.storybook') })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      exclude: [
        'node_modules/',
        '.next/',
        'tests/',
        'src/app/',               // Pages son demasiado delgadas para testear directamente
        'src/components/layout/', // Layout tiene dependencias de navegación difíciles de mockear
        'src/components/ui/',     // Sistema de diseño: se prueba con las historias de Storybook
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 70,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
```

### Setup de Tests

```typescript
// tests/setup.ts
// '/vitest' registra los matchers (toBeInTheDocument, ...) en el expect de Vitest, con sus tipos
import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Variables de entorno que config.ts exige
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1'

// Mock de next/navigation para tests que usen useRouter, usePathname, etc.
vi.mock('next/navigation', () => ({
  useRouter:       () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname:     () => '/',
  useSearchParams: () => new URLSearchParams(),
  redirect:        vi.fn(),
}))

// Mock del cliente HTTP para que los tests no hagan llamadas reales
vi.mock('@/utils/api', () => ({
  api: {
    get:    vi.fn(),
    post:   vi.fn(),
    put:    vi.fn(),
    delete: vi.fn(),
  },
  registerAuthHandlers: vi.fn(),
  refreshAccessToken:   vi.fn(),
}))
```

### Helper: simular errores de la API

Los services reales **rechazan** la promesa ante un 4xx/5xx con un `AxiosError` cuyo `response.data` es el cuerpo de la API. Los tests deben simular exactamente eso (no una respuesta `success: false` resuelta, que en la práctica nunca ocurre):

```typescript
// tests/helpers/apiError.ts
import { AxiosError, AxiosHeaders } from 'axios'
import type { IFieldError } from '@/store/interfaces/response.interface'

export function apiError(status: number, error: string, details?: IFieldError[]): AxiosError {
  return new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, data: null, error, details },
  })
}
```

### Test del Store

```typescript
// tests/unit/store/area.store.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AxiosError } from 'axios'
import { useAreaStore } from '@/store/zustand/area.store'
import { areaService } from '@/store/services/area.service'
import { apiError } from '../../helpers/apiError'

vi.mock('@/store/services/area.service')

// Error de red: AxiosError sin response (API caída, CORS)
const networkError = () => new AxiosError('Network Error', 'ERR_NETWORK')

const mockArea = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'TECNOLOGÍA',
  createdAt: '2026-11-09T10:15:00.604069-03:00',
  updatedAt: null,
}

describe('useAreaStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAreaStore.setState({
      areaList: [], selectedArea: null,
      isLoading: false, hasError: false, errorMessage: '', fieldErrors: {},
    })
  })

  describe('areaGetAll', () => {
    it('debería cargar la lista de áreas correctamente', async () => {
      vi.mocked(areaService.getAll).mockResolvedValue({
        data: { success: true, data: [mockArea], error: null },
      } as never)

      await useAreaStore.getState().areaGetAll()

      const state = useAreaStore.getState()
      expect(state.areaList).toHaveLength(1)
      expect(state.isLoading).toBe(false)
      expect(state.hasError).toBe(false)
    })

    it('debería mostrar el mensaje de error que envía la API', async () => {
      vi.mocked(areaService.getAll).mockRejectedValue(apiError(500, 'Error interno del servidor'))

      await useAreaStore.getState().areaGetAll()

      const state = useAreaStore.getState()
      expect(state.hasError).toBe(true)
      expect(state.errorMessage).toBe('Error interno del servidor')
      expect(state.areaList).toHaveLength(0)
    })

    it('debería manejar errores de red (sin respuesta)', async () => {
      vi.mocked(areaService.getAll).mockRejectedValue(networkError())

      await useAreaStore.getState().areaGetAll()

      expect(useAreaStore.getState().errorMessage).toBe('No se pudo conectar con el servidor')
    })
  })

  describe('areaUpsert', () => {
    it('debería crear un área, agregarla a la lista y retornar true', async () => {
      vi.mocked(areaService.upsert).mockResolvedValue({
        data: { success: true, data: mockArea, error: null },
      } as never)

      const ok = await useAreaStore.getState().areaUpsert({ name: 'Tecnología' })

      expect(ok).toBe(true)
      expect(useAreaStore.getState().areaList).toHaveLength(1)
    })

    it('debería actualizar un área existente en la lista', async () => {
      const updatedArea = { ...mockArea, name: 'TECH', updatedAt: '2026-11-10T09:00:00-03:00' }
      useAreaStore.setState({ areaList: [mockArea] })
      vi.mocked(areaService.upsert).mockResolvedValue({
        data: { success: true, data: updatedArea, error: null },
      } as never)

      await useAreaStore.getState().areaUpsert({ id: mockArea.id, name: 'Tech' })

      const state = useAreaStore.getState()
      expect(state.areaList).toHaveLength(1)
      expect(state.areaList[0].name).toBe('TECH')
    })

    it('debería retornar false y mostrar el 409 de la API', async () => {
      vi.mocked(areaService.upsert).mockRejectedValue(apiError(409, 'Ya existe un área con ese nombre'))

      const ok = await useAreaStore.getState().areaUpsert({ name: 'Tecnología' })

      expect(ok).toBe(false)
      expect(useAreaStore.getState().errorMessage).toBe('Ya existe un área con ese nombre')
    })

    it('debería exponer los errores por campo de un 400 de validación', async () => {
      vi.mocked(areaService.upsert).mockRejectedValue(
        apiError(400, 'Datos de entrada inválidos', [{ field: 'name', message: 'El nombre es requerido' }]),
      )

      await useAreaStore.getState().areaUpsert({ name: '' })

      expect(useAreaStore.getState().fieldErrors).toEqual({ name: 'El nombre es requerido' })
    })
  })
})

```

### Test de Componente Functional

```typescript
// tests/unit/components/area/AreaList.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AreaList } from '@/components/functional/area/AreaList'
import { useArea } from '@/store/hooks/useArea.hook'

// Mock del hook para aislar el componente del store real
vi.mock('@/store/hooks/useArea.hook')

const mockUseArea = {
  areaGetAll:     vi.fn(),
  areaUpsert:     vi.fn(),
  areaRemove:     vi.fn(),
  areaSelect:     vi.fn(),
  areaClearError: vi.fn(),
  areaList:       [],
  selectedArea:   null,
  isLoading:      false,
  hasError:       false,
  errorMessage:   '',
  fieldErrors:    {},
}

describe('AreaList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useArea).mockReturnValue(mockUseArea)
  })

  it('debería llamar a areaGetAll al montar', () => {
    render(<AreaList />)
    expect(mockUseArea.areaGetAll).toHaveBeenCalledTimes(1)
  })

  it('debería mostrar Spinner mientras carga', () => {
    vi.mocked(useArea).mockReturnValue({ ...mockUseArea, isLoading: true })
    render(<AreaList />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('debería mostrar Alert cuando hay error', () => {
    vi.mocked(useArea).mockReturnValue({
      ...mockUseArea, hasError: true, errorMessage: 'Error de conexión',
    })
    render(<AreaList />)
    expect(screen.getByText('Error de conexión')).toBeInTheDocument()
  })

  it('debería mostrar la tabla con datos', () => {
    vi.mocked(useArea).mockReturnValue({
      ...mockUseArea,
      areaList: [{ id: '1', name: 'TECNOLOGÍA', createdAt: '2026-01-01T00:00:00-03:00', updatedAt: null }],
    })
    render(<AreaList />)
    expect(screen.getByText('TECNOLOGÍA')).toBeInTheDocument()
  })

  it('debería abrir el diálogo al hacer clic en "Nueva área"', async () => {
    render(<AreaList />)
    fireEvent.click(screen.getByText('Nueva área'))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })
})
```

### Estructura de Tests

```
tests/
├── setup.ts                            # Setup global (env, mocks de next/navigation y api)
├── helpers/
│   └── apiError.ts                     # Simula errores 4xx/5xx de la API
└── unit/
    ├── store/
    │   ├── auth.store.test.ts
    │   └── area.store.test.ts
    └── components/
        ├── auth/
        │   └── LoginForm.test.tsx
        └── area/
            └── AreaList.test.tsx
```

**Qué testear en cada capa:**

| Capa | Qué testear | Qué mockear |
|---|---|---|
| **Store** | Ciclo de vida de acciones, mensajes de error de la API, `fieldErrors`, retorno `boolean` | Services (con `apiError` para los errores) |
| **Functional** | Render condicional (loading/error/datos), interacciones del usuario | Hooks |
| **Utils** | `parseApiError` con cada forma de error | Nada |
| **UI** | Cada historia se renderiza sin errores; `play` cubre las interacciones (seleccionar, abrir, quitar). La accesibilidad se revisa en el panel a11y | Nada: los datos vienen de `ui/fixtures/` y los callbacks son `fn()` |

> **Las historias no prueban la página Docs.** Un error que solo aparece en Docs (por ejemplo, un `render` que entra en bucle con los controles) no lo detecta `yarn test`: revisar la Docs del componente en `yarn storybook` antes del PR.

---

## 23. Scripts de Ejecución

```json
{
  "scripts": {
    "dev":           "next dev",
    "build":         "next build",
    "start":         "next start",
    "lint":          "eslint .",
    "typecheck":     "tsc --noEmit",
    "test":          "vitest run",
    "test:unit":     "vitest run --project unit",
    "test:storybook": "vitest run --project storybook",
    "test:watch":    "vitest",
    "test:coverage": "vitest run --project unit --coverage",
    "storybook":     "storybook dev -p 6006",
    "build-storybook": "storybook build"
  }
}
```

| Script | Cuándo usarlo |
|---|---|
| `yarn dev` | Desarrollo local con hot reload en `http://localhost:3000` |
| `yarn build` | Verificar que el build de producción compila sin errores |
| `yarn start` | Correr el build de producción localmente (puerto 3000) |
| `yarn lint` | Verificar reglas de ESLint (obligatorio antes de PR) |
| `yarn typecheck` | Verificar tipos sin compilar (obligatorio antes de PR) |
| `yarn test` | CI/CD y verificación previa al merge |
| `yarn test:watch` | Desarrollo de tests con re-ejecución automática |
| `yarn test:coverage` | Verificar cobertura de tests (solo `unit`) |
| `yarn test:unit` / `yarn test:storybook` | Correr solo una de las dos suites |
| `yarn storybook` | Catálogo de `ui` en `http://localhost:6006` |
| `yarn build-storybook` | Build estático de Storybook en `storybook-static/` (agregarlo a `.gitignore`, `.dockerignore` y a los `ignores` de ESLint) |

> **Puerto 3000:** es el puerto por defecto de Next.js y el mismo que usan el Dockerfile y el CORS de la API (`CORS_ALLOWED_ORIGINS=http://localhost:3000`). Si se cambia, cambiarlo en los tres lugares.

> **Next.js 16:** Turbopack es el bundler por defecto de `next dev` y `next build` (ya no se necesita `--turbopack`), el comando `next lint` **fue eliminado** (se usa ESLint directamente: `eslint .`) y `next build` **ya no ejecuta el lint**, así que `yarn lint` debe correr explícitamente en CI.

---

## 24. Checklist Pre-Deploy

Verificar antes de llevar cualquier frontend a producción:

**Variables y Seguridad**
- [ ] `.env.local` NO está en el repositorio ni en la imagen Docker
- [ ] Ningún secreto tiene el prefijo `NEXT_PUBLIC_`
- [ ] `NEXT_PUBLIC_API_URL` apunta a la API de producción (`https://.../api/v1`) y se inyecta como `ARG` en el build
- [ ] Ninguna variable de entorno se lee fuera de `utils/config.ts`, y ahí siempre de forma literal (`process.env.NEXT_PUBLIC_X`)
- [ ] No hay `console.log` de depuración en el código (`yarn lint` pasa sin errores)

**Integración con la API**
- [ ] Front y API publicados en el mismo sitio (`app.empresa.cl` + `api.empresa.cl`, o API bajo `/api` del mismo dominio): requisito de la cookie `SameSite=Strict`
- [ ] El origen del front está en `CORS_ALLOWED_ORIGINS` de la API
- [ ] Recargar una página autenticada mantiene la sesión (refresh silencioso de `AuthGuard`)
- [ ] Un error de la API (ej. nombre duplicado) muestra el mensaje del backend, no "Request failed with status code ..."
- [ ] Credenciales incorrectas muestran "Credenciales inválidas" (no redirigen)
- [ ] Todas las interfaces del frontend están sincronizadas con el backend (`updatedAt: string | null`, `UserRole`)
- [ ] Los `roles` del Sidebar y de `AuthGuard` coinciden con los `authorize(...)` de la API

**Build y Calidad**
- [ ] `yarn typecheck` pasa sin errores
- [ ] `yarn lint` pasa sin errores (Next.js 16 ya no lo ejecuta en `build`)
- [ ] `yarn build` completa sin errores ni warnings críticos
- [ ] `yarn test` pasa con cobertura ≥ 70%
- [ ] No hay código en español en variables, funciones, ni nombres de archivo (solo en textos visibles al usuario)
- [ ] Los archivos de shadcn en `src/components/ui/atoms/` no fueron reescritos (solo variantes agregadas)
- [ ] Los componentes propios de `src/components/ui/` son presentacionales (sin store, services ni `next/navigation`) y cada uno tiene su historia
- [ ] Ningún organism ni molecule incluye el logo: solo los templates de página (`app-shell`, `auth-layout`), que lo reciben por `brand`
- [ ] Las pantallas nuevas son contenido de `app-shell` (opción del menú); solo el inicio de sesión usa `auth-layout`
- [ ] `yarn build-storybook` completa sin errores

**Next.js**
- [ ] `output: 'standalone'` activo en `next.config.ts`
- [ ] `NEXT_TELEMETRY_DISABLED=1` configurado en el Dockerfile
- [ ] Headers de seguridad configurados en `next.config.ts`

**Docker e Infraestructura**
- [ ] Docker corre como usuario no-root (UID 1001)
- [ ] HEALTHCHECK activo y respondiendo
- [ ] `dumb-init` instalado para graceful shutdown
- [ ] Headers de seguridad verificados con [securityheaders.com](https://securityheaders.com)
- [ ] HTTPS obligatorio en producción (nunca HTTP)

---

## 25. Estructura Final del Proyecto

```
app/
├── src/
│   ├── app/
│   │   ├── layout.tsx                    # Layout raíz (<html>, <body>, estilos)
│   │   ├── globals.css                   # Tailwind + variables de shadcn
│   │   ├── page.tsx                      # Redirige a /dashboard
│   │   ├── (public)/
│   │   │   ├── layout.tsx                # Layout público (sin Sidebar)
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   └── (app)/
│   │       ├── layout.tsx                # AuthGuard + Sidebar + Header
│   │       ├── dashboard/
│   │       │   └── page.tsx
│   │       ├── areas/
│   │       │   └── page.tsx
│   │       ├── users/
│   │       │   └── page.tsx              # AuthGuard roles={['admin']}
│   │       └── {feature}/
│   │           └── page.tsx
│   ├── components/
│   │   ├── functional/
│   │   │   ├── auth/
│   │   │   │   └── LoginForm.tsx
│   │   │   ├── area/
│   │   │   │   ├── AreaList.tsx
│   │   │   │   └── AreaForm.tsx
│   │   │   ├── user/
│   │   │   │   ├── UserList.tsx
│   │   │   │   └── UserForm.tsx
│   │   │   └── {entity}/
│   │   │       ├── {Entity}List.tsx
│   │   │       └── {Entity}Form.tsx
│   │   ├── layout/
│   │   │   ├── AuthGuard.tsx
│   │   │   ├── Header.tsx
│   │   │   └── Sidebar.tsx
│   │   └── ui/                           # Sistema de diseño (atomic design)
│   │       ├── atoms/                    # shadcn (alert, avatar, badge, button, calendar, card,
│   │       │   │                         #   checkbox, dialog, dropdown-menu, input, label,
│   │       │   │                         #   popover, select, table) + átomos propios
│   │       │   ├── button.tsx
│   │       │   ├── button.stories.tsx
│   │       │   ├── spinner.tsx           # Átomo propio
│   │       │   └── ...
│   │       ├── molecules/                # form-field, date-picker, ...
│   │       ├── organisms/                # app-sidebar, app-header, {entity}-table, ...
│   │       ├── templates/                # app-shell, auth-layout, centered-layout
│   │       ├── pages/                    # Solo historias (pantallas completas)
│   │       └── fixtures/                 # Datos y helpers de historias
│   ├── config/
│   │   └── brand.ts                      # Datos de marca (logo) para los templates
│   ├── lib/
│   │   └── utils.ts                      # cn() helper (generado por shadcn init)
│   ├── store/
│   │   ├── hooks/
│   │   │   ├── useAuth.hook.ts
│   │   │   ├── useArea.hook.ts
│   │   │   ├── useUser.hook.ts
│   │   │   └── use{Entity}.hook.ts
│   │   ├── interfaces/
│   │   │   ├── response.interface.ts
│   │   │   ├── auth.interface.ts
│   │   │   ├── area.interface.ts
│   │   │   ├── user.interface.ts
│   │   │   └── {entity}.interface.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── area.service.ts
│   │   │   ├── user.service.ts
│   │   │   └── {entity}.service.ts
│   │   └── zustand/
│   │       ├── auth.store.ts
│   │       ├── area.store.ts
│   │       ├── user.store.ts
│   │       └── {entity}.store.ts
│   └── utils/
│       ├── api.ts
│       ├── apiError.ts
│       └── config.ts
├── tests/
│   ├── setup.ts
│   ├── helpers/
│   │   └── apiError.ts
│   └── unit/
│       ├── store/
│       │   └── {entity}.store.test.ts
│       └── components/
│           └── {entity}/
│               └── {Entity}List.test.tsx
├── .storybook/
│   ├── main.ts
│   ├── preview.tsx
│   └── docs-page.tsx
├── .dockerignore
├── .env.local
├── .env.example
├── .gitignore
├── components.json                       # Configuración de shadcn (generado por init)
├── docker-compose.yml
├── Dockerfile
├── eslint.config.mjs                     # Generado por create-next-app
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```
