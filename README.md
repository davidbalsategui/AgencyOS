# AgencyOS

Agencia local para crear webs comerciales: un núcleo de tareas sobre SQLite, ocho agentes con sus skills,
un panel web con oficina virtual en pixel art y un generador de webs Astro.

Guía de uso: [docs/QUICKSTART.md](docs/QUICKSTART.md). Estado: [docs/FINAL-STATUS.md](docs/FINAL-STATUS.md).
Instrucciones para agentes en `CLAUDE.md`.

## Arranque

Requiere Node.js 24 LTS o superior, npm y Git.

```
npm ci
npm run check       # tipos y pruebas
npm run build       # panel
npm run start       # panel en http://localhost:3000
```

En Windows, `powershell -File scripts\start.ps1` hace lo anterior. `npm run dev` arranca el panel en desarrollo.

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

## Coordinación y flujo web

```
npm run agency -- workflow plan <p> [--with backend] [--skip seo] [--premium]
npm run agency -- workflow status <p>
npm run agency -- handoff create <tarea> --from nova [--to luna] --summary "resumen"
npm run agency -- handoff list <p>
npm run agency -- handoff show <traspaso>
npm run agency -- deliverable check <tarea>
npm run agency -- delivery approve <p> --owner
npm run agency -- review request <p>
npm run agency -- review request --agency --scope "Fase 05"
npm run agency -- review list <p>|--agency
npm run agency -- review show <revisión>
npm run agency -- review report <revisión> <archivo>
npm run agency -- review verdict <revisión> APPROVED|CHANGES_REQUIRED|BLOCKED
npm run agency -- correction request <p> --review <revisión> --summary "qué corregir" [--agent leo] [--file copy.md] [--owner]
npm run agency -- correction list <p>
```

Etapas: brief (Atlas) → estrategia (Nova) → diseño (Luna) → copy (Leo) → SEO (Sage) → frontend (Axel) → backend (Kai, solo con `--with backend`) → revisión (Orion) → correcciones → entrega.

| Modo | Etapas por defecto |
| --- | --- |
| eco | brief, copy, frontend, revisión, entrega |
| standard | todas menos backend |
| premium | como standard, con más criterios y entregables más completos; exige `--premium` |

La revisión y la entrega no se pueden omitir. Al omitir otra etapa, sus dependencias se enlazan con las anteriores y su archivo solo se usa si ya existe.

Una tarea no se inicia sin sus archivos de entrada, ni mientras otro agente tenga en curso una que escriba los
mismos archivos. Una corrección no puede completarse sin cambiar nada: si no procede, cancélala y pide otra
revisión.

Recorrido: `project create` → `workflow plan` → por cada tarea lista (`*` en `workflow status`): `handoff create`, `task start`, escribir el entregable, `task complete` → `review request`, informe y veredicto → correcciones si hacen falta → `task review` en la entrega → `delivery approve --owner`. Nada se publica ni se ejecuta automáticamente.

### Protocolo de traspaso

- La tarea (SQLite) guarda objetivo, dependencias, archivos de entrada y salida, criterios y estado.
- El traspaso añade solo remitente, destinatario y un resumen de 400 caracteres como máximo; al consultarlo se compone `projectId, taskId, fromAgent, toAgent, objective, inputFiles, outputFiles, dependencies, acceptanceCriteria, summary, status`.
- Requiere dependencias completadas y entradas presentes. El destinatario lee solo `inputFiles`.
- `task complete` exige que las salidas existan: Markdown con título y 40 caracteres de contenido (200 en premium); `website/` con página de inicio.

### Revisiones y correcciones

- `review request` escribe `request.md` para Codex en `projects/<id>/reviews/<r>/` (cliente) o `reviews/<r>/` (AgencyOS). No ejecuta Codex.
- El veredicto exige un informe registrado; `projects/<id>/review.md` es copia del último.
- Cada revisión `CHANGES_REQUIRED` abre como máximo un ciclo; tras dos, solo el propietario puede autorizar otro (`--owner`).
- Una aprobación vale solo para el contenido revisado: si cambia `brief`, `strategy`, `design`, `copy`, `seo` o `website/`, solicita otra revisión. Solo se excluyen las carpetas `website/node_modules/`, `website/dist/` y `website/.astro/`.
- Ninguna revisión puede quedar abierta al iniciar o cerrar la entrega. Para descartar una obsoleta, registra su informe, emite `BLOCKED` y solicita otra.
- `review.md` y `reviews/` solo se escriben al registrar informes, y su alteración se detecta.
- La entrega queda bloqueada sin una aprobación vigente, sin portada, con revisiones pendientes o con correcciones abiertas.

