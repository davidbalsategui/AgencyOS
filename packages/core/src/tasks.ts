import { findAgent } from "./agents.ts";
import { all, type Context, newId, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { assertDeliverables, normalizePath } from "./deliverables.ts";
import { approvalProblem, contentHash, pathsHash } from "./evidence.ts";
import { assertOpen, getProject } from "./projects.ts";
import { TASK_COLUMNS, toTask } from "./rows.ts";
import {
  AgencyError, assertId, type Dependency, type EventType, oneOf, PRIORITIES, type Task, type TaskStatus,
  TASK_STATUSES, text,
} from "./types.ts";

const TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  pending: ["assigned", "blocked", "cancelled"],
  assigned: ["working", "blocked", "cancelled"],
  working: ["waiting", "reviewing", "completed", "blocked", "failed", "cancelled"],
  waiting: ["working", "blocked", "failed", "cancelled"],
  reviewing: ["working", "completed", "blocked", "failed", "cancelled"],
  blocked: ["pending", "assigned", "cancelled"],
  failed: ["pending", "assigned", "cancelled"],
  completed: [],
  cancelled: [],
};

const EVENTS: Partial<Record<TaskStatus, [EventType, string]>> = {
  assigned: ["task_assigned", "Tarea asignada"],
  working: ["task_started", "Tarea iniciada"],
  waiting: ["task_waiting", "Tarea en espera"],
  reviewing: ["task_reviewing", "Tarea en revisión"],
  completed: ["task_completed", "Tarea completada"],
  failed: ["task_failed", "Tarea fallida"],
  blocked: ["task_blocked", "Tarea bloqueada"],
  cancelled: ["task_cancelled", "Tarea cancelada"],
};

// Solo se cambian dependencias antes de que la tarea empiece.
const EDITABLE: TaskStatus[] = ["pending", "assigned", "blocked", "failed"];

const SELECT = `SELECT ${TASK_COLUMNS} FROM tasks t`;

export function getTask(ctx: Context, id: string): Task {
  const row = one<Record<string, unknown>>(ctx, `${SELECT} WHERE t.id = ?`, assertId(id, "Tarea"));
  if (!row) throw new AgencyError(`No existe la tarea "${id}"`);
  return toTask(row);
}

export interface TaskFilter {
  projectId?: string;
  agentId?: string;
  status?: string;
  /** Todo lo que no está completado ni cancelado. */
  open?: boolean;
}

/** Ordenadas por prioridad y antigüedad. Las de proyectos archivados solo salen si se pide ese proyecto. */
export function listTasks(ctx: Context, filter: TaskFilter = {}): Task[] {
  const where: string[] = [];
  const params: string[] = [];
  const add = (sql: string, value: string) => (where.push(sql), params.push(value));

  if (filter.projectId) add("t.project_id = ?", getProject(ctx, filter.projectId).id);
  else where.push("t.project_id IN (SELECT id FROM projects WHERE status <> 'archived')");
  if (filter.agentId) add("t.agent_id = ?", findAgent(filter.agentId).id);
  if (filter.status) add("t.status = ?", oneOf(filter.status, TASK_STATUSES, "Estado"));
  if (filter.open) where.push("t.status NOT IN ('completed','cancelled')");

  return all<Record<string, unknown>>(ctx, `${SELECT} WHERE ${where.join(" AND ")}
    ORDER BY CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
    t.created_at, t.rowid`, ...params).map(toTask);
}

export function listDependencies(ctx: Context, taskId: string): Dependency[] {
  getTask(ctx, taskId);
  return all<{ taskId: string; dependsOnId: string; required: number }>(ctx,
    `SELECT task_id AS taskId, depends_on_id AS dependsOnId, required FROM task_dependencies
     WHERE task_id = ? ORDER BY rowid`, taskId)
    .map((d) => ({ ...d, required: d.required === 1 }));
}

export const missingDependencies = (ctx: Context, taskId: string): string[] =>
  all<{ id: string }>(ctx,
    `SELECT t.id FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_id
     WHERE d.task_id = ? AND d.required = 1 AND t.status <> 'completed'`, taskId).map((m) => m.id);

function insertDependency(ctx: Context, task: Task, dependsOnId: string, required: boolean): void {
  const target = getTask(ctx, dependsOnId);
  if (target.projectId !== task.projectId) throw new AgencyError("Las dependencias deben ser del mismo proyecto");
  if (target.id === task.id) throw new AgencyError("Una tarea no puede depender de sí misma");
  if (one(ctx, "SELECT 1 FROM task_dependencies WHERE task_id = ? AND depends_on_id = ?", task.id, target.id)) {
    throw new AgencyError(`La dependencia ${task.id} → ${target.id} ya existe`);
  }
  const cycle = one(ctx,
    `WITH RECURSIVE chain(id) AS (
       SELECT ? UNION SELECT d.depends_on_id FROM task_dependencies d JOIN chain ON d.task_id = chain.id
     ) SELECT 1 FROM chain WHERE id = ?`, target.id, task.id);
  if (cycle) throw new AgencyError(`Dependencia circular entre ${task.id} y ${target.id}`);
  run(ctx, "INSERT INTO task_dependencies VALUES (?, ?, ?, ?)", task.projectId, task.id, target.id, Number(required));
}

