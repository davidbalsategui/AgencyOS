import { findAgent } from "./agents.ts";
import { all, type Context, newId, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { assertOpen, getProject } from "./projects.ts";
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
  completed: ["task_completed", "Tarea completada"],
  failed: ["task_failed", "Tarea fallida"],
  blocked: ["task_blocked", "Tarea bloqueada"],
};

// Solo se cambian dependencias antes de que la tarea empiece.
const EDITABLE: TaskStatus[] = ["pending", "assigned", "blocked", "failed"];

const SELECT = `SELECT id, project_id AS projectId, title, description, status, priority, agent_id AS agentId,
  created_at AS createdAt, updated_at AS updatedAt, started_at AS startedAt, completed_at AS completedAt FROM tasks`;

export function getTask(ctx: Context, id: string): Task {
  const task = one<Task>(ctx, `${SELECT} WHERE id = ?`, assertId(id, "Tarea"));
  if (!task) throw new AgencyError(`No existe la tarea "${id}"`);
  return task;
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

  if (filter.projectId) add("project_id = ?", getProject(ctx, filter.projectId).id);
  else where.push("project_id IN (SELECT id FROM projects WHERE status <> 'archived')");
  if (filter.agentId) add("agent_id = ?", findAgent(filter.agentId).id);
  if (filter.status) add("status = ?", oneOf(filter.status, TASK_STATUSES, "Estado"));
  if (filter.open) where.push("status NOT IN ('completed','cancelled')");

  return all<Task>(ctx, `${SELECT} WHERE ${where.join(" AND ")}
    ORDER BY CASE priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
    created_at, rowid`, ...params);
}

export function listDependencies(ctx: Context, taskId: string): Dependency[] {
  getTask(ctx, taskId);
  return all<{ taskId: string; dependsOnId: string; required: number }>(ctx,
    `SELECT task_id AS taskId, depends_on_id AS dependsOnId, required FROM task_dependencies
     WHERE task_id = ? ORDER BY rowid`, taskId)
    .map((d) => ({ ...d, required: d.required === 1 }));
}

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
  description?: string;
  priority?: string;
  agentId?: string;
  dependsOn?: string[];
  optionalDependsOn?: string[];
}

export function createTask(ctx: Context, input: NewTask): Task {
  const title = text(input.title, "El título", 200);
  const description = input.description ? text(input.description, "La descripción", 2000) : "";
  const priority = oneOf(input.priority ?? "medium", PRIORITIES, "Prioridad");

  return transaction(ctx.db, () => {
    const project = assertOpen(ctx, input.projectId);
    const id = newId("t");
    const at = now();
    run(ctx,
      `INSERT INTO tasks (id, project_id, title, description, status, priority, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
      id, project.id, title, description, priority, at, at);
    recordEvent(ctx, { projectId: project.id, taskId: id, type: "task_created", message: `Tarea creada: ${title}` });
    const task = getTask(ctx, id);
    for (const dependency of input.dependsOn ?? []) insertDependency(ctx, task, dependency, true);
    for (const dependency of input.optionalDependsOn ?? []) insertDependency(ctx, task, dependency, false);
    if (input.agentId) apply(ctx, task, "assigned", findAgent(input.agentId).id);
    return getTask(ctx, id);
  });
}

/** Escribe el nuevo estado y su evento. Debe llamarse dentro de una transacción. */
function apply(ctx: Context, task: Task, status: TaskStatus, agentId: string | null, note?: string): void {
  const at = now();
  run(ctx, "UPDATE tasks SET status = ?, agent_id = ?, updated_at = ?, started_at = ?, completed_at = ? WHERE id = ?",
    status, agentId, at,
    status === "working" ? (task.startedAt ?? at) : task.startedAt,
    status === "completed" ? at : null,
    task.id);
  const event = EVENTS[status];
  if (event) {
    const [type, label] = event;
    recordEvent(ctx, {
      projectId: task.projectId, taskId: task.id, agentId, type,
      message: note ? `${label}: ${note}` : `${label}: ${task.title}`,
    });
  }
}

export function assignTask(ctx: Context, taskId: string, agentId: string): Task {
  const agent = findAgent(agentId);
  return transaction(ctx.db, () => {
    const task = getTask(ctx, taskId);
    assertOpen(ctx, task.projectId);
    // Reasignar una tarea ya asignada es válido; una en curso, no.
    if (task.status !== "assigned" && !TRANSITIONS[task.status].includes("assigned")) {
      throw new AgencyError(`No se puede asignar una tarea ${task.status}`);
    }
    apply(ctx, task, "assigned", agent.id);
    return getTask(ctx, taskId);
  });
}

function move(ctx: Context, taskId: string, status: TaskStatus, note?: string): Task {
  const message = note === undefined ? undefined : text(note, "El motivo", 160);
  return transaction(ctx.db, () => {
    const task = getTask(ctx, taskId);
    assertOpen(ctx, task.projectId);
    if (!TRANSITIONS[task.status].includes(status)) {
      throw new AgencyError(`Transición de tarea no permitida: ${task.status} → ${status}`);
    }
    if (status === "working") {
      const missing = all<{ id: string }>(ctx,
        `SELECT t.id FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_id
         WHERE d.task_id = ? AND d.required = 1 AND t.status <> 'completed'`, task.id);
      if (missing.length) {
        throw new AgencyError(`Faltan dependencias por completar: ${missing.map((m) => m.id).join(", ")}`);
      }
    }
    apply(ctx, task, status, task.agentId, message);
    return getTask(ctx, taskId);
  });
}

export const startTask = (ctx: Context, id: string): Task => move(ctx, id, "working");
export const completeTask = (ctx: Context, id: string): Task => move(ctx, id, "completed");
export const waitTask = (ctx: Context, id: string): Task => move(ctx, id, "waiting");
export const reviewTask = (ctx: Context, id: string): Task => move(ctx, id, "reviewing");
export const blockTask = (ctx: Context, id: string, reason?: string): Task => move(ctx, id, "blocked", reason);
export const failTask = (ctx: Context, id: string, reason?: string): Task => move(ctx, id, "failed", reason);
export const cancelTask = (ctx: Context, id: string): Task => move(ctx, id, "cancelled");

/** Devuelve una tarea bloqueada o fallida a assigned (con agente) o pending. */
export function reopenTask(ctx: Context, taskId: string): Task {
  return move(ctx, taskId, getTask(ctx, taskId).agentId ? "assigned" : "pending");
}