## Núcleo (`@agencyos/core`)

`openAgency()` expone proyectos, tareas, agentes, eventos, revisiones y entregables.

- SQLite (`node:sqlite`) en `data/agencyos.db` es la fuente de verdad de estados y eventos, con migraciones por `PRAGMA user_version`.
- `projects/<id>/` es la fuente de verdad de los entregables: `brief.md`, `strategy.md`, `design.md`, `copy.md`, `seo.md`, `review.md`, `delivery.md`, `website/`. Se crean bajo demanda.
- El estado de un agente se deriva de lo registrado; `working` no prueba que Claude se esté ejecutando (`evidence: declared`).
- `writeDeliverable` no deja sobrescribir la salida de otro agente sin `overwrite`.
- No guardes credenciales ni conversaciones en títulos, descripciones o motivos: se persisten tal cual.

## Estructura

- `apps/dashboard/`: panel Next.js y oficina PixiJS.
- `packages/core`, `shared`, `website`, `monitor`: núcleo, registros, generador y hooks.
- `templates/business-base/`: plantilla Astro (instalación propia).
- `.claude/`: agentes y skills.
- `projects/`, `reviews/`, `data/`: privados, fuera de Git.

## Plantilla de negocio

`templates/business-base/` es la base Astro para las webs de clientes, con tres direcciones visuales (Editorial, Modern y Warm). Instalación, personalización y comprobaciones en su [README](templates/business-base/README.md).

    npm install --prefix templates/business-base
    npm run build --prefix templates/business-base
    npm run preview --prefix templates/business-base

## Crear la web de un cliente

En Claude Code, desde la raíz del repositorio (invocación solo manual):

    /create-website Fisioterapia en Bilbao, "Nombre". Objetivo: pedir cita. Servicios: ... Contacto: ...
    /create-website Modo STANDARD, estilo warm, color #0a5c55, fotos en C:\ruta\fotos. <datos del negocio>
    /create-website resume <proyecto>

Lo que no necesita IA también se ejecuta a mano:

    npm run website -- create --intake encargo.json
    npm run website -- check <proyecto>    # npm ci, compilación, enlaces, metadatos, relleno y datos no aportados
    npm run website -- review <proyecto>   # solicitud para Orion; no aprueba ni publica

`encargo.json` mínimo: `{"name":"…","sector":"…","objective":"…","services":[{"name":"…"}],"contact":{"email":"…"}}`. Resto de campos en `.claude/skills/create-website/SKILL.md`.
Las direcciones visuales se leen de `templates/business-base/src/config/directions.ts`; una nueva se añade allí, en el tipo `Direction` y en `styles/directions.css`.

## Arquitectura

Claude Code → hooks locales (opcionales) → `@agencyos/monitor` → SQLite (`data/agencyos.db`) ← `@agencyos/core`
← panel Next.js (solo servidor) → oficina PixiJS en el navegador. El panel se actualiza por SSE y no llama a
ningún modelo.

## Agentes y skills

Atlas, Nova, Luna, Leo, Axel, Kai, Sage (Claude) y Orion (Codex, externo). Registros en
`packages/shared/agents.json` y `skills.json`; definiciones en `.claude/`.

## Panel y oficina

Solo escucha en 127.0.0.1 y rechaza otros Host y orígenes. No ejecuta comandos. La oficina permite ampliar,
desplazar, pantalla completa y consultar cada agente; respeta el movimiento reducido y se pausa en segundo plano.

## Hooks (opcionales)

`npm run hooks -- status | print | install | uninstall`. Escriben solo en `.claude/settings.local.json`
del proyecto y conservan el resto de ajustes. No guardan prompts, rutas ni contenido; las observaciones se
purgan a los 30 días.

## Codex

La revisión es externa y manual: se solicita en el panel o CLI y el propietario registra informe y veredicto.

## Pruebas

```
npm run check
npm run build && npm run test:e2e
node scripts/audit-site.mjs http://localhost:3000 reviews/captures/panel / /oficina /tareas
```

Las pruebas de navegador usan Microsoft Edge instalado (`BROWSER_CHANNEL=chrome` para Chrome). En Git Bash,
antepón `MSYS_NO_PATHCONV=1` a `audit-site.mjs`.

## Problemas

Consulta el final de [docs/QUICKSTART.md](docs/QUICKSTART.md) y [docs/technical-debt.md](docs/technical-debt.md).
