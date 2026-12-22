import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { relative } from "node:path";
import { all, type Context } from "./context.ts";
import { projectDir, resolveInProject } from "./files.ts";
import { AgencyError, type ProjectMode } from "./types.ts";

// Basta una de estas páginas para considerar que website/ tiene contenido.
const ENTRY_PAGES = ["index.html", "src/pages/index.astro", "src/pages/index.md", "src/pages/index.html"];

/** Ruta relativa canónica: separador "/" y "/" final en carpetas. */
export function normalizePath(root: string, projectId: string, path: string): string {
  const target = resolveInProject(root, projectId, path);
  const rel = relative(projectDir(root, projectId), target).replaceAll("\\", "/");
  const folder = /[\\/]$/.test(path) || rel === "website" || (existsSync(target) && statSync(target).isDirectory());
  return folder ? `${rel}/` : rel;
}

const hasContent = (file: string): boolean => existsSync(file) && statSync(file).isFile() && statSync(file).size > 0;

/**
 * Requisitos mínimos verificables sin IA: existe, no está vacío y, en Markdown, tiene un título y
 * contenido propio. No juzga la calidad. Devuelve el problema o null.
 */
export function deliverableProblem(
  root: string, projectId: string, path: string, mode: ProjectMode,
): string | null {
  const target = resolveInProject(root, projectId, path);
  if (!existsSync(target)) return `${path} no existe`;
  if (path === "website/") {
    const page = ENTRY_PAGES.some((p) => hasContent(resolveInProject(root, projectId, path + p)));
    return page ? null : `${path} no tiene página de inicio (${ENTRY_PAGES.join(", ")})`;
  }
  if (path.endsWith("/")) return readdirSync(target).length ? null : `${path} está vacía`;
  if (!hasContent(target)) return `${path} está vacío`;
  if (!path.endsWith(".md")) return null;

  const content = readFileSync(target, "utf8");
  if (!/^#{1,6}\s+\S/m.test(content)) return `${path} no tiene ningún título`;
  const body = content.replace(/^#{1,6}\s.*$/gm, "").replace(/\s+/g, "").length;
  const minimum = mode === "premium" ? 200 : 40;
  return body < minimum ? `${path} tiene ${body} caracteres de contenido; mínimo ${minimum}` : null;
}

export function assertDeliverables(
  ctx: Context, projectId: string, paths: string[], mode: ProjectMode,
): void {
  const problems = paths.map((p) => deliverableProblem(ctx.root, projectId, p, mode)).filter(Boolean);
  if (problems.length) throw new AgencyError(`Entregables incompletos: ${problems.join("; ")}`);
}

/** Impide sobrescribir desde el núcleo un entregable que pertenece a la tarea de otro agente. */
export function assertMayWrite(
  ctx: Context, projectId: string, path: string, options: { agentId?: string; overwrite?: boolean },
): void {
  const target = resolveInProject(ctx.root, projectId, path);
  const rel = normalizePath(ctx.root, projectId, path).toLowerCase();
  // El nombre real cubre alias como los nombres cortos 8.3.
  const real = existsSync(target)
    ? relative(realpathSync.native(projectDir(ctx.root, projectId)), realpathSync.native(target))
        .replaceAll("\\", "/").toLowerCase()
    : rel;
  if ([rel, real].some((p) => /^(review\.md$|reviews(\/|$))/.test(p))) {
    throw new AgencyError(`"${path}" es evidencia de revisión: solo la escribe el registro de informes`);
  }
  if (options.overwrite || !existsSync(target)) return;
  const owners = all<{ agentId: string; path: string }>(ctx,
    `SELECT DISTINCT t.agent_id AS agentId, f.value AS path FROM tasks t, json_each(t.output_files) f
     WHERE t.project_id = ? AND t.agent_id IS NOT NULL AND t.status <> 'cancelled'`, projectId)
    .filter((o) => (o.path.endsWith("/") ? rel.startsWith(o.path.toLowerCase()) : rel === o.path.toLowerCase()))
    .map((o) => o.agentId);
  const unique = [...new Set(owners)];
  if (unique.length && !unique.includes(options.agentId ?? "")) {
    throw new AgencyError(`"${path}" pertenece a ${unique.join(", ")}: se necesita autorización`);
  }
  // Si varios agentes comparten el archivo, solo lo cambia quien tenga la tarea en curso.
  if (unique.length > 1 && !all<{ path: string }>(ctx,
    `SELECT f.value AS path FROM tasks t, json_each(t.output_files) f
     WHERE t.project_id = ? AND t.agent_id = ? AND t.status = 'working'`, projectId, options.agentId!)
    .some((o) => (o.path.endsWith("/") ? rel.startsWith(o.path.toLowerCase()) : rel === o.path.toLowerCase()))) {
    throw new AgencyError(`"${path}" lo comparten ${unique.join(", ")}: ${options.agentId} necesita una tarea en curso o autorización`);
  }
}
