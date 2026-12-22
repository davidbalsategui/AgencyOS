// Huellas que ligan una aprobación al contenido y al informe exactos que se revisaron.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { all, type Context } from "./context.ts";
import { deliverableProblem } from "./deliverables.ts";
import { resolveInProject } from "./files.ts";
import { AgencyError } from "./types.ts";

// Lo que se revisa: quedan fuera los informes, la entrega y lo que generan las herramientas.
const REVIEWABLE = ["brief.md", "strategy.md", "design.md", "copy.md", "seo.md", "website"];
// Solo las carpetas generadas en la raíz del sitio; un homónimo anidado o un archivo sí se revisan.
const GENERATED = new Set(["website/node_modules", "website/dist", "website/.astro"]);

export const hashOf = (content: string | Buffer): string => createHash("sha256").update(content).digest("hex");

export const fileHash = (file: string): string | null => (existsSync(file) ? hashOf(readFileSync(file)) : null);

export const contentHash = (root: string, projectId: string): string => pathsHash(root, projectId, REVIEWABLE);

/** Huella de un conjunto de rutas del proyecto; ignora lo generado por las herramientas. */
export function pathsHash(root: string, projectId: string, paths: string[]): string {
  const manifest: string[] = [];
  const add = (path: string, isFolder: boolean) => {
    const target = resolveInProject(root, projectId, path);
    if (!isFolder) {
      manifest.push(`${path}\0${fileHash(target)}`);
      return;
    }
    for (const entry of readdirSync(target, { withFileTypes: true })) {
      if (entry.isDirectory() && GENERATED.has(`${path}/${entry.name}`)) continue;
      if (entry.isSymbolicLink()) throw new AgencyError(`No se admiten enlaces en ${path}/${entry.name}`);
      add(`${path}/${entry.name}`, entry.isDirectory());
    }
  };
  for (const raw of paths) {
    const path = raw.replace(/\/$/, "");
    const target = resolveInProject(root, projectId, path);
    if (existsSync(target)) add(path, statSync(target).isDirectory());
  }
  return hashOf(manifest.sort().join("\n"));
}

interface Evidence {
  id: string;
  verdict: string | null;
  contentHash: string | null;
  reportHash: string | null;
}

const SELECT = `SELECT id, verdict, content_hash AS contentHash, report_hash AS reportHash FROM reviews
  WHERE project_id = ?`;

/** Motivo por el que no hay una aprobación vigente, o null. */
export function approvalProblem(ctx: Context, projectId: string): string | null {
  const [open] = all<{ id: string }>(ctx,
    "SELECT id FROM reviews WHERE project_id = ? AND status <> 'completed' ORDER BY rowid LIMIT 1", projectId);
  if (open) return `la última revisión no está aprobada: hay una revisión abierta (${open.id}), emite su veredicto`;
  // Han de aprobar tanto la última solicitada como el último veredicto emitido (revisiones solapadas).
  const [requested] = all<Evidence>(ctx, `${SELECT} ORDER BY rowid DESC LIMIT 1`, projectId);
  const [decided] = all<Evidence>(ctx,
    `${SELECT} AND completed_order IS NOT NULL ORDER BY completed_order DESC LIMIT 1`, projectId);
  const adverse = [requested, decided].find((r) => r?.verdict !== "APPROVED");
  if (!requested || !decided || adverse) {
    return `la última revisión no está aprobada (${adverse?.verdict ?? "sin veredicto"})`;
  }
  const website = deliverableProblem(ctx.root, projectId, "website/", "eco");
  if (website) return website;

  const current = contentHash(ctx.root, projectId);
  for (const review of [requested, decided]) {
    if (review.contentHash !== current) return "el contenido ha cambiado desde la revisión: solicita una nueva";
    const report = resolveInProject(ctx.root, projectId, `reviews/${review.id}/report.md`);
    if (!review.reportHash || fileHash(report) !== review.reportHash) {
      return `el informe de la revisión ${review.id} ha sido alterado o no está verificado`;
    }
  }
  return null;
}
