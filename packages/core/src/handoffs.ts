import { findAgent } from "./agents.ts";
import { all, type Context, newId, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { assertDeliverables } from "./deliverables.ts";
import { assertOpen, getProject } from "./projects.ts";
import { assign, getTask, listDependencies, missingDependencies } from "./tasks.ts";
import { AgencyError, assertId, type Handoff, text } from "./types.ts";

interface Row {
  id: string;
  taskId: string;
  fromAgent: string;
  toAgent: string;
  summary: string;
  createdAt: string;
}

const SELECT = `SELECT id, task_id AS taskId, from_agent AS fromAgent, to_agent AS toAgent, summary,
  created_at AS createdAt FROM handoffs`;

// Objetivo, archivos, dependencias y estado se leen de la tarea: no se copian.
function expand(ctx: Context, row: Row): Handoff {
  const task = getTask(ctx, row.taskId);
  return {
    ...row,
    projectId: task.projectId,
    objective: task.description || task.title,
    inputFiles: task.inputFiles,
    outputFiles: task.outputFiles,
    dependencies: listDependencies(ctx, task.id),
    acceptanceCriteria: task.acceptanceCriteria,
    status: task.status,
  };
}

export function getHandoff(ctx: Context, id: string): Handoff {
  const row = one<Row>(ctx, `${SELECT} WHERE id = ?`, assertId(id, "Traspaso"));
  if (!row) throw new AgencyError(`No existe el traspaso "${id}"`);
  return expand(ctx, row);
}

export function listHandoffs(ctx: Context, projectId: string): Handoff[] {
  return all<Row>(ctx, `${SELECT} WHERE project_id = ? ORDER BY rowid`, getProject(ctx, projectId).id)
    .map((row) => expand(ctx, row));
}

/** Entrega una tarea a otro agente cuando sus dependencias y archivos de entrada están listos. */
export function createHandoff(
  ctx: Context, input: { taskId: string; fromAgent: string; toAgent?: string; summary: string },
): Handoff {
  const from = findAgent(input.fromAgent).id;
  const summary = text(input.summary, "El resumen", 400);
  return transaction(ctx.db, () => {
    let task = getTask(ctx, input.taskId);
    const project = assertOpen(ctx, task.projectId);
    const target = input.toAgent ?? task.agentId;
    if (!target) throw new AgencyError("La tarea no tiene agente: indica el destinatario");
    const to = findAgent(target).id;
    if (from === to) throw new AgencyError("El traspaso necesita dos agentes distintos");
    if (task.status === "completed" || task.status === "cancelled") {
      throw new AgencyError(`No se puede traspasar una tarea ${task.status}`);
    }
    if (task.status === "blocked" || task.status === "failed") {
      throw new AgencyError(`La tarea está ${task.status === "blocked" ? "bloqueada" : "fallida"}: reábrela antes de traspasarla`);
    }
    const missing = missingDependencies(ctx, task.id);
    if (missing.length) throw new AgencyError(`Faltan dependencias por completar: ${missing.join(", ")}`);
    assertDeliverables(ctx, project.id, task.inputFiles, project.mode);
    if (to !== task.agentId || task.status === "pending") task = assign(ctx, task.id, to);

    const id = newId("h");
    run(ctx, "INSERT INTO handoffs VALUES (?, ?, ?, ?, ?, ?, ?)", id, project.id, task.id, from, to, summary, now());
    recordEvent(ctx, {
      projectId: project.id, taskId: task.id, agentId: to, type: "handoff_created",
      message: `Traspaso ${from} → ${to}: ${task.title}`,
    });
    return getHandoff(ctx, id);
  });
}
