import { relative } from "node:path";
import { findAgent } from "./agents.ts";
import { all, type Context, newId, now, one, recordEvent, run } from "./context.ts";
import { transaction } from "./db.ts";
import { projectDir, resolveInProject } from "./files.ts";
import { assertOpen, getProject } from "./projects.ts";
import { AgencyError, assertId, oneOf, type Review, VERDICTS } from "./types.ts";

const SELECT = `SELECT id, project_id AS projectId, reviewer, status, verdict, report_path AS reportPath,
  created_at AS createdAt, completed_at AS completedAt FROM reviews`;

export function getReview(ctx: Context, id: string): Review {
  const review = one<Review>(ctx, `${SELECT} WHERE id = ?`, assertId(id, "Revisión"));
  if (!review) throw new AgencyError(`No existe la revisión "${id}"`);
  return review;
}

export function listReviews(ctx: Context, projectId: string): Review[] {
  return all<Review>(ctx, `${SELECT} WHERE project_id = ? ORDER BY created_at, rowid`, getProject(ctx, projectId).id);
}

/** Solo registra la petición: no ejecuta a Codex. */
export function requestReview(
  ctx: Context, input: { projectId: string; reviewer?: string; reportPath?: string },
): Review {
  const reviewer = findAgent(input.reviewer ?? "orion").id;
  return transaction(ctx.db, () => {
    const project = assertOpen(ctx, input.projectId);
    const target = resolveInProject(ctx.root, project.id, input.reportPath ?? "review.md");
    const reportPath = relative(projectDir(ctx.root, project.id), target).replaceAll("\\", "/");
    const id = newId("r");
    run(ctx, `INSERT INTO reviews (id, project_id, reviewer, status, report_path, created_at)
      VALUES (?, ?, ?, 'requested', ?, ?)`, id, project.id, reviewer, reportPath, now());
    recordEvent(ctx, { projectId: project.id, agentId: reviewer, type: "review_requested", message: `Revisión ${id}` });
    return getReview(ctx, id);
  });
}

export function completeReview(ctx: Context, id: string, verdict: string): Review {
  const value = oneOf(verdict, VERDICTS, "Veredicto");
  return transaction(ctx.db, () => {
    const review = getReview(ctx, id);
    assertOpen(ctx, review.projectId);
    if (review.status === "completed") throw new AgencyError(`La revisión "${id}" ya está cerrada`);
    run(ctx, "UPDATE reviews SET status = 'completed', verdict = ?, completed_at = ? WHERE id = ?", value, now(), id);
    recordEvent(ctx, {
      projectId: review.projectId, agentId: review.reviewer, type: "review_completed", message: `Revisión ${id}: ${value}`,
    });
    return getReview(ctx, id);
  });
}
