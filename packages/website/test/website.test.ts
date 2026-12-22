// Generador de webs de cliente. Datos ficticios, raíces temporales; no ejecuta agentes ni npm.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { openAgency } from "@agencyos/core";
import { createWebsite, resumeWebsite, TEMPLATE } from "../src/generate.ts";
import { checkWebsite, requestWebsiteReview } from "../src/validate.ts";

const intake = (extra: object = {}) => ({
  name: "Prueba Uno", sector: "Fisioterapia", objective: "Pedir cita",
  services: [{ name: "Masaje", text: "Sesión de prueba" }],
  contact: { email: "uno@prueba.test", phone: "+34 600 111 222" },
  direction: "warm", ...extra,
});

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "agencyos-web-"));
  const agency = openAgency({ root, origin: "test" });
  t.after(() => { agency.close(); rmSync(root, { recursive: true, force: true }); });
  const read = (path: string) => readFileSync(join(root, "projects", path), "utf8");
  return { root, agency, read };
}

function fingerprint(dir: string): string {
  const hash = createHash("sha256");
  const walk = (folder: string) => {
    for (const e of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (["node_modules", "dist", ".astro"].includes(e.name)) continue;
      const path = join(folder, e.name);
      if (e.isDirectory()) walk(path);
      else hash.update(path).update(readFileSync(path));
    }
  };
  walk(dir);
  return hash.digest("hex");
}

/** Sustituye a `npm ci && npm run check`: deja un dist/ mínimo. */
const fakeBuild = (body = "") => (site: string) => {
  mkdirSync(join(site, "dist"), { recursive: true });
  writeFileSync(join(site, "dist", "index.html"),
    `<html lang="es"><head><title>Prueba Uno</title><meta name="description" content="Fisioterapia">` +
    `<meta name="robots" content="index, follow"></head><body><h1>Prueba Uno</h1>` +
    `<a href="mailto:uno@prueba.test">uno</a>${body}</body></html>`);
  return { ok: true, output: "" };
};

test("crea proyecto, brief, plan y web desde la plantilla sin modificar el original", (t) => {
  const { agency, read } = setup(t);
  const before = fingerprint(TEMPLATE);
  const { projectId } = createWebsite(agency, intake());
  assert.equal(projectId, "prueba-uno");
  assert.match(read("prueba-uno/brief.md"), /Fisioterapia/);
  assert.match(read("prueba-uno/website/src/config/site.ts"), /"direction": "warm"[\s\S]*/);
  assert.match(read("prueba-uno/website/src/config/site.ts"), /"demo": false/);
  assert.equal(read("prueba-uno/website/src/components/Hero.astro"), readFileSync(join(TEMPLATE, "src/components/Hero.astro"), "utf8"));
  for (const path of ["node_modules", "dist", ".astro", "src/assets/demo"]) {
    assert.ok(!existsSync(agency.resolveInProject(projectId, `website/${path}`)), path);
  }
  assert.doesNotMatch(read("prueba-uno/website/src/content/content.ts"), /Brisa|assets\/demo/);
  const tasks = agency.workflowStatus(projectId).tasks;
  assert.deepEqual(tasks.map((task) => task.stage), ["brief", "copy", "frontend", "review", "delivery"]);
  assert.equal(tasks[0]!.status, "completed");
  assert.equal(fingerprint(TEMPLATE), before);
});

test("enruta agentes según modo y necesidades; premium exige petición expresa", (t) => {
  const { agency } = setup(t);
  const stages = (extra: object) =>
    agency.workflowStatus(createWebsite(agency, intake(extra)).projectId).tasks.map((task) => task.stage);
  assert.ok(stages({ name: "Con Reservas", features: ["booking"] }).includes("backend"));
  assert.ok(stages({ name: "Formulario Externo", features: ["contact-form"], formAction: "https://forms.prueba.test/x" })
    .every((s) => s !== "backend"));
  assert.ok(stages({ name: "Normal", mode: "standard" }).includes("seo"));
  assert.throws(() => createWebsite(agency, intake({ name: "Caro", mode: "premium" })), /premium/i);
  assert.throws(() => agency.getProject("caro"), /No existe/);
});

