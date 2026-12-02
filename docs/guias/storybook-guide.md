# Referencia Técnica — Sistema de Diseño con Storybook

> **Versión:** 1.0 (2026-11) — Método para construir la capa `ui` de una aplicación a partir de su prototipo: tokens, descomposición en atomic design, templates, historias, tests y verificación. Complementa a frontend-guide v2.4 (sección 14).
> **Stack:** Storybook 10 (`@storybook/nextjs-vite`) · Next.js 16 · Tailwind CSS v4 · shadcn/ui · Vitest + Playwright

---

## Tabla de Contenidos

1. [Propósito y relación con las otras guías](#1-propósito-y-relación-con-las-otras-guías)
2. [Del prototipo a los tokens](#2-del-prototipo-a-los-tokens)
3. [Inventario y descomposición](#3-inventario-y-descomposición)
4. [Templates y pages](#4-templates-y-pages)
5. [Anatomía de una historia](#5-anatomía-de-una-historia)
6. [Tests con play](#6-tests-con-play)
7. [Diseño adaptativo](#7-diseño-adaptativo)
8. [Trampas conocidas](#8-trampas-conocidas)
9. [Verificación antes de entregar](#9-verificación-antes-de-entregar)
10. [Checklist](#10-checklist)

---

## 1. Propósito y relación con las otras guías

| Guía | Qué contiene |
|---|---|
| **frontend-guide** §14 | **Qué** es la capa `ui` y sus **reglas**: presentacional, archivos de shadcn intocables salvo variantes, niveles de atomic design, templates de página, `next/link` |
| **frontend-guide** §14.2 | **Configuración** de Storybook (`.storybook/main.ts`, `preview.tsx`, `docs-page.tsx`) y la convención básica de una historia |
| **frontend-guide** §22 | Integración de las historias con Vitest (proyecto `storybook` en Chromium) |
| **Esta guía** | **Cómo se construye**: del prototipo al sistema de diseño, patrones de historia, tests, diseño adaptativo, errores conocidos y verificación |

Esta guía no repite las reglas de la frontend-guide: las aplica. Ante una contradicción, manda la frontend-guide.

**Proyecto de referencia:** `test-storybook/storybook` (sistema de diseño de la plataforma Polite, construido desde el prototipo *Plataforma Sigilo - Mockup*). Los ejemplos de esta guía están tomados de ahí.

```
src/
├── app/globals.css               # Tokens de diseño (sección 2)
└── components/ui/
    ├── foundations.mdx           # Página "Fundamentos/Tokens"
    ├── atoms/                    # shadcn + átomos propios, cada uno con su .stories.tsx
    ├── molecules/
    ├── organisms/
    ├── templates/                # app-shell, auth-layout, centered-layout
    ├── pages/                    # Solo historias: {app}.stories.tsx
    └── fixtures/
        ├── controls.ts           # Ayudas para controles (sección 5.1)
        ├── wireframe.tsx         # Slot y frame para templates (sección 5.3)
        └── {app}.ts              # Datos de ejemplo de la aplicación
```

---

## 2. Del prototipo a los tokens

Antes de escribir un componente, el prototipo se traduce a **tokens**. Si el prototipo usa un color, una fuente o un radio, ese valor existe una sola vez, en `src/app/globals.css`, con un nombre que dice para qué sirve.

### 2.1 Qué extraer

| Tipo | Cómo se nombra | Ejemplo |
|---|---|---|
| Color de marca | `brand` y sus derivados (`-soft`, `-subtle`, `-muted`, `-border`) | `--brand: #2f2a85` |
| Acción principal | El `primary` de shadcn | `--primary: #e6007e` |
| Texto | Escala por intensidad: `foreground`, `muted-foreground`, `subtle-foreground`, `faint-foreground` | `--subtle-foreground: #8b90a0` |
| Superficies | `background`, `card`, `surface`, `muted`, `border`, `input` | `--surface: #fafafc` |
| Estados | Una familia por estado: `{estado}`, `-foreground`, `-soft`, `-surface`, `-border` | `success`, `warning`, `critical` |
| Radios | Escala de shadcn a partir de `--radius` | `--radius: 0.625rem` (10px) |
| Sombras | `--shadow-{uso}` | `--shadow-card` |
| Tipografía | `--font-sans` | Poppins |

**Criterio de nombre:** por **función**, no por color. `success-soft` sobrevive a un cambio de paleta; `green-100` no.

### 2.2 Dónde van

Tailwind v4 define los tokens en CSS. Los valores van en `:root` y se exponen como utilidades con `@theme inline`:

```css
/* src/app/globals.css */
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@fontsource/poppins/400.css";   /* una línea por peso usado */
@import "@fontsource/poppins/600.css";

@theme inline {
  --font-sans: "Poppins", ui-sans-serif, system-ui, sans-serif;
  --shadow-card: 0 1px 4px rgb(0 0 0 / 0.08);

  /* shadcn */
  --color-primary: var(--primary);
  /* ... */

  /* Propios de la aplicación */
  --color-brand: var(--brand);
  --color-brand-soft: var(--brand-soft);
  --color-success-soft: var(--success-soft);
  /* ... */

  --radius-sm: calc(var(--radius) * 0.6);   /* 6px  badges */
  --radius-lg: var(--radius);               /* 10px botones, campos */
  --radius-xl: calc(var(--radius) * 1.2);   /* 12px tarjetas */
}

:root {
  --radius: 0.625rem;
  --primary: #e6007e;              /* magenta: acción principal */
  --brand: #2f2a85;                /* índigo: marca, títulos, selección */
  --brand-soft: #f0effa;
  --success-soft: #eafaf3;
  /* ... */
}
```

> **Regla:** los componentes usan solo tokens (`bg-brand`, `text-subtle-foreground`, `rounded-xl`, `shadow-card`). **Nunca** un hex suelto (`bg-[#2f2a85]`). Los valores arbitrarios se aceptan solo para medidas del prototipo que no son parte de una escala (`h-[18px]`, `w-[300px]`).

> **Fuente autoalojada con `@fontsource/{fuente}`**, no Google Fonts: funciona sin conexión, en Storybook y en la build de Docker, sin depender de un servicio externo.

### 2.3 Página de fundamentos

`src/components/ui/foundations.mdx` documenta los tokens y la organización de `ui/`. Es la primera entrada del menú (`Fundamentos/Tokens`):

```mdx
import { Meta, ColorPalette, ColorItem, Typeset } from '@storybook/addon-docs/blocks'

<Meta title="Fundamentos/Tokens" />

# Tokens de diseño

## Colores

<ColorPalette>
  <ColorItem title="Marca" subtitle="brand · brand-soft · brand-subtle · brand-muted"
    colors={{ brand: '#2f2a85', 'brand-soft': '#f0effa', 'brand-subtle': '#f7f7fd', 'brand-muted': '#cdcae8' }} />
  <ColorItem title="Acción principal" subtitle="primary" colors={{ primary: '#e6007e' }} />
</ColorPalette>

## Tipografía

<Typeset fontFamily="Poppins" fontSizes={[12, 14, 16, 26, 38]} fontWeight={400} sampleText="..." />
```

Además de colores y tipografía, la página lleva la tabla de radios y sombras, la tabla de niveles de `ui/` y las reglas generales (templates, logo). Al agregar un token a `globals.css`, se agrega también aquí.

---

## 3. Inventario y descomposición

### 3.1 Inventario

Se recorre **cada pantalla del prototipo** (escritorio y móvil) y se anota cada pieza visible con su nivel tentativo. Una tabla de trabajo basta:

| Pieza | Aparece en | Nivel | Base |
|---|---|---|---|
| Botón magenta, botón contorno | Todas | Atom (variantes) | `button` de shadcn |
| Etiqueta de nivel de riesgo | Riesgos, Resultado | Atom (variante) | `badge` de shadcn |
| Título de sección con *eyebrow* | Panel, Catálogo | Molecule | `eyebrow` + `heading` propios |
| Tarjeta de alternativa con indicador | Diagnóstico | Molecule | `choice-card` |
| Tabla de riesgos con filtros | Riesgos | Organism | `table` + `filter-pills` |
| Menú lateral, cabecera | Todas las de escritorio | Organism | `app-sidebar`, `app-header` |
| Estructura menú + cabecera + contenido | Todas | Template | `app-shell` |

El inventario revela **repeticiones**: dos pantallas que muestran lo mismo con distinto estilo son un componente con dos variantes, no dos componentes.

### 3.2 Asignar el nivel

Se usan los criterios de la frontend-guide §14.1. En la práctica:

1. **¿Es un componente de shadcn con otro estilo?** → variante en el archivo de shadcn (sección 3.3).
2. **¿Es una pieza mínima que shadcn no tiene?** (título, texto, ícono en baldosa, anillo de progreso) → atom propio.
3. **¿Combina pocos atoms con una sola función?** → molecule.
4. **¿Es una sección de la pantalla con título, varias partes o una lista?** → organism.
5. **¿Es la estructura de la pantalla sin contenido?** → template.

### 3.3 Variante de shadcn o atom propio

Los archivos que genera `npx shadcn@latest add` **no se reescriben**: solo se les agregan variantes en su `cva`, al final y bajo un comentario que las agrupa.

```typescript
// src/components/ui/atoms/badge.tsx (shadcn): variantes existentes intactas, propias al final
variant: {
  default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
  secondary: "...",
  // ...
  // ─── Polite: niveles y estados (forma rectangular) ───
  neutral: "h-6 rounded-sm px-3 font-semibold bg-neutral-soft text-neutral-foreground",
  success: "h-6 rounded-sm px-3 font-semibold bg-success-soft text-success-foreground",
  critical: "h-6 rounded-sm px-3 font-semibold bg-critical-soft text-critical-foreground",
  // ─── Polite: etiqueta de dato (píldora) ───
  tag: "h-8 px-3.5 text-[13px] bg-brand-soft text-brand",
},
```

Se crea un **atom propio** solo cuando no existe un componente de shadcn con la misma función. Por ejemplo, `heading`, `text`, `eyebrow`, `logo`, `progress-ring`, `status-icon` e `icon-tile`. Un atom propio sigue el mismo formato que los de shadcn: `cva` para sus variantes, `data-slot`, y `className` combinado con `cn()`.

### 3.4 Orden de construcción

De abajo hacia arriba, y con cada componente terminado (historia y tests en verde) antes de pasar al siguiente nivel:

```
tokens → atoms → molecules → organisms → templates → pages
```

Las **pages** son la prueba final: si una pantalla del prototipo no se puede armar solo con lo construido, falta un componente o una variante. No se escribe markup suelto en la page para tapar el hueco.

---

## 4. Templates y pages

### 4.1 Templates de página

Un sistema de diseño tiene **dos templates de página** (frontend-guide §14.1):

| Template | Uso | Logo |
|---|---|---|
| `app-shell` | **Toda la aplicación.** Cada pantalla es el contenido de una opción del menú, también los flujos de varios pasos (un diagnóstico, un asistente) y sus resultados | En el menú lateral (escritorio) y en la barra de marca (móvil). Es enlace al inicio |
| `auth-layout` | **Única pantalla completa:** inicio de sesión (y recuperación de contraseña) | Arriba del formulario. No es enlace |

Los **layouts de contenido** (por ejemplo `centered-layout`, una columna centrada de hasta 920px) van **dentro** de `app-shell`, nunca en su lugar.

> **Pantallas del prototipo "a pantalla completa".** Si el prototipo muestra un paso de un asistente o un resultado sin menú, en el sistema de diseño se arma igual **dentro de `app-shell`**, con la opción del menú correspondiente activa. En los productos reales no hay pantallas completas salvo el login.

### 4.2 El logo

- El atom `Logo` lo usan **solo** los templates de página. Ningún organism ni molecule lo incluye: si una cabecera del prototipo trae el logo, el logo pertenece al template y la cabecera queda sin él.
- Los datos de marca llegan por la prop `brand` (`LogoBrand`: `name`, `src`, `srcDark`, `width`, `height`, `href`). El template decide el tono (`tone="dark"` sobre fondo de marca) y el tamaño.
- **`srcDark` es un archivo aparte.** `next/image` renderiza un `<img>`, y un `<img>` no hereda el color del texto (ni siquiera un SVG con `currentColor`).
- Sin `src`, `Logo` muestra un ícono por defecto junto al nombre, lo que sirve para el prototipo antes de tener la imagen definitiva.

En las historias, los datos de marca salen del fixture:

```typescript
// src/components/ui/fixtures/{app}.ts
export const brand = {
  name: 'Polite',
  src: '/brand/example-mark.svg',
  srcDark: '/brand/example-mark-dark.svg',
  href: '/dashboard',
}
```

### 4.3 Pages

Las pages (`ui/pages/{app}.stories.tsx`) son **solo historias**: las pantallas del prototipo armadas con templates, organisms y molecules, para compararlas lado a lado con el prototipo. No son las pages de la app (esas viven en `src/app/`).

```typescript
// src/components/ui/pages/{app}.stories.tsx
const desktop = (Story: React.ComponentType) => (
  <div style={{ width: 1440, height: 900 }}><Story /></div>
)

const meta = {
  title: 'Pages/Prototipo',
  // Las pantallas son instancias, no componentes: sin página Docs ni controles
  tags: ['dev', '!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [desktop],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>
```

Un helper **`Shell`** arma `app-shell` con todos sus slots una sola vez. Cada page indica solo la opción activa del menú, su cabecera y su contenido:

```typescript
function Shell({ nav, header, aside, children }: {
  nav: string; header: Omit<AppHeaderProps, 'user'>; aside?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <AppShell
      brand={data.brand}
      sidebar={<AppSidebar items={data.navItems} activeId={nav} note={data.sidebarNote} />}
      header={<AppHeader {...header} user={data.user} />}
      mobileHeader={<MobileHeader greeting={data.greeting} organization={data.user.organization} />}
      mobileActions={<UserAvatar tone="dark" initials={data.user.initials} name={data.user.name} />}
      tabBar={<MobileTabBar items={data.mobileNavItems} activeId={nav} />}
      aside={aside}
    >
      {children}
    </AppShell>
  )
}

export const Result: Story = {
  name: '03 Resultado del diagnóstico',
  render: () => (
    <Shell nav="diagnosis" header={{ title: 'Resultado', parent: { label: 'Diagnóstico' } }}>
      <CenteredLayout>{/* ScoreSummary, FindingsCard, botones */}</CenteredLayout>
    </Shell>
  ),
}
```

| Regla | Por qué |
|---|---|
| `name` numerado (`'00 Inicio de sesión'`, `'01 Panel principal'`) con el orden del prototipo | El menú queda en el mismo orden que el prototipo |
| La versión móvil usa **el mismo `Shell`** en un marco de 390px | `app-shell` es adaptativo: no hay una page móvil con otro template |
| Las pages solo componen: sin `className` de diseño ni `div` con estilos propios | Si falta algo, es un componente o una variante que falta (sección 3.4) |
| El estado (alternativa elegida, campos del login) vive en la historia con `useState` | La page hace el papel de la capa functional |

---

## 5. Anatomía de una historia

La convención básica (`meta`, `Playground` solo con `args`, `fn()`, `componentSource`) está en la frontend-guide §14.2. Esta sección agrega los patrones que esa convención necesita en la práctica.

### 5.1 Ayudas para controles (`fixtures/controls.ts`)

```typescript
// src/components/ui/fixtures/controls.ts — ayudas para declarar controles. Solo para historias.
import { useState } from 'react'

/** Control de selección con todas las opciones de una variante. */
export const select = <T extends string>(options: readonly T[]) => ({ control: 'select' as const, options })

/** Control de opciones visibles (pocas opciones). */
export const radio = <T extends string>(options: readonly T[]) => ({ control: 'inline-radio' as const, options })

/** Oculta una prop que no se edita desde el panel (íconos, nodos React). */
export const hidden = { control: false as const }

/**
 * Estado de un componente controlado dentro de una historia: la vista responde a lo que el
 * usuario elige, y un cambio en Controls reemplaza ese estado. Cada cambio queda registrado
 * en el panel Actions a través del callback `fn()` de la historia.
 */
export function useArgState<T>(argValue: T): [T, (value: T) => void] {
  const [state, setState] = useState({ source: argValue, value: argValue })
  if (!Object.is(state.source, argValue)) setState({ source: argValue, value: argValue })
  const value = Object.is(state.source, argValue) ? state.value : argValue
  return [value, (next: T) => setState({ source: argValue, value: next })]
}
```

| Ayuda | Cuándo |
|---|---|
| `radio([...])` | Variantes con 2 a 4 opciones (`tone`, `size`) |
| `select([...])` | Variantes con más opciones |
| `hidden` | Props que reciben nodos React o íconos (`sidebar`, `icon`, `children` con JSX) |
| `useArgState(args.x)` | Componentes **controlados** (`value` + `onChange`) |

> **¿Por qué `useArgState` y no `useState(args.value)`?** `useState` toma el valor inicial una sola vez: si después se cambia el control en el panel, la vista no responde. Sincronizarlo con un `useEffect` provoca un render extra y, en la página Docs (donde varias historias comparten args), puede entrar en bucle. `useArgState` resuelve ambos casos sin efectos: si el arg cambia, gana el arg; si el usuario interactúa, gana su valor.

Patrón completo de un componente controlado:

```typescript
// src/components/ui/organisms/login-panel.stories.tsx
const meta = {
  title: 'Organisms/LoginPanel',
  component: LoginPanel,
  parameters: { componentSource: source },
  decorators: [(Story) => <div className="w-[400px]"><Story /></div>],
  args: {
    title: login.title,
    email: '',
    password: '',
    loading: false,
    onEmailChange: fn(),
    onPasswordChange: fn(),
    onSubmit: fn(),
  },
  render: function Render(args) {
    const [email, setEmail] = useArgState(args.email)
    const [password, setPassword] = useArgState(args.password)
    return (
      <LoginPanel
        {...args}
        email={email}
        password={password}
        onEmailChange={(v) => { setEmail(v); args.onEmailChange(v) }}
        onPasswordChange={(v) => { setPassword(v); args.onPasswordChange(v) }}
      />
    )
  },
} satisfies Meta<typeof LoginPanel>
```

- El `render` va en la **meta**, así todas las historias (Playground, Loading, WithError) lo comparten y solo cambian `args`.
- `function Render(args)` con nombre, no una flecha: los hooks necesitan un componente con nombre y así lo pide la regla de ESLint de hooks.
- Cada callback actualiza el estado **y** llama al `fn()`: la vista responde y el panel Actions registra el evento.

### 5.2 Datos de ejemplo (`fixtures/{app}.ts`)

Todos los textos y datos de ejemplo de la aplicación viven en un solo archivo (`fixtures/{app}.ts`), con los textos reales del prototipo. Las historias importan desde ahí. No escriben textos sueltos que luego difieren entre la historia del organism y la de la page.

```typescript
import { login } from '../fixtures/sigilo'           // en una historia de organism
import * as data from '../fixtures/sigilo'            // en las pages
```

### 5.3 Templates como wireframe (`fixtures/wireframe.tsx`)

Las historias de un template muestran sus slots vacíos con su nombre, sin contenido real. El contenido real aparece en las pages:

```typescript
// src/components/ui/fixtures/wireframe.tsx — zonas vacías para los templates. Solo para historias.
export function Slot({ name, className = '' }: { name: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center rounded-lg border-2 border-dashed border-brand/30 bg-brand-subtle text-sm text-brand ${className}`}>
      {name}
    </div>
  )
}

/** Marco de pantalla con el tamaño del prototipo. */
export function frame(width: number, height: number) {
  return function Frame(Story: React.ComponentType) {
    return <div style={{ width, height }} className="overflow-hidden rounded-xl shadow-lg"><Story /></div>
  }
}
```

```typescript
// src/components/ui/templates/app-shell.stories.tsx
const meta = {
  title: 'Templates/AppShell',
  component: AppShell,
  parameters: { componentSource: source },
  args: {
    brand,                                              // el logo sí es real
    sidebar: <Slot name="sidebar · AppSidebar" className="flex-1 ..." />,
    header: <Slot name="header · AppHeader" className="h-[68px] rounded-none" />,
    children: <Slot name="contenido" className="flex-1" />,
  },
  argTypes: { brand: { control: 'object' }, sidebar: hidden, header: hidden, children: hidden },
} satisfies Meta<typeof AppShell>

const desktop = frame(1440, 900)

/** Escritorio (1440px). */
export const Playground: Story = { decorators: [desktop] }

/** El mismo template a 390px: aparecen la barra de marca y la barra inferior. */
export const Mobile: Story = { decorators: [frame(390, 844)] }
```

> **Decorators de tamaño en cada historia, no en la meta**, cuando las historias usan marcos distintos. Los decorators de la meta envuelven a los de la historia: un marco de 1440 en la meta más uno de 390 en la historia produce un marco dentro del otro (sección 8).

### 5.4 Fondos

`preview.tsx` declara los fondos del sistema de diseño, y una historia elige uno con `globals`:

```typescript
// .storybook/preview.tsx (además de lo indicado en frontend-guide §14.2)
parameters: {
  backgrounds: {
    options: {
      app: { name: 'Fondo de la app', value: '#f4f5f7' },
      card: { name: 'Tarjeta', value: '#ffffff' },
      brand: { name: 'Marca', value: '#2f2a85' },
    },
  },
},
initialGlobals: { backgrounds: { value: 'app' } },
```

```typescript
/** Sobre fondo de marca: con `tone="dark"` se usa `srcDark`. */
export const Dark: Story = {
  args: { tone: 'dark', src: '/brand/example-mark.svg', srcDark: '/brand/example-mark-dark.svg' },
  globals: { backgrounds: { value: 'brand' } },
}
```

Un organism que en la app vive sobre fondo de marca (el contenido del menú lateral, la cabecera móvil) usa un decorator con `bg-brand` y las medidas de su contenedor real.

### 5.5 Documentación en la historia

- **Comentario JSDoc sobre la meta:** qué es el componente y quién lo usa. Es la descripción de la página Docs.
- **Comentario JSDoc sobre cada historia:** cuándo se usa esa variante. Aparece bajo la historia en Docs.
- **Comentarios en el componente** (`/** */` en cada prop): aparecen en la tabla de Controls.

```typescript
/**
 * Logo de la marca. Solo lo usan los templates de página (AppShell, AuthLayout): ellos deciden tono, tamaño
 * y si es enlace; la capa Layout les entrega los datos de marca (`brand`).
 */
const meta = { /* ... */ }

/** Solo la imagen, para espacios reducidos: el nombre pasa a ser el texto alternativo. */
export const Mark: Story = { args: { display: 'mark', src: '/brand/example-mark.svg' } }
```

---

## 6. Tests con play

Cada historia es un test: `yarn test` la renderiza en Chromium y falla si lanza un error. La función `play` agrega interacciones y verificaciones.

```typescript
import { expect, fn, userEvent } from 'storybook/test'

/** El botón se habilita cuando hay correo y contraseña. */
export const Playground: Story = {
  play: async ({ canvas, args }) => {
    const submit = canvas.getByRole('button', { name: 'Ingresar' })
    await expect(submit).toBeDisabled()
    await userEvent.type(canvas.getByLabelText('Correo'), login.email)
    await userEvent.type(canvas.getByLabelText('Contraseña'), 'secreta')
    await userEvent.click(submit)
    await expect(args.onSubmit).toHaveBeenCalled()
  },
}
```

| Regla | Por qué |
|---|---|
| `expect`, `fn` y `userEvent` se importan de `storybook/test` | Es la convención del proyecto y funciona igual en el navegador y en Vitest |
| Buscar por **rol y nombre accesible** (`getByRole('button', { name })`, `getByLabelText`) | Si el test no encuentra el elemento así, un lector de pantalla tampoco: el test detecta problemas de accesibilidad |
| Verificar los callbacks con `expect(args.onX).toHaveBeenCalled()` | Comprueba que el componente avisa a la capa functional, que es su contrato |
| Un `play` por comportamiento relevante, no por historia | Las historias de solo presentación (Loading, WithError) no necesitan `play`: el render ya es el test |
| `await` en cada `expect` y cada `userEvent` | Las interacciones son asíncronas; sin `await` el test termina antes de la verificación |

**Qué probar:**
- Interacciones: escribir, elegir, abrir, cerrar, enviar.
- Estados: deshabilitado, cargando, con error.
- Accesibilidad: roles y nombres (`getByRole('img', { name: 'Polite' })`, `getByRole('progressbar', { name })`).
- Enlaces: `toHaveAttribute('href', '/dashboard')`.

**Qué no prueban las historias:**
- **La página Docs.** Un error que solo aparece en Docs no lo detecta `yarn test` (sección 9).
- **Las infracciones de accesibilidad del panel a11y.** Están en modo `todo` (frontend-guide §14.2): se revisan en el panel, no hacen fallar los tests.
- **El aspecto visual.** Se compara con el prototipo mediante capturas (sección 9).

---

## 7. Diseño adaptativo

Los componentes se adaptan con **container queries** de Tailwind v4, no con media queries:

```tsx
// templates/app-shell.tsx (resumen)
<div data-slot="app-shell" className="@container/shell flex h-full w-full overflow-hidden bg-background">
  {/* Escritorio: oculto hasta 768px de ancho del contenedor */}
  <aside className="hidden h-full w-60 shrink-0 flex-col gap-1 bg-brand px-4 py-6 @3xl/shell:flex">
    <div className="px-3 pb-7"><Logo {...brand} tone="dark" size="md" /></div>
    {sidebar}
  </aside>

  <div className="flex min-w-0 flex-1 flex-col">
    <div className="hidden shrink-0 @3xl/shell:block">{header}</div>
    {/* Móvil: visible hasta 768px */}
    <header className="shrink-0 bg-brand px-5 pt-[18px] pb-5 @3xl/shell:hidden">...</header>
    <main className="... p-4 @3xl/shell:p-8">{children}</main>
    {tabBar && <div className="shrink-0 @3xl/shell:hidden">{tabBar}</div>}
  </div>
</div>
```

| Decisión | Por qué |
|---|---|
| **Container queries** (`@container/{nombre}`, `@3xl/{nombre}:`) | Responden al ancho del **contenedor**, no de la ventana. En Storybook, un marco de 390px dentro de una ventana de 1500px muestra la versión móvil; con media queries mostraría la de escritorio |
| Contenedor **con nombre** (`/shell`, `/auth`) | Un componente anidado que también usa container queries no confunde su contenedor con el del template |
| Las dos versiones se renderizan y CSS oculta una | El HTML del servidor y el del cliente son iguales: sin errores de hidratación. Detectar el dispositivo con JavaScript (`window.innerWidth`, `useMediaQuery`) no funciona en SSR |
| Corte en `@3xl` (768px) | Tablet vertical o menos = móvil. Se cambia solo si el prototipo define otro corte |

**Historias:** todo template o organism que cambia entre escritorio y móvil tiene una historia `Mobile` con `frame(390, 844)`, además de la de escritorio a 1440. Si un organism tiene formas distintas en cada tamaño (por ejemplo, una tarjeta en fila o en lista), esa diferencia es una **variante** (`layout="inline" | "list"`), y la page móvil la elige.

---

## 8. Trampas conocidas

| Síntoma | Causa | Solución |
|---|---|---|
| La página Docs se congela o muestra "Maximum update depth exceeded"; la historia sola funciona | Un `render` sincroniza el estado con los args mediante `useEffect`, y en Docs varias historias comparten args | `useArgState` (sección 5.1), sin efectos |
| Un control del panel no cambia la vista de un componente controlado | `useState(args.value)` toma el valor solo en el primer render | `useArgState(args.value)` |
| Una historia aparece dentro de un marco dentro de otro marco | Un decorator de tamaño en la meta más otro en la historia: los de la meta envuelven a los de la historia | Decorators de tamaño por historia (sección 5.3) |
| La historia móvil de una page muestra la versión de escritorio | El componente usa media queries (`md:`), que miden la ventana y no el marco | Container queries (sección 7) |
| La captura de una page móvil a 390px de ventana sale recortada | La meta de las pages fuerza un marco de 1440 | Revisar la versión móvil en la historia `Mobile` (marco de 390 dentro de la meta) o en la historia del template |
| El logo SVG no cambia de color sobre fondo de marca | `next/image` renderiza un `<img>`: el SVG no hereda `currentColor` | Archivo aparte en `srcDark` (sección 4.2) |
| `userEvent` no está definido o no espera las interacciones | Se tomó del contexto de `play` en lugar de importarlo | `import { userEvent } from 'storybook/test'` |
| Un clic en un enlace recarga el iframe de Storybook | Un `<a href>` suelto | `next/link` (frontend-guide §14); `@storybook/nextjs-vite` simula el router |
| "Show code" muestra un snippet fijo que no cambia con los controles | `Playground` con `render` y JSX fijo | `Playground` solo con `args` (frontend-guide §14.2) |
| Una imagen de `public/` no carga en Storybook | Falta `staticDirs: ['../public']` en `main.ts` | Ver la configuración en frontend-guide §14.2 |
| Un organism trae el logo y se repite en el template | La cabecera del prototipo incluía el logo | El logo es del template; el organism queda sin él (sección 4.2) |

---

## 9. Verificación antes de entregar

### 9.1 Comandos

```bash
yarn typecheck          # tsc --noEmit
yarn lint
yarn test               # todas las historias como tests en Chromium, incluidos los play
yarn build-storybook    # build estático en storybook-static/
```

Los cuatro tienen que terminar sin errores.

### 9.2 Páginas Docs

`yarn test` no abre las páginas Docs. Este script recorre todas las del build estático y falla si alguna tiene un error de consola o la pantalla de error de Storybook:

```javascript
// scripts/check-docs.mjs — uso: yarn build-storybook && node scripts/check-docs.mjs
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { chromium } from 'playwright'

// Servidor estático mínimo para storybook-static/, sin dependencias
const root = path.resolve('storybook-static')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, r))
const base = `http://localhost:${server.address().port}`

const index = JSON.parse(fs.readFileSync('storybook-static/index.json', 'utf8'))
const docs = Object.values(index.entries).filter((e) => e.type === 'docs')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } })
let errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

let failing = 0
for (const d of docs) {
  errors = []
  await page.goto(`${base}/iframe.html?viewMode=docs&id=${d.id}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  const errorDisplay = (await page.locator('.sb-show-errordisplay').count()) > 0
  if (errors.length || errorDisplay) { failing++; console.log('FAIL', d.id, errors) }
}
console.log(`Docs: ${docs.length}, con errores: ${failing}`)

await browser.close()
server.close()
process.exit(failing ? 1 : 0)
```

> `playwright` ya está instalado como dependencia de desarrollo (lo usa `@vitest/browser-playwright`). El servidor estático es parte del script: no requiere instalar nada más.

### 9.3 Comparación con el prototipo

- **Capturas de cada page** en escritorio (1440×900) y de las historias `Mobile` (390×844), comparadas con la pantalla correspondiente del prototipo: espaciados, tamaños de texto, colores y alineación.
- **Estructura:** en cada page de `app-shell` está activa la opción del menú correcta (`aria-current="page"`), y hay un solo logo visible por pantalla.
- Revisar el **panel a11y** de los componentes nuevos.

---

## 10. Checklist

### Componente nuevo

- [ ] Está en el nivel correcto (sección 3.2) y solo importa niveles inferiores
- [ ] Si es una diferencia de estilo de un componente existente, es una **variante** y no un componente nuevo
- [ ] En archivos de shadcn, solo se agregaron variantes al final del `cva`, bajo un comentario
- [ ] Usa solo tokens: sin hex sueltos
- [ ] Es presentacional: todo llega por props, sin store, services ni `next/navigation` (frontend-guide §14)
- [ ] Enlaces internos con `next/link`; el `href` llega por props
- [ ] Organisms y molecules no incluyen el logo
- [ ] Si cambia entre escritorio y móvil, usa container queries y tiene una historia `Mobile`
- [ ] Historia junto al componente: `title` con su nivel, `componentSource`, `Playground` solo con `args` y una historia por variante relevante
- [ ] Controles con `radio` / `select` / `hidden`; componentes controlados con `useArgState`
- [ ] Textos y datos desde `fixtures/{app}.ts`
- [ ] JSDoc en la meta, en cada historia y en cada prop
- [ ] `play` para las interacciones, con roles y nombres accesibles, verificando los `fn()`
- [ ] Su página Docs abre sin errores (sección 9.2)

### Page nueva

- [ ] Es contenido de `app-shell` (helper `Shell`) con la opción del menú activa, salvo el login (`auth-layout`)
- [ ] Solo compone componentes del sistema de diseño: sin estilos propios
- [ ] `name` numerado en el orden del prototipo
- [ ] Captura comparada con el prototipo en escritorio, y en móvil si el prototipo tiene esa versión

### Entrega

- [ ] `yarn typecheck`, `yarn lint`, `yarn test` y `yarn build-storybook` sin errores
- [ ] `node scripts/check-docs.mjs`: 0 páginas Docs con errores
- [ ] `foundations.mdx` al día con los tokens y templates nuevos
