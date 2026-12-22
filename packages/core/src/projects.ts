import { existsSync, mkdirSync } from "node:fs";
import { all, type Context, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { projectDir } from "./files.ts";
import {
  AgencyError, assertId, oneOf, type Project, PROJECT_MODES, PROJECT_STATUSES, type ProjectStatus, type TaskStatus,
  TASK_STATUSES, text,
} from "./types.ts";

// "archived" solo se alcanza con archiveProject y no tiene salida.
const TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["planning", "in_progress"],
  planning: ["draft", "in_progress"],
  in_progress: ["planning", "review"],
  review: ["in_progress", "completed"],
  completed: ["in_progress", "review"],
  archived: [],
};

const SELECT = `SELECT id, name, mode, status, created_at AS createdAt, updated_at AS updatedAt,
  client_id AS clientId FROM projects`;

export interface ProjectProgress {
  project: Project;
  total: number;
  byStatus: Record<TaskStatus, number>;
  /** Tareas completadas sobre las no canceladas. */
  percent: number;
}

import { assertClient } from "./clients.ts";

const slug = (name: string): string =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 63)
    .replace(/^-+|-+$/g, "");

export function getProject(ctx: Context, id: string): Project {
  const project = one<Project>(ctx, `${SELECT} WHERE id = ?`, assertId(id, "Proyecto"));
  if (!project) throw new AgencyError(`No existe el proyecto "${id}"`);
  return project;
}

export function assertOpen(ctx: Context, id: string): Project {
  const project = getProject(ctx, id);
  if (project.status === "archived") throw new AgencyError(`El proyecto "${id}" está archivado`);
  return project;
}

export function listProjects(ctx: Context, options: { includeArchived?: boolean } = {}): Project[] {
  const where = options.includeArchived ? "" : "WHERE status <> 'archived'";
  return all<Project>(ctx, `${SELECT} ${where} ORDER BY created_at, id`);
}

export function createProject(ctx: Context, input: { name: string; id?: string; mode?: string; clientId?: string }): Project {
  const name = text(input.name, "El nombre", 120);
  const id = assertId(input.id ?? slug(name), "Proyecto");
  const mode = oneOf(input.mode ?? "eco", PROJECT_MODES, "Modo");

  return transaction(ctx.db, () => {
    if (one(ctx, "SELECT 1 FROM projects WHERE id = ?", id)) throw new AgencyError(`Ya existe el proyecto "${id}"`);
    const dir = projectDir(ctx.root, id);
    // Una carpeta sin registro puede contener datos de otro cliente: no se reutiliza.
    if (existsSync(dir)) throw new AgencyError(`La carpeta projects/${id}/ ya existe y no está registrada`);
    const at = now();
    const clientId = input.clientId ? assertClient(ctx, input.clientId) : null;
    run(ctx, `INSERT INTO projects (id, name, mode, status, created_at, updated_at, client_id)
      VALUES (?, ?, ?, 'draft', ?, ?, ?)`, id, name, mode, at, at, clientId);
    recordEvent(ctx, { projectId: id, type: "project_created", message: `Proyecto creado: ${name}` });
    mkdirSync(dir, { recursive: true });
    return getProject(ctx, id);
  });
}

export function updateProject(
  ctx: Context, id: string, changes: { name?: string; mode?: string; status?: string },
): Project {
  return transaction(ctx.db, () => {
    const project = assertOpen(ctx, id);
    const name = changes.name === undefined ? project.name : text(changes.name, "El nombre", 120);
    const mode = oneOf(changes.mode ?? project.mode, PROJECT_MODES, "Modo");
    const status = oneOf(changes.status ?? project.status, PROJECT_STATUSES, "Estado");
    if (status !== project.status) {
      if (!TRANSITIONS[project.status].includes(status)) {
        throw new AgencyError(`Transición de proyecto no permitida: ${project.status} → ${status}`);
      }
      if (status === "completed") {
        const open = one(ctx, "SELECT 1 FROM tasks WHERE project_id = ? AND status NOT IN ('completed','cancelled')", id);
        if (open) throw new AgencyError("No se puede completar un proyecto con tareas abiertas");
      }
    }
    applyUpdate(ctx, project, { name, mode, status });
    return getProject(ctx, id);
  });
}

/** Escribe los cambios y su evento; sin cambios no registra nada. Debe llamarse dentro de una transacción. */
export function applyUpdate(ctx: Context, project: Project, next: Pick<Project, "name" | "mode" | "status">): void {
  const changed = (["name", "mode", "status"] as const).filter((key) => next[key] !== project[key]);
  if (!changed.length) return;
  run(ctx, "UPDATE projects SET name = ?, mode = ?, status = ?, updated_at = ? WHERE id = ?",
    next.name, next.mode, next.status, now(), project.id);
  recordEvent(ctx, {
    projectId: project.id, type: "project_updated",
    message: `Proyecto actualizado: ${changed.map((key) => `${key}=${next[key]}`).join(", ")}`,
  });
}

export function archiveProject(ctx: Context, id: string): Project {
  return transaction(ctx.db, () => {
    assertOpen(ctx, id);
    if (one(ctx, "SELECT 1 FROM tasks WHERE project_id = ? AND status IN ('working','reviewing')", id)) {
      throw new AgencyError("Hay tareas en curso: complétalas, bloquéalas o cancélalas antes de archivar");
    }
    run(ctx, "UPDATE projects SET status = 'archived', updated_at = ? WHERE id = ?", now(), id);
    recordEvent(ctx, { projectId: id, type: "project_archived", message: "Proyecto archivado" });
    return getProject(ctx, id);
  });
}

export function projectProgress(ctx: Context, id: string): ProjectProgress {
  const project = getProject(ctx, id);
  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0])) as Record<TaskStatus, number>;
  const rows = all<{ status: TaskStatus; count: number }>(
    ctx, "SELECT status, COUNT(*) AS count FROM tasks WHERE project_id = ? GROUP BY status", id);
  for (const row of rows) byStatus[row.status] = row.count;
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const active = total - byStatus.cancelled;
  return { project, total, byStatus, percent: active ? Math.round((byStatus.completed / active) * 100) : 0 };
}
