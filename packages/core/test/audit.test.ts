// Regresiones de la auditoría de Orion (reviews/core.md). Datos e informes ficticios de prueba.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { type TestContext, test } from "node:test";
import { type Agency, openAgency, type Stage, type Task } from "@agencyos/core";
import { MIGRATIONS } from "../src/db.ts";

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "agencyos-"));
  const open: Agency[] = [];
  const connect = () => {
    const agency = openAgency({ root, origin: "test" });
    open.push(agency);
    return agency;
  };
  t.after(() => {
    for (const agency of open) {
      try { agency.close(); } catch { /* ya cerrada */ }
    }
    rmSync(root, { recursive: true, force: true });
  });
  return { root, connect, agency: connect() };
}

const doc = (title: string) => `# ${title} (PRUEBA)\n\n${"Contenido ficticio. ".repeat(10)}\n`;
const PAGE = "<h1>AAAA</h1>";
const put = (agency: Agency, path: string, content: string) =>
  agency.writeDeliverable("demo", path, content, { overwrite: true });

function produce(agency: Agency, task: Task) {
  agency.startTask(task.id);
  for (const path of task.outputFiles) {
    put(agency, path === "website/" ? "website/index.html" : path, path === "website/" ? PAGE : doc(task.title));
  }
  agency.completeTask(task.id);
}

function review(agency: Agency, verdict: string, id = agency.requestReview({ projectId: "demo" }).id) {
  agency.registerReport(id, doc(`Informe ${id}`));
  agency.completeReview(id, verdict);
  return id;
}

/** Proyecto ECO con todo producido y la tarea de revisión iniciada. */
function built(agency: Agency) {
  agency.createProject({ name: "Demo" });
  const plan = new Map(agency.planWorkflow("demo").map((task) => [task.stage as Stage, task]));
  for (const stage of ["brief", "copy", "frontend"] as const) produce(agency, plan.get(stage)!);
  agency.startTask(plan.get("review")!.id);
  return { review: plan.get("review")!.id, delivery: plan.get("delivery")!.id };
}

/** Deja la entrega a la espera del propietario. */
function readyToApprove(agency: Agency, ids: { review: string; delivery: string }) {
  agency.completeTask(ids.review);
  agency.startTask(ids.delivery);
  put(agency, "delivery.md", doc("Entrega"));
  agency.reviewTask(ids.delivery);
}

test("H01: la revisión no se puede omitir ni esquivar", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Demo" });
  assert.throws(() => agency.planWorkflow("demo", { skip: ["review"] }), /no se puede omitir/);

  const plan = new Map(agency.planWorkflow("demo").map((task) => [task.stage as Stage, task]));
  for (const stage of ["brief", "copy", "frontend"] as const) produce(agency, plan.get(stage)!);
  const delivery = plan.get("delivery")!.id;
  agency.cancelTask(plan.get("review")!.id);
  agency.removeDependency(delivery, plan.get("review")!.id);
  assert.throws(() => agency.startTask(delivery), /no está aprobada/);
});

test("H02: una aprobación anterior a la web no sirve", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Demo" });
  const plan = new Map(agency.planWorkflow("demo").map((task) => [task.stage as Stage, task]));
  review(agency, "APPROVED");
  for (const stage of ["brief", "copy", "frontend"] as const) produce(agency, plan.get(stage)!);
  agency.startTask(plan.get("review")!.id);
  assert.throws(() => agency.completeTask(plan.get("review")!.id), /contenido actual/);
});

test("H02: cambiar la web tras la aprobación la invalida, aunque conserve el tamaño", (t) => {
  const { agency } = setup(t);
  const ids = built(agency);
  review(agency, "APPROVED");
  readyToApprove(agency, ids);
  put(agency, "website/index.html", "<h1>BBBB</h1>");
  assert.throws(() => agency.approveDelivery("demo"), /ha cambiado/);
  put(agency, "website/index.html", "");
  assert.throws(() => agency.approveDelivery("demo"), /página de inicio/);
  put(agency, "website/index.html", PAGE);
  put(agency, "website/nueva.html", "extra");
  assert.throws(() => agency.approveDelivery("demo"), /ha cambiado/);
  review(agency, "APPROVED");
  assert.equal(agency.approveDelivery("demo").status, "completed");
});

test("H02: no se aprueba un contenido que cambió durante la revisión; revisiones solapadas", (t) => {
  const { agency } = setup(t);
  const ids = built(agency);
  const stale = agency.requestReview({ projectId: "demo" }).id;
  put(agency, "website/index.html", "<h1>BBBB</h1>");
  assert.throws(() => review(agency, "APPROVED", stale), /ha cambiado/);

  const first = agency.requestReview({ projectId: "demo" }).id;
  review(agency, "APPROVED");
  review(agency, "CHANGES_REQUIRED", first);
  agency.completeTask(ids.review);
  assert.throws(() => agency.startTask(ids.delivery), /no está aprobada/);
  review(agency, "APPROVED");
  agency.requestReview({ projectId: "demo" });
  assert.throws(() => agency.startTask(ids.delivery), /no está aprobada/);
});

test("H03: la evidencia de una revisión no se puede reemplazar", (t) => {
  const { agency, root } = setup(t);
  const ids = built(agency);
  const id = review(agency, "APPROVED");
  const { reportPath } = agency.getReview(id);
  const paths = [reportPath, "review.md", "REVIEW.MD", "review.md.", "Reviews/x.md", `reviews./${id}/report.md`];
  for (const path of paths) {
    assert.throws(() => put(agency, path, "changed"), /revisi|fuera del proyecto/i, path);
  }
  assert.match(agency.readReport(id)!, /Informe/);

  readyToApprove(agency, ids);
  writeFileSync(join(root, "projects", "demo", reportPath), "changed"); // edición fuera del núcleo
  assert.throws(() => agency.readReport(id), /alterado/);
  assert.throws(() => agency.approveDelivery("demo"), /alterado/);
});

