# AgencyOS

Agencia local para crear webs comerciales. Instrucciones en `CLAUDE.md`, guía en `GUIA.md`, estado en `docs/progress.md`.

## Arranque

Requiere Node.js 24 LTS o superior, npm y Git.

```
npm install
npm run check
```

## CLI

Desde la raíz, sin instalación global. Los valores con espacios van entre comillas.

```
npm run agency -- --help
npm run agency -- project create "Panadería Río" --mode eco
npm run agency -- project list [--all]
npm run agency -- project status panaderia-rio
npm run agency -- project update panaderia-rio --status planning
npm run agency -- project archive panaderia-rio
npm run agency -- task create panaderia-rio "Diseño" --agent luna --priority high
npm run agency -- task create panaderia-rio "Maquetar" --depends <tarea> [--optional <tarea>]
npm run agency -- task assign <tarea> axel
npm run agency -- task start <tarea>
npm run agency -- task complete <tarea>
npm run agency -- task wait|review|cancel|reopen <tarea>
npm run agency -- task block|fail <tarea> --reason "motivo"
npm run agency -- task depend|undepend <tarea> <de-tarea>
npm run agency -- task list [--project <p>] [--agent <a>] [--status <s>] [--open]
npm run agency -- agents status [<agente>] [--project <p>]
npm run agency -- activity [--project <p>] [--agent <a>] [--origin manual|test|observed] [--limit 50]
```

`--json` devuelve la salida estructurada. `AGENCYOS_HOME` cambia la carpeta donde se guardan `data/` y `projects/` (por ejemplo, para hacer pruebas).

## Núcleo (`@agencyos/core`)

`openAgency()` expone proyectos, tareas, agentes, eventos, revisiones y entregables.

- SQLite (`node:sqlite`) en `data/agencyos.db` es la fuente de verdad de estados y eventos, con migraciones por `PRAGMA user_version`.
- `projects/<id>/` es la fuente de verdad de los entregables: `brief.md`, `strategy.md`, `design.md`, `copy.md`, `seo.md`, `review.md`, `delivery.md`, `website/`. Se crean bajo demanda.
- El estado de un agente se deriva de lo registrado; `working` no prueba que Claude se esté ejecutando (`evidence: declared`).
- Las revisiones (`requestReview`, `completeReview`) solo registran datos: no ejecutan Codex.
- No guardes credenciales ni conversaciones en títulos, descripciones o motivos: se persisten tal cual.

## Estructura

- `apps/*`: aplicaciones (aún vacío).
- `packages/*`: código compartido (`@agencyos/core`).
- `projects/`, `reviews/`, `data/`: privados, fuera de Git.
