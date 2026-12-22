import { all, type Context, newId, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { pathsHash } from "./evidence.ts";
import { assertOpen, getProject } from "./projects.ts";
import { getReview } from "./reviews.ts";
import { insertTask } from "./tasks.ts";
import { AgencyError, type Correction, text } from "./types.ts";

export const MAX_AUTOMATIC_CYCLES = 2;

const SELECT = `SELECT id, project_id AS projectId, review_id AS reviewId, task_id AS taskId, cycle,
  owner_authorized AS ownerAuthorized, created_at AS createdAt FROM corrections`;

const toCorrection = (row: Correction): Correction => ({ ...row, ownerAuthorized: Boolean(row.ownerAuthorized) });

export function listCorrections(ctx: Context, projectId: string): Correction[] {
  return all<Correction>(ctx, `${SELECT} WHERE project_id = ? ORDER BY rowid`, getProject(ctx, projectId).id)
    .map(toCorrection);
}

export interface NewCorrection {
  reviewId: string;
  summary: string;
  agentId?: string;
  /** Entregables que hay que corregir. */
  files?: string[];
  /** Intervención expresa del propietario: permite superar el límite. */
  ownerApproved?: boolean;
}

/** Crea una tarea de corrección a partir de una revisión CHANGES_REQUIRED. Un ciclo por revisión. */
export function requestCorrection(ctx: Context, input: NewCorrection): Correction {
  const summary = text(input.summary, "El resumen", 400);
  const agentId = input.agentId ?? "axel";
  const files = input.files?.length ? input.files : ["website/"];

  const result = transaction(ctx.db, (): Correction | string => {
    const review = getReview(ctx, input.reviewId);
    if (!review.projectId) throw new AgencyError("Solo las revisiones de clientes generan correcciones");
    const project = assertOpen(ctx, review.projectId);
    if (review.verdict !== "CHANGES_REQUIRED") {
      throw new AgencyError(`La revisión no pide cambios (${review.verdict ?? "sin veredicto"})`);
    }
    if (one(ctx, `SELECT 1 FROM corrections c JOIN tasks t ON t.id = c.task_id
        WHERE c.review_id = ? AND t.agent_id = ? AND t.status <> 'cancelled'`, review.id, agentId)) {
      throw new AgencyError(`Ya hay una corrección de esa revisión para ${agentId}`);
    }
    const previous = one<{ cycle: number }>(ctx, "SELECT cycle FROM corrections WHERE review_id = ?", review.id);
    const [{ last }] = all<{ last: number }>(ctx,
      "SELECT COALESCE(MAX(cycle), 0) AS last FROM corrections WHERE project_id = ?", project.id);
    const cycle = previous?.cycle ?? last + 1;

    if (cycle > MAX_AUTOMATIC_CYCLES && !input.ownerApproved) {
      const message = `Límite de ${MAX_AUTOMATIC_CYCLES} correcciones: requiere intervención del propietario`;
      // El aviso se confirma aunque la petición se rechace, una sola vez por revisión.
      const note = `${message} (revisión ${review.id})`;
      if (!one(ctx, "SELECT 1 FROM events WHERE project_id = ? AND type = 'correction_limit_reached' AND message = ?",
        project.id, note)) {
        recordEvent(ctx, { projectId: project.id, type: "correction_limit_reached", message: note });
      }
      return message;
    }

    const task = insertTask(ctx, {
      projectId: project.id, stage: "correction", title: `Corrección ${cycle}`, description: summary,
      priority: "high", agentId, inputFiles: [review.reportPath, ...files], outputFiles: files,
      acceptanceCriteria: ["Resuelve los fallos del informe sin cambios ajenos; requiere una nueva revisión."],
    });
    const id = newId("c");
    run(ctx, `INSERT INTO corrections (id, project_id, review_id, task_id, cycle, owner_authorized, created_at, baseline_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id, project.id, review.id, task.id, cycle, Number(cycle > MAX_AUTOMATIC_CYCLES), now(),
      pathsHash(ctx.root, project.id, task.outputFiles));
    recordEvent(ctx, {
      projectId: project.id, taskId: task.id, agentId, type: "correction_requested",
      message: `Corrección ${cycle} de la revisión ${review.id}`,
    });
    return toCorrection(one<Correction>(ctx, `${SELECT} WHERE id = ?`, id)!);
  });
  if (typeof result === "string") throw new AgencyError(result);
  return result;
}