test("H04: la migración separa los informes y no da por buena la evidencia antigua", (t) => {
  const { root, agency, connect } = setup(t);
  agency.close();
  const file = join(root, "data", "agencyos.db");
  rmSync(file);
  const old = new DatabaseSync(file);
  old.exec(MIGRATIONS[0]!);
  old.exec(`INSERT INTO projects VALUES ('demo','Demo','eco','draft','2026-01-01','2026-01-01');
    INSERT INTO reviews VALUES ('r-1','demo','orion','requested',NULL,'review.md','2026-01-01',NULL);
    INSERT INTO reviews VALUES ('r-2','demo','orion','completed','APPROVED','notas/propio.md','2026-01-02','2026-01-02');
    PRAGMA user_version = 1;`);
  old.close();
  mkdirSync(join(root, "projects", "demo", "notas"), { recursive: true });
  writeFileSync(join(root, "projects", "demo", "notas", "propio.md"), doc("Original"));

  const migrated = connect();
  assert.equal(migrated.getReview("r-1").reportPath, "reviews/r-1/report.md");
  assert.throws(() => review(migrated, "APPROVED", "r-1"), /ha cambiado/);
  migrated.completeReview("r-1", "CHANGES_REQUIRED");
  const first = migrated.readReport("r-1");
  review(migrated, "CHANGES_REQUIRED");
  assert.equal(migrated.readReport("r-1"), first);

  assert.equal(migrated.getReview("r-2").evidence, "pending");
  assert.equal(migrated.readReport("r-2"), null);
  assert.match(readFileSync(join(root, "projects", "demo", "notas", "propio.md"), "utf8"), /Original/);
  const db = new DatabaseSync(file);
  assert.equal(db.prepare("SELECT legacy_report_path AS p FROM reviews WHERE id = 'r-2'").get()?.p, "notas/propio.md");
  db.close();
});

test("H04: una base ya migrada a v2 también unifica las rutas", (t) => {
  const { root, agency, connect } = setup(t);
  agency.close();
  const file = join(root, "data", "agencyos.db");
  rmSync(file);
  const old = new DatabaseSync(file);
  old.exec(MIGRATIONS[0]!);
  old.exec(MIGRATIONS[1]!);
  old.exec(`INSERT INTO projects VALUES ('demo','Demo','eco','draft','2026-01-01','2026-01-01');
    INSERT INTO reviews VALUES ('r-1','client','demo','orion','completed','APPROVED','review.md','2026-01-01','2026-01-01');
    PRAGMA user_version = 2;`);
  old.close();
  const review1 = connect().getReview("r-1");
  assert.deepEqual([review1.reportPath, review1.evidence], ["reviews/r-1/report.md", "pending"]);
});

test("H02-A: los recursos anidados con nombre de carpeta generada se revisan", (t) => {
  const { agency } = setup(t);
  const ids = built(agency);
  const sources = [
    "website/public/dist/main.js", "website/assets/node_modules/lib.js",
    "website/src/.astro/pagina.astro", "website/src/dist",
  ];
  for (const path of sources) put(agency, path, "1");

  const during = agency.requestReview({ projectId: "demo" }).id;
  put(agency, sources[0]!, "2");
  assert.throws(() => review(agency, "APPROVED", during), /ha cambiado/);
  review(agency, "BLOCKED", during);

  review(agency, "APPROVED");
  readyToApprove(agency, ids);
  for (const path of sources) {
    put(agency, path, "3");
    assert.throws(() => agency.approveDelivery("demo"), /ha cambiado/, path);
    review(agency, "APPROVED");
  }
  // La salida generada en la raíz del sitio no invalida la aprobación.
  for (const path of ["website/dist/index.html", "website/node_modules/a.js", "website/.astro/types.d.ts"]) {
    put(agency, path, "generado");
  }
  assert.equal(agency.approveDelivery("demo").status, "completed");
});

test("H02-B: ninguna revisión abierta permite iniciar ni cerrar la entrega", (t) => {
  const { agency } = setup(t);
  const ids = built(agency);
  const requested = agency.requestReview({ projectId: "demo" }).id;
  review(agency, "APPROVED");
  agency.completeTask(ids.review);
  assert.throws(() => agency.startTask(ids.delivery), /revisión abierta/);

  agency.registerReport(requested, doc("Informe pendiente"));
  assert.throws(() => agency.startTask(ids.delivery), /revisión abierta/);

  // Una solicitud obsoleta se cierra sin aprobarla y después se revisa de nuevo.
  agency.completeReview(requested, "BLOCKED");
  assert.throws(() => agency.startTask(ids.delivery), /no está aprobada/);
  review(agency, "APPROVED");
  agency.startTask(ids.delivery);
  put(agency, "delivery.md", doc("Entrega"));
  agency.reviewTask(ids.delivery);

  const late = agency.requestReview({ projectId: "demo" }).id;
  review(agency, "APPROVED");
  assert.throws(() => agency.approveDelivery("demo"), /revisión abierta/);
  review(agency, "BLOCKED", late);
  review(agency, "APPROVED");
  assert.equal(agency.approveDelivery("demo").status, "completed");
});
