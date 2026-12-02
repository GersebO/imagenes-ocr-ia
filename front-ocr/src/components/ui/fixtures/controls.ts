// Ayudas para declarar controles. Solo para historias.
/** Control de selección con todas las opciones de una variante. */
export const select = <T extends string>(options: readonly T[]) => ({ control: 'select' as const, options })

/** Control de opciones visibles (pocas opciones). */
export const radio = <T extends string>(options: readonly T[]) => ({ control: 'inline-radio' as const, options })

/** Oculta una prop que no se edita desde el panel (íconos, nodos React). */
export const hidden = { control: false as const }
