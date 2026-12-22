// Comprobaciones previas a la revisión: compilación, metadatos, relleno y datos no aportados.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Agency, AgencyError } from "@agencyos/core";

export type Build = (siteDir: string) => { ok: boolean; output: string };

/** Instala según el lock de la plantilla y ejecuta tipos, pruebas, build y enlaces. */
export const npmBuild: Build = (siteDir) => {
  const run = (command: string) => spawnSync(command, {
    cwd: siteDir, shell: true, encoding: "utf8", timeout: 600_000,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", NO_COLOR: "1" },
  });
  const steps = [...(existsSync(join(siteDir, "node_modules")) ? [] : ["npm ci --no-audit --no-fund"]), "npm run check"];
  for (const step of steps) {
    const result = run(step);
    if (result.status !== 0) return { ok: false, output: `${step}\n${result.stdout}${result.stderr}`.slice(-2000) };
  }
  return { ok: true, output: "" };
};

const FILLER = /lorem|ipsum|example\.(com|org)|ejemplo\.test|taller brisa|ciudad ficticia|calle de ejemplo|\b000 000 000\b|\bTODO\b|\[pendiente|\bxxx\b/i;
const digits = (text: string) => text.replace(/\D/g, "");
const PRICE = /\d+(?:[.,]\d+)?\s?€|€\s?\d+(?:[.,]\d+)?/g;

function htmlProblems(name: string, html: string, facts: string): string[] {
  const problems: string[] = [];
  const add = (message: string) => problems.push(`${name}: ${message}`);
  if (!/<html[^>]*\slang="/.test(html)) add("sin idioma");
  if (!/<title>[^<]+<\/title>/.test(html)) add("sin título");
  if (!/name="description" content="[^"]+"/.test(html)) add("sin metadescripción");
  if (!/name="robots"/.test(html)) add("sin meta robots");

  const filler = html.match(FILLER);
  if (filler && !facts.includes(filler[0].toLowerCase())) add(`contenido de relleno: "${filler[0]}"`);

  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");
  const known = facts.replace(/\s/g, "");
  for (const [price] of text.matchAll(PRICE)) {
    if (!known.includes(price.replace(/\s/g, ""))) add(`precio no aportado por el cliente: ${price}`);
  }
  for (const [, quote] of html.matchAll(/<blockquote[^>]*>\s*<p[^>]*>([^<]+)/g)) {
    if (!facts.includes(quote!.trim().toLowerCase())) add(`testimonio no aportado: "${quote!.trim()}"`);
  }
  for (const [, url] of html.matchAll(/<a\s[^>]*href="((?:tel|mailto|https?):[^"]+)"/g)) {
    const [scheme, rest] = [url!.slice(0, url!.indexOf(":")), url!.slice(url!.indexOf(":") + 1)];
    const ok = scheme === "tel" || url!.startsWith("https://wa.me/")
      ? digits(facts).includes(digits(url!))
      : facts.includes((scheme === "mailto" ? rest : url!).toLowerCase().replace(/\/$/, ""));
    if (!ok) add(`contacto o enlace no aportado: ${url}`);
  }
  return problems;
}

/** Lista de problemas; vacía si la web puede pasar a revisión. */
export function checkWebsite(agency: Agency, projectId: string, build: Build = npmBuild): string[] {
  const { id } = agency.getProject(projectId);
  const saved = agency.readDeliverable(id, "intake.json");
  if (!saved) return ["falta intake.json"];
  const facts = saved.toLowerCase();
  const site = agency.resolveInProject(id, "website");
  const problems = ["brief.md", "website/src/config/site.ts", "website/src/content/content.ts"]
    .filter((path) => !agency.readDeliverable(id, path)?.trim())
    .map((path) => `falta ${path}`);
  if (problems.length) return problems;

  const result = build(site);
  if (!result.ok) return [`la compilación falla:\n${result.output}`];
  const dist = join(site, "dist");
  if (!existsSync(join(dist, "index.html"))) return ["la compilación no generó dist/index.html"];
  return readdirSync(dist, { recursive: true }).map(String)
    .filter((f) => f.endsWith(".html") && f !== "404.html")
    .flatMap((f) => htmlProblems(f, readFileSync(join(dist, f), "utf8"), facts));
}

/** Prepara la solicitud para Orion. No emite veredicto ni publica. */
export function requestWebsiteReview(agency: Agency, projectId: string, build: Build = npmBuild) {
  const { tasks } = agency.workflowStatus(projectId);
  const pending = tasks.filter((t) => !["review", "delivery"].includes(t.stage!) && !["completed", "cancelled"].includes(t.status));
  if (pending.length) throw new AgencyError(`Quedan tareas pendientes: ${pending.map((t) => t.stage).join(", ")}`);
  const problems = checkWebsite(agency, projectId, build);
  if (problems.length) throw new AgencyError(`La web no pasa la validación:\n- ${problems.join("\n- ")}`);
  const open = agency.listReviews(projectId).find((r) => r.status !== "completed" && !agency.reviewIsStale(r.id));
  return open ?? agency.requestReview({ projectId, scope: "Web del cliente: criterios del brief, accesibilidad, contenido y licencias." });
}
