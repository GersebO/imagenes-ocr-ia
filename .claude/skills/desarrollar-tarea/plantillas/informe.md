# Informe — <ID> — <Título>

Estado final: LISTA PARA REVISIÓN | BLOQUEADA
Rama: `feature/<ID>-slug`
Plan: `docs/tareas/<ID>/plan.md` (versión N, aprobado <fecha>)

## Resumen
<Qué se hizo, 3-5 líneas.>

## Criterios de aceptación
| ID | Resultado | Evidencia |
|---|---|---|
| CA-1 | ✅ / ❌ | prueba + comando |

## Commits
- `<hash>` <mensaje>

## Archivos modificados
| Capa | Archivo | Acción |
|---|---|---|
| BD | `migrations/NNN_x.sql` | nuevo |

## Verificación ejecutada
| Comando | Proyecto | Resultado |
|---|---|---|
| `node scripts/check-standards.mjs` | raíz | 0 errores, N avisos |
| `yarn typecheck` | api | OK |
| `yarn test` | api | 42 pasan, 0 fallan |

## Revisión independiente
<Veredicto del revisor tal cual, con hallazgos y cómo se resolvió cada uno.>

## Desviaciones del plan
- ... (o "ninguna")

## Pruebas existentes modificadas
- ... con justificación (o "ninguna")

## Pendientes y riesgos para quien integra
- Migración `NNN_x.sql` debe aplicarse con `yarn db:migrate` en cada ambiente antes del deploy de la API.
- ...

## Decisiones que necesita tomar el usuario
- ...
