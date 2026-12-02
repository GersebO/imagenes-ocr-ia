# Checklist — Sistema de diseño y Storybook (frontend-guide §14 · storybook-guide 1.0)

`[AUTO]` = lo verifica `scripts/check-standards.mjs`. `[REVISIÓN]` = agente revisor o persona.

## Componente
- [REVISIÓN] Nivel correcto (variante / atom / molecule / organism / template) y solo importa niveles inferiores
- [REVISIÓN] Diferencia de estilo de algo existente → variante, no componente nuevo
- [REVISIÓN] Archivos de shadcn: solo variantes agregadas al final del `cva`, bajo un comentario; nada reescrito
- [AUTO] Presentacional: sin store, services, `utils/api` ni `next/navigation` (FE003)
- [AUTO] Sin colores hex sueltos (FE007, aviso)
- [AUTO] Organisms y molecules sin logo (FE008)
- [AUTO] Container queries en lugar de media queries (FE009, aviso)
- [AUTO] Enlaces con `next/link` (FE005)
- [REVISIÓN] Atom propio con `cva`, `data-slot` y `cn()`
- [REVISIÓN] JSDoc en cada prop

## Historia
- [AUTO] Existe `{component}.stories.tsx` al lado (FE004, aviso)
- [REVISIÓN] `title: '{Nivel}/{Componente}'`, `componentSource`, `Playground` solo con `args`
- [REVISIÓN] Una historia por variante relevante; JSDoc en meta e historias
- [REVISIÓN] Controles con `radio` / `select` / `hidden`; controlados con `useArgState` (sin `useState(args.x)` ni `useEffect`)
- [REVISIÓN] Textos desde `fixtures/{app}.ts`
- [REVISIÓN] Decorators de tamaño por historia; historia `Mobile` si es adaptativo

## Tests
- [REVISIÓN] `play` con imports de `storybook/test`, búsqueda por rol/nombre accesible, `await` en todo, verificación de `fn()`

## Entrega
- [REVISIÓN] `yarn typecheck`, `yarn lint`, `yarn test`, `yarn build-storybook` sin errores
- [REVISIÓN] `node scripts/check-docs.mjs`: 0 páginas Docs con errores (si existe)
- [REVISIÓN] `foundations.mdx` al día si hay tokens o templates nuevos
