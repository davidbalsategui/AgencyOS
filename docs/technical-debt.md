# Deuda técnica

Hallazgos no bloqueantes de Orion (detalle en `reviews/core.md` y `reviews/core-reverification.md`).

| ID | Nivel | Pendiente |
| --- | --- | --- |
| M01 | Medio | Una corrección sin cambios en la web se completa igualmente. |
| M02 | Medio | Disponibilidad, traspaso e inicio discrepan al cancelar una etapa. |
| M03 | Medio | Dos agentes pueden sobrescribir la misma web. |
| M04 | Medio (parcial) | Un registro de informe fallido puede dejar el archivo en disco. |
| M05 | Medio | Actividad manual puede seguir figurando como `observed`. |
| M06 | Medio | El plan no entrega todas las entradas declaradas; SEO va tras el frontend. |
| L01 | Bajo | `local-seo` se contradice sobre `copy.md`. |
| L02 | Bajo | Error de contención sin traducir en la CLI. |
| R01 | Medio | La FK de correcciones no exige el mismo proyecto que la revisión. |
| R02 | Medio | `--owner` y la aprobación no verifican identidad; revisar antes de exponer mutaciones. |
| R03 | Medio | El mínimo de entregable no acredita build, accesibilidad ni licencias. |
| R04 | Bajo | Cambiar el modo tras planificar deja un plan incoherente. |
| R05 | Medio | Un informe importado puede ser de otro cliente. |
| T07-1 | Medio | `npm audit` en la plantilla: 4 avisos moderados transitivos (`svgo`/`css-what`, solo compilación). |
| T09-1 | Medio | `website review` devuelve una solicitud abierta aunque el contenido haya cambiado; hay que cerrarla (`BLOCKED`) y pedir otra con `agency review request`. |

Antes del primer flujo real se recomienda resolver M01–M04 y M06.