function editableTask(ctx: Context, taskId: string): Task {
  const task = getTask(ctx, taskId);
  assertOpen(ctx, task.projectId);
  if (!EDITABLE.includes(task.status)) {
    throw new AgencyError(`No se pueden cambiar las dependencias de una tarea ${task.status}`);
  }
  return task;
}

export function addDependency(ctx: Context, taskId: string, dependsOnId: string, required = true): void {
  transaction(ctx.db, () => insertDependency(ctx, editableTask(ctx, taskId), dependsOnId, required));
}

export function removeDependency(ctx: Context, taskId: string, dependsOnId: string): void {
  transaction(ctx.db, () => {
    const task = editableTask(ctx, taskId);
    run(ctx, "DELETE FROM task_dependencies WHERE task_id = ? AND depends_on_id = ?", task.id, dependsOnId);
  });
}

export interface NewTask {
  projectId: string;
  title: string;
  /** Objetivo de la tarea. */
  description?: string;
  priority?: string;
  agentId?: string;
  dependsOn?: string[];
  optionalDependsOn?: string[];
  stage?: Task["stage"];
  inputFiles?: string[];
  outputFiles?: string[];
  acceptanceCriteria?: string[];
}

export const createTask = (ctx: Context, input: NewTask): Task => transaction(ctx.db, () => insertTask(ctx, input));

/** Debe llamarse dentro de una transacción. */
export function insertTask(ctx: Context, input: NewTask): Task {
  const title = text(input.title, "El título", 200);
  const description = input.description ? text(input.description, "La descripción", 2000) : "";
  const priority = oneOf(input.priority ?? "medium", PRIORITIES, "Prioridad");
  const project = assertOpen(ctx, input.projectId);
  const paths = (list: string[] = []) => JSON.stringify(list.map((p) => normalizePath(ctx.root, project.id, p)));
  const criteria = (input.acceptanceCriteria ?? []).map((c) => text(c, "El criterio", 300));
  const id = newId("t");
  const at = now();
  run(ctx,
    `INSERT INTO tasks (id, project_id, title, description, status, priority, created_at, updated_at,
       stage, input_files, output_files, acceptance_criteria)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`,
    id, project.id, title, description, priority, at, at,
    input.stage ?? null, paths(input.inputFiles), paths(input.outputFiles), JSON.stringify(criteria));
  recordEvent(ctx, { projectId: project.id, taskId: id, type: "task_created", message: `Tarea creada: ${title}` });
  const task = getTask(ctx, id);
  for (const dependency of input.dependsOn ?? []) insertDependency(ctx, task, dependency, true);
  for (const dependency of input.optionalDependsOn ?? []) insertDependency(ctx, task, dependency, false);
  if (input.agentId) apply(ctx, task, "assigned", findAgent(input.agentId).id);
  return getTask(ctx, id);
}

/** Escribe el nuevo estado y su evento. Debe llamarse dentro de una transacción. */
function apply(
  ctx: Context, task: Task, status: TaskStatus, agentId: string | null, note?: string, override?: [EventType, string],
): void {
  const at = now();
  run(ctx, "UPDATE tasks SET status = ?, agent_id = ?, updated_at = ?, started_at = ?, completed_at = ? WHERE id = ?",
    status, agentId, at,
    status === "working" ? (task.startedAt ?? at) : task.startedAt,
    status === "completed" ? at : null,
    task.id);
  const event = override ?? EVENTS[status];
  if (event) {
    const [type, label] = event;
    recordEvent(ctx, {
      projectId: task.projectId, taskId: task.id, agentId, type,
      message: note ? `${label}: ${note}` : `${label}: ${task.title}`,
    });
  }
}

/** Debe llamarse dentro de una transacción. Reasignar al mismo agente no hace nada. */
export function assign(ctx: Context, taskId: string, agentId: string): Task {
  const agent = findAgent(agentId);
  const task = getTask(ctx, taskId);
  assertOpen(ctx, task.projectId);
  if (task.status === "assigned" && task.agentId === agent.id) return task;
  // Reasignar una tarea ya asignada es válido; una en curso, no.
  if (task.status !== "assigned" && !TRANSITIONS[task.status].includes("assigned")) {
    throw new AgencyError(`No se puede asignar una tarea ${task.status}`);
  }
  apply(ctx, task, "assigned", agent.id);
  return getTask(ctx, taskId);
}

export const assignTask = (ctx: Context, taskId: string, agentId: string): Task =>
  transaction(ctx.db, () => assign(ctx, taskId, agentId));

/** Motivo por el que la entrega no puede avanzar, o null. */
export function deliveryBlocker(ctx: Context, projectId: string): string | null {
  const problem = approvalProblem(ctx, projectId);
  if (problem) return problem;
  const open = one(ctx,
    "SELECT 1 FROM tasks WHERE project_id = ? AND stage = 'correction' AND status NOT IN ('completed','cancelled')",
    projectId);
  return open ? "hay correcciones abiertas" : null;
}

