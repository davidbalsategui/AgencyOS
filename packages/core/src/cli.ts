import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { type Agency, AgencyError, openAgency, type Task } from "./index.ts";

const HELP = `Uso: npm run agency -- <grupo> <acción> [argumentos] [--json]

  project create <nombre> [--id <id>] [--mode eco|standard|premium]
  project list [--all]
  project status <proyecto>
  project update <proyecto> [--name <n>] [--mode <m>] [--status <s>]
  project archive <proyecto>

  task create <proyecto> <título> [--description <d>] [--priority low|medium|high|critical]
              [--agent <agente>] [--depends <tarea>]... [--optional <tarea>]...
  task list [--project <p>] [--agent <a>] [--status <s>] [--open]
  task assign <tarea> <agente>
  task start|wait|review|complete|cancel|reopen <tarea>
  task block|fail <tarea> [--reason <motivo>]
  task depend <tarea> <de-tarea> [--not-required]
  task undepend <tarea> <de-tarea>

  workflow plan <proyecto> [--with <etapa>]... [--skip <etapa>]... [--premium]
  workflow status <proyecto>
  handoff create <tarea> --from <agente> [--to <agente>] --summary <texto>
  handoff list <proyecto> · handoff show <traspaso>
  deliverable check <tarea>
  delivery approve <proyecto> --owner

  review request <proyecto> | --agency [--scope <texto>]
  review list <proyecto> | --agency
  review show <revisión>
  review report <revisión> <archivo>
  review verdict <revisión> APPROVED|CHANGES_REQUIRED|BLOCKED
  correction request <proyecto> --review <id> --summary <texto> [--agent axel] [--file <ruta>]... [--owner]
  correction list <proyecto>

  agents status [<agente>] [--project <p>]
  activity [--project <p>] [--agent <a>] [--origin manual|test|observed] [--limit <n>]`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    with: { type: "string", multiple: true }, skip: { type: "string", multiple: true }, premium: { type: "boolean" },
    from: { type: "string" }, to: { type: "string" }, summary: { type: "string" }, owner: { type: "boolean" },
    agency: { type: "boolean" }, scope: { type: "string" }, review: { type: "string" },
    file: { type: "string", multiple: true },
    id: { type: "string" }, mode: { type: "string" }, name: { type: "string" }, status: { type: "string" },
    all: { type: "boolean" }, description: { type: "string" }, priority: { type: "string" },
    agent: { type: "string" }, depends: { type: "string", multiple: true },
    optional: { type: "string", multiple: true }, "not-required": { type: "boolean" },
    project: { type: "string" }, open: { type: "boolean" }, reason: { type: "string" },
    origin: { type: "string" }, limit: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean" },
  },
});

function arg(index: number, name: string): string {
  const value = positionals[index];
  if (value === undefined) throw new AgencyError(`Falta <${name}>. Usa --help.`);
  return value;
}

function required(value: string | undefined, name: string): string {
  if (value === undefined) throw new AgencyError(`Falta --${name}. Usa --help.`);
  return value;
}

function readInput(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    throw new AgencyError(`No se puede leer "${path}"`);
  }
}

/** La del cliente o, con --agency, las generales: hay que elegir una. */
function reviewTarget(): string | undefined {
  if (values.agency && positionals[2]) throw new AgencyError("Indica un proyecto o --agency, no ambos");
  return values.agency ? undefined : arg(2, "proyecto o --agency");
}

function print(data: unknown, lines: string[]): void {
  if (values.json) console.log(JSON.stringify(data, null, 2));
  else console.log(lines.length ? lines.join("\n") : "(sin resultados)");
}

const taskLine = (t: Task) =>
  `${t.id}  ${t.status.padEnd(9)}  ${t.priority.padEnd(8)}  ${(t.agentId ?? "-").padEnd(5)}  ${t.projectId}  ${t.title}`;