test("rechaza datos incompletos, temas, ids y campos no válidos sin crear nada", (t) => {
  const { agency, root } = setup(t);
  assert.throws(() => createWebsite(agency, { name: "Sin datos" }), /sector.*objective.*services.*contact/s);
  assert.throws(() => createWebsite(agency, intake({ direction: "neon" })), /editorial, modern, warm/);
  assert.throws(() => createWebsite(agency, intake({ id: "../fuera" })), /Proyecto/);
  assert.throws(() => createWebsite(agency, intake({ colors: { primary: "rojo" } })), /Color/);
  assert.throws(() => createWebsite(agency, intake({ inventado: 1 })), /inventado/);
  assert.ok(!existsSync(join(root, "projects")));
});

test("no sobrescribe duplicados, reanuda sin duplicar tareas y aísla clientes", (t) => {
  const { agency, read, root } = setup(t);
  createWebsite(agency, intake());
  const content = join(root, "projects/prueba-uno/website/src/content/content.ts");
  writeFileSync(content, "// cambio manual");
  assert.throws(() => createWebsite(agency, intake()), /Ya existe/);
  rmSync(join(root, "projects/prueba-uno/website/src/components/Faq.astro"));
  resumeWebsite(agency, "prueba-uno");
  assert.equal(readFileSync(content, "utf8"), "// cambio manual");
  assert.equal(agency.workflowStatus("prueba-uno").tasks.length, 5);

  createWebsite(agency, intake({ name: "Prueba Dos", contact: { email: "dos@prueba.test" } }));
  assert.doesNotMatch(read("prueba-dos/website/src/config/site.ts") + read("prueba-dos/brief.md"), /uno@|Prueba Uno/);
  const foreign = join(root, "projects/prueba-uno/brief.md");
  assert.throws(() => createWebsite(agency, intake({ name: "Ladrón", logo: { path: foreign, alt: "x" } })), /otro cliente|imagen/i);
});

test("reanuda un proyecto interrumpido antes del plan y la web", (t) => {
  const { agency, root } = setup(t);
  agency.createProject({ name: "Prueba Uno" });
  assert.throws(() => resumeWebsite(agency, "prueba-uno"), /--intake/);
  resumeWebsite(agency, "prueba-uno", intake());
  assert.ok(existsSync(join(root, "projects/prueba-uno/website/.agencyos.json")));
  assert.equal(agency.workflowStatus("prueba-uno").tasks.length, 5);
});

test("validación y solicitud de revisión: detecta relleno e invenciones y no aprueba", (t) => {
  const { agency } = setup(t);
  const { projectId } = createWebsite(agency, intake());
  assert.throws(() => requestWebsiteReview(agency, projectId, fakeBuild()), /tareas pendientes/);
  for (const stage of ["copy", "frontend"]) {
    const task = agency.workflowStatus(projectId).tasks.find((x) => x.stage === stage)!;
    agency.startTask(task.id);
    if (stage === "copy") agency.writeDeliverable(projectId, "copy.md", `# Copy\n\n${"Texto de prueba. ".repeat(10)}`);
    agency.completeTask(task.id);
  }
  const bad = fakeBuild('<p>Lorem ipsum, desde 99 €</p><a href="tel:+34999999999">t</a>');
  const problems = checkWebsite(agency, projectId, bad).join("\n");
  assert.match(problems, /relleno/);
  assert.match(problems, /99 €/);
  assert.match(problems, /34999999999/);
  assert.throws(() => requestWebsiteReview(agency, projectId, bad), /relleno/);
  assert.equal(agency.listReviews(projectId).length, 0);

  assert.deepEqual(checkWebsite(agency, projectId, fakeBuild()), []);
  const review = requestWebsiteReview(agency, projectId, fakeBuild());
  assert.equal(review.status, "requested");
  assert.equal(review.verdict, null);
  assert.equal(requestWebsiteReview(agency, projectId, fakeBuild()).id, review.id);
});