function assertGates(ctx: Context, task: Task, status: TaskStatus): void {
  if (status === "working") {
    const missing = missingDependencies(ctx, task.id);
    if (missing.length) throw new AgencyError(`Faltan dependencias por completar: ${missing.join(", ")}`);
  }
  if (task.stage === "delivery" && (status === "working" || status === "completed")) {
    const blocker = deliveryBlocker(ctx, task.projectId);
    if (blocker) throw new AgencyError(`La entrega no puede avanzar: ${blocker}`);
  }
  if (status === "working") {
    assertDeliverables(ctx, task.projectId, task.inputFiles, getProject(ctx, task.projectId).mode);
    assertNoOtherWriter(ctx, task);
  }
  if (status !== "completed") return;
  if (task.stage === "review") {
    const done = one(ctx, "SELECT 1 FROM reviews WHERE project_id = ? AND status = 'completed' AND content_hash = ?",
      task.projectId, contentHash(ctx.root, task.projectId));
    if (!done) throw new AgencyError("No hay ninguna revisión con veredicto registrado sobre el contenido actual");
  }
  assertDeliverables(ctx, task.projectId, task.outputFiles, getProject(ctx, task.projectId).mode);
  if (task.stage === "correction") assertChanged(ctx, task);
}

/** Dos agentes no pueden tener en curso tareas que escriben los mismos archivos. */
function assertNoOtherWriter(ctx: Context, task: Task): void {
  const overlaps = (a: string, b: string) => a === b || (a.endsWith("/") && b.startsWith(a)) || (b.endsWith("/") && a.startsWith(b));
  const busy = listTasks(ctx, { projectId: task.projectId, status: "working" }).find((other) =>
    other.id !== task.id && other.agentId !== task.agentId &&
    other.outputFiles.some((path) => task.outputFiles.some((mine) => overlaps(path, mine))));
  if (busy) throw new AgencyError(`${busy.agentId} ya está escribiendo esos archivos en "${busy.title}": termina antes esa tarea`);
}

function assertChanged(ctx: Context, task: Task): void {
  const row = one<{ baseline: string | null }>(ctx, "SELECT baseline_hash AS baseline FROM corrections WHERE task_id = ?", task.id);
  if (row?.baseline && row.baseline === pathsHash(ctx.root, task.projectId, task.outputFiles)) {
    throw new AgencyError("La corrección no ha cambiado ningún archivo: corrige, o cancélala y pide una nueva revisión");
  }
}

/** Debe llamarse dentro de una transacción. */
export function transition(
  ctx: Context, taskId: string, status: TaskStatus, options: { note?: string; ownerApproval?: boolean } = {},
): Task {
  const note = options.note === undefined ? undefined : text(options.note, "El motivo", 160);
  const task = getTask(ctx, taskId);
  assertOpen(ctx, task.projectId);
  if (!TRANSITIONS[task.status].includes(status)) {
    throw new AgencyError(`Transición de tarea no permitida: ${task.status} → ${status}`);
  }
  if (task.stage === "delivery" && status === "completed" && !options.ownerApproval) {
    throw new AgencyError("La entrega la aprueba el propietario: pasa la tarea a revisión y usa delivery approve");
  }
  assertGates(ctx, task, status);
  const reopened = (task.status === "blocked" || task.status === "failed") &&
    (status === "pending" || status === "assigned");
  apply(ctx, task, status, task.agentId, note, reopened ? ["task_reopened", "Tarea reabierta"] : undefined);
  if (status === "completed") {
    for (const path of task.outputFiles) {
      recordEvent(ctx, {
        projectId: task.projectId, taskId: task.id, agentId: task.agentId, type: "deliverable_ready",
        message: `Entregable listo: ${path}`,
      });
    }
  }
  return getTask(ctx, taskId);
}

const move = (ctx: Context, taskId: string, status: TaskStatus, note?: string): Task =>
  transaction(ctx.db, () => transition(ctx, taskId, status, { note }));

export const startTask = (ctx: Context, id: string): Task => move(ctx, id, "working");
export const completeTask = (ctx: Context, id: string): Task => move(ctx, id, "completed");
export const waitTask = (ctx: Context, id: string): Task => move(ctx, id, "waiting");
export const reviewTask = (ctx: Context, id: string): Task => move(ctx, id, "reviewing");
export const blockTask = (ctx: Context, id: string, reason?: string): Task => move(ctx, id, "blocked", reason);
export const failTask = (ctx: Context, id: string, reason?: string): Task => move(ctx, id, "failed", reason);
export const cancelTask = (ctx: Context, id: string): Task => move(ctx, id, "cancelled");

/** Devuelve una tarea bloqueada o fallida a assigned (con agente) o pending. */
export function reopenTask(ctx: Context, taskId: string): Task {
  return transaction(ctx.db, () => {
    const task = getTask(ctx, taskId);
    if (task.status !== "blocked" && task.status !== "failed") {
      throw new AgencyError(`Solo se reabren tareas bloqueadas o fallidas, no ${task.status}`);
    }
    return transition(ctx, taskId, task.agentId ? "assigned" : "pending");
  });
}