function main(agency: Agency): void {
  const [group, action] = positionals;
  const command = group === "activity" ? "activity" : `${group} ${action}`;
  const showTask = (t: Task) => print(t, [taskLine(t)]);
  const showProject = (p: ReturnType<Agency["getProject"]>) => print(p, [`${p.id}  ${p.status}  ${p.mode}  ${p.name}`]);

  switch (command) {
    case "project create":
      return showProject(agency.createProject({ name: arg(2, "nombre"), id: values.id, mode: values.mode }));
    case "project list": {
      const list = agency.listProjects({ includeArchived: values.all });
      return print(list, list.map((p) => `${p.id}  ${p.status.padEnd(11)}  ${p.mode.padEnd(8)}  ${p.name}`));
    }
    case "project status": {
      const progress = agency.projectProgress(arg(2, "proyecto"));
      const { project, total, percent, byStatus } = progress;
      const counts = Object.entries(byStatus).filter(([, n]) => n).map(([s, n]) => `${s} ${n}`).join(", ");
      return print(progress, [
        `${project.id}  ${project.status}  ${project.mode}  ${project.name}`,
        `Progreso: ${percent}% · ${total} tareas${counts ? ` (${counts})` : ""}`,
      ]);
    }
    case "project update":
      return showProject(agency.updateProject(arg(2, "proyecto"),
        { name: values.name, mode: values.mode, status: values.status }));
    case "project archive":
      return showProject(agency.archiveProject(arg(2, "proyecto")));

    case "task create":
      return showTask(agency.createTask({
        projectId: arg(2, "proyecto"), title: arg(3, "título"), description: values.description,
        priority: values.priority, agentId: values.agent, dependsOn: values.depends,
        optionalDependsOn: values.optional,
      }));
    case "task list": {
      const list = agency.listTasks(
        { projectId: values.project, agentId: values.agent, status: values.status, open: values.open });
      return print(list, list.map(taskLine));
    }
    case "task assign":
      return showTask(agency.assignTask(arg(2, "tarea"), arg(3, "agente")));
    case "task start": return showTask(agency.startTask(arg(2, "tarea")));
    case "task wait": return showTask(agency.waitTask(arg(2, "tarea")));
    case "task review": return showTask(agency.reviewTask(arg(2, "tarea")));
    case "task complete": return showTask(agency.completeTask(arg(2, "tarea")));
    case "task cancel": return showTask(agency.cancelTask(arg(2, "tarea")));
    case "task reopen": return showTask(agency.reopenTask(arg(2, "tarea")));
    case "task block": return showTask(agency.blockTask(arg(2, "tarea"), values.reason));
    case "task fail": return showTask(agency.failTask(arg(2, "tarea"), values.reason));
    case "task depend":
      agency.addDependency(arg(2, "tarea"), arg(3, "de-tarea"), !values["not-required"]);
      return showTask(agency.getTask(arg(2, "tarea")));
    case "task undepend":
      agency.removeDependency(arg(2, "tarea"), arg(3, "de-tarea"));
      return showTask(agency.getTask(arg(2, "tarea")));

    case "workflow plan": {
      const tasks = agency.planWorkflow(arg(2, "proyecto"),
        { include: values.with, skip: values.skip, premium: values.premium });
      return print(tasks, tasks.map(taskLine));
    }
    case "workflow status": {
      const status = agency.workflowStatus(arg(2, "proyecto"));
      return print(status, [
        ...status.tasks.map((t) => `${t.ready ? "*" : " "} ${(t.stage ?? "").padEnd(10)} ${taskLine(t)}`),
        `Correcciones: ${status.correctionCycles}/2${status.awaitingOwnerApproval ? " · PENDIENTE DE APROBACIÓN DEL CEO" : ""}`,
        ...(status.deliveryBlocker ? [`Entrega bloqueada: ${status.deliveryBlocker}`] : []),
      ]);
    }
    case "handoff create":
    case "handoff show": {
      const h = action === "show" ? agency.getHandoff(arg(2, "traspaso")) : agency.createHandoff({
        taskId: arg(2, "tarea"), fromAgent: required(values.from, "from"), toAgent: values.to,
        summary: required(values.summary, "summary"),
      });
      return print(h, [
        `${h.id}  ${h.fromAgent} → ${h.toAgent}  ${h.projectId}/${h.taskId}  ${h.status}`,
        `Objetivo: ${h.objective}`,
        `Resumen: ${h.summary}`,
        `Entradas: ${h.inputFiles.join(", ") || "-"}`,
        `Salidas: ${h.outputFiles.join(", ") || "-"}`,
        `Dependencias: ${h.dependencies.map((d) => d.dependsOnId).join(", ") || "-"}`,
        `Aceptación: ${h.acceptanceCriteria.join(" | ") || "-"}`,
      ]);
    }
    case "handoff list": {
      const list = agency.listHandoffs(arg(2, "proyecto"));
      return print(list, list.map((h) => `${h.id}  ${h.fromAgent} → ${h.toAgent}  ${h.taskId}  ${h.status}  ${h.summary}`));
    }
    case "deliverable check": {
      const checks = agency.checkDeliverables(arg(2, "tarea"));
      if (checks.some((c) => c.problem)) process.exitCode = 1;
      return print(checks, checks.map((c) => c.problem ?? `${c.path} correcto`));
    }
    case "delivery approve":
      if (!values.owner) throw new AgencyError("La aprobación es del propietario: confírmala con --owner");
      return showTask(agency.approveDelivery(arg(2, "proyecto")));

    case "review request":
    case "review show":
    case "review report":
    case "review verdict": {
      const review =
        action === "request" ? agency.requestReview({ projectId: reviewTarget(), scope: values.scope })
        : action === "show" ? agency.getReview(arg(2, "revisión"))
        : action === "report" ? agency.registerReport(arg(2, "revisión"), readInput(arg(3, "archivo")))
        : agency.completeReview(arg(2, "revisión"), arg(3, "veredicto"));
      const folder = review.projectId ? `projects/${review.projectId}/reviews/${review.id}` : `reviews/${review.id}`;
      return print(review, [
        `${review.id}  ${review.scope}  ${review.projectId ?? "AgencyOS"}  ${review.status}  ${review.verdict ?? "-"}  evidencia ${review.evidence}`,
        `Solicitud: ${folder}/request.md`,
        `Informe: ${folder}/report.md`,
      ]);
    }
    case "review list": {
      const list = agency.listReviews(reviewTarget());
      return print(list, list.map((r) => `${r.id}  ${r.status.padEnd(11)}  ${r.verdict ?? "-"}  ${r.createdAt}`));
    }
    case "correction request": {
      const reviewId = required(values.review, "review");
      if (agency.getReview(reviewId).projectId !== arg(2, "proyecto")) {
        throw new AgencyError("La revisión no pertenece a ese proyecto");
      }
      const c = agency.requestCorrection({
        reviewId, summary: required(values.summary, "summary"), agentId: values.agent, files: values.file,
        ownerApproved: values.owner,
      });
      return print(c, [`${c.id}  ciclo ${c.cycle}  tarea ${c.taskId}`]);
    }
    case "correction list": {
      const list = agency.listCorrections(arg(2, "proyecto"));
      return print(list, list.map((c) => `${c.id}  ciclo ${c.cycle}  revisión ${c.reviewId}  tarea ${c.taskId}`));
    }

    case "agents status": {
      const ids = positionals[2] ? [positionals[2]] : agency.listAgents().map((a) => a.id);
      const list = ids.map((id) => agency.agentStatus(id, values.project));
      return print(list, list.map((s) =>
        `${s.agent.name.padEnd(6)} ${s.state.padEnd(9)} ${(s.evidence ?? "-").padEnd(8)} ` +
        `abiertas ${s.assigned}  completadas ${s.completed}  proyecto ${s.activeProjectId ?? "-"}  ` +
        `última ${s.lastActivityAt ?? "-"}`));
    }
    case "activity": {
      const events = agency.listEvents({
        projectId: values.project, agentId: values.agent, origin: values.origin,
        limit: values.limit === undefined ? undefined : Number(values.limit),
      });
      return print(events, events.map((e) =>
        `${e.createdAt}  ${e.origin.padEnd(8)}  ${e.type.padEnd(16)}  ${e.projectId ?? "AgencyOS"}  ${e.agentId ?? "-"}  ${e.message}`));
    }
    default:
      throw new AgencyError(`Comando desconocido: "${positionals.join(" ")}". Usa --help.`);
  }
}

if (values.help || !positionals.length) {
  console.log(HELP);
} else {
  let agency: Agency | undefined;
  try {
    agency = openAgency({ root: process.env.AGENCYOS_HOME || undefined });
    main(agency);
  } catch (error) {
    if (!(error instanceof AgencyError)) throw error;
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  } finally {
    agency?.close();
  }
}
