---
name: componente-ui
description: Crea o modifica componentes del sistema de diseño (src/components/ui) con atomic design, shadcn/ui, tokens de Tailwind v4 e historias de Storybook con tests play, según frontend-guide §14 y storybook-guide 1.0. Úsalo para cualquier componente visual, variante, template o page de prototipo.
---

# Sistema de diseño (ui + Storybook)

Referencias: `docs/guias/frontend-guide.md` §14 (reglas y configuración) y `docs/guias/storybook-guide.md` (método, patrones, trampas). Ante contradicción, manda frontend-guide.

## 1. Decide el nivel (storybook-guide §3.2)
1. ¿Es un componente de shadcn con otro estilo? → **variante** en el archivo de shadcn.
2. ¿Pieza mínima que shadcn no tiene? → **atom** propio.
3. ¿Pocos atoms con una sola función? → **molecule**.
4. ¿Sección de pantalla con título, varias partes o lista? → **organism**.
5. ¿Estructura de pantalla sin contenido? → **template** (solo `app-shell` y `auth-layout` como templates de página).

Antes de crear algo nuevo, busca si ya existe: dos piezas iguales con distinto estilo son **un componente con dos variantes**.

## 2. Reglas del componente
- **Archivos de shadcn intocables:** solo agregar variantes al final del `cva`, bajo un comentario que las agrupe. Nunca reescribirlos.
- **Presentacional:** todo por props (datos, `value`/`onChange`, `onSubmit`). Sin store, services, `utils/api` ni `next/navigation`. Solo estado de interfaz (popover abierto, pestaña activa). No valida ni envía formularios.
- **Atom propio** con el formato de shadcn: `cva`, `data-slot`, `className` con `cn()` de `@/lib/utils`.
- **Solo tokens** de `globals.css`: sin colores hex sueltos.
- **Enlaces** con `next/link`; el `href` llega por props.
- **Logo** solo en templates de página (recibe `brand`); nunca en organisms ni molecules.
- **Adaptativo** con container queries con nombre (`@container/shell`, `@3xl/shell:`), no media queries. Corte en `@3xl` (768px).
- **JSDoc** en cada prop.
- Solo importa niveles inferiores.

## 3. Historia al lado (`{component}.stories.tsx`) — storybook-guide §5
- `title: '{Nivel}/{Componente}'` (PascalCase), `component`, `parameters: { componentSource }`.
- `Playground` **solo con `args`** (sin `render` con JSX fijo).
- Una historia por variante relevante; JSDoc en la meta y en cada historia.
- Controles: `radio([...])` (2-4 opciones), `select([...])`, `hidden` (nodos React/íconos) desde `fixtures/controls.ts`.
- Componentes controlados: `render` en la **meta** con `function Render(args)` y `useArgState(args.x)`. Nunca `useState(args.x)` ni `useEffect` para sincronizar.
- Callbacks con `fn()`; cada callback actualiza el estado **y** llama al `fn()`.
- Textos y datos desde `fixtures/{app}.ts`.
- Decorators de tamaño en cada historia, no en la meta. Si cambia entre escritorio y móvil: historia `Mobile` con `frame(390, 844)`.
- Templates: historias como wireframe con `Slot` (§5.3).

## 4. Tests con `play` (storybook-guide §6)
- `import { expect, fn, userEvent } from 'storybook/test'`.
- Buscar por rol y nombre accesible (`getByRole`, `getByLabelText`).
- `await` en cada `expect` y `userEvent`.
- Verificar callbacks: `await expect(args.onSubmit).toHaveBeenCalled()`.
- Un `play` por comportamiento relevante (interacción, deshabilitado, enlaces con `toHaveAttribute('href', ...)`).

## 5. Orden de construcción
`tokens → atoms → molecules → organisms → templates → pages`. Cada componente con historia y tests en verde antes de pasar al siguiente nivel. Si una page del prototipo no se puede armar con lo construido, falta un componente o variante: no se tapa con markup suelto.

## 6. Verificación (storybook-guide §9)
`yarn typecheck` · `yarn lint` · `yarn test` · `yarn build-storybook` · `node scripts/check-docs.mjs` (0 páginas Docs con errores, si el proyecto tiene el script) · `node scripts/check-standards.mjs`.

Revisa las trampas conocidas de storybook-guide §8 si algo se comporta raro.
