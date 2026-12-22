import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { AgencyError, assertId } from "./types.ts";

export const DELIVERABLES = [
  "brief.md", "strategy.md", "design.md", "copy.md", "seo.md", "review.md", "delivery.md",
] as const;

export const projectDir = (root: string, projectId: string): string =>
  join(resolve(root), "projects", assertId(projectId, "Proyecto"));

const inside = (base: string, target: string): boolean => {
  const rel = relative(base, target);
  return rel !== "" && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
};

/**
 * Resuelve una ruta relativa dentro del proyecto. Rechaza rutas absolutas, "..", flujos de NTFS
 * y enlaces (symlinks o junctions) que salgan de la carpeta del cliente.
 */
export function resolveInProject(root: string, projectId: string, path: string): string {
  const base = projectDir(root, projectId);
  const target = resolve(base, path);
  const reject = () => new AgencyError(`Ruta fuera del proyecto: "${path}"`);
  // Windows ignora puntos y espacios finales: "review.md." abriría "review.md".
  const disguised = path.split(/[\\/]/).some((part) => part !== "." && part !== ".." && /[. ]$/.test(part));
  if (isAbsolute(path) || path.includes(":") || disguised || !inside(base, target)) throw reject();

  if (existsSync(base)) {
    let existing = target;
    while (!existsSync(existing)) existing = dirname(existing);
    const realBase = realpathSync(base);
    const real = realpathSync(existing);
    const expectedBase = join(realpathSync(resolve(root)), "projects", projectId);
    if (realBase !== expectedBase || (real !== realBase && !inside(realBase, real))) throw reject();
  }
  return target;
}

export function writeDeliverable(root: string, projectId: string, path: string, content: string): void {
  const target = resolveInProject(root, projectId, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, "utf8");
}

export function readDeliverable(root: string, projectId: string, path: string): string | null {
  const target = resolveInProject(root, projectId, path);
  return existsSync(target) ? readFileSync(target, "utf8") : null;
}
