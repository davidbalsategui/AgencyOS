// Datos ficticios de prueba: ningún informe ni veredicto procede de un modelo real.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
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

const doc = (title: string) => `# ${title} (PRUEBA)\n\n${"Contenido ficticio de prueba para validar el flujo. ".repeat(5)}\n`;

const byStage = (tasks: Task[]) => new Map(tasks.map((task) => [task.stage as Stage, task]));

/** Inicia, escribe las salidas ficticias y completa. */
function produce(agency: Agency, task: Task) {
  agency.startTask(task.id);
  for (const path of task.outputFiles) {
    const file = path === "website/" ? "website/index.html" : path;
    const content = path === "website/" ? "<h1>PRUEBA</h1>" : doc(task.title);
    agency.writeDeliverable(task.projectId, file, content, { agentId: task.agentId!, overwrite: true });
  }
  return agency.completeTask(task.id);
}

function review(agency: Agency, projectId: string, verdict: string) {
  const { id } = agency.requestReview({ projectId });
  agency.registerReport(id, doc("Informe ficticio"));
  return agency.completeReview(id, verdict);
}

test("flujo STANDARD completo: dependencias, entregables, revisión y aprobación del propietario", (t) => {
  const { agency, connect, root } = setup(t);
  agency.createProject({ name: "Demo", mode: "standard" });
  const plan = byStage(agency.planWorkflow("demo"));
  assert.deepEqual([...plan.keys()],
    ["brief", "strategy", "design", "copy", "seo", "frontend", "review", "delivery"]);
  const deps = (stage: Stage) => agency.listDependencies(plan.get(stage)!.id)
    .map((d) => [...plan].find(([, task]) => task.id === d.dependsOnId)![0]);
  assert.deepEqual(deps("copy"), ["design"]);
  assert.deepEqual(deps("frontend"), ["seo"]);
  assert.deepEqual(deps("review"), ["frontend"]);
  assert.equal(agency.getProject("demo").status, "planning");
  assert.throws(() => agency.planWorkflow("demo"), /ya tiene un flujo/);
  assert.throws(() => agency.startTask(plan.get("strategy")!.id), /Faltan dependencias/);

  for (const stage of ["brief", "strategy", "design", "copy", "seo", "frontend"] as const) {
    produce(agency, plan.get(stage)!);
  }
  const reviewTask = plan.get("review")!;
  agency.startTask(reviewTask.id);
  assert.throws(() => agency.completeTask(reviewTask.id), /veredicto/);
  review(agency, "demo", "APPROVED");
  agency.completeTask(reviewTask.id);

  const delivery = plan.get("delivery")!;
  agency.startTask(delivery.id);
  agency.writeDeliverable("demo", "delivery.md", doc("Entrega"), { agentId: "atlas" });
  assert.throws(() => agency.completeTask(delivery.id), /propietario/);
  assert.throws(() => agency.approveDelivery("demo"), /pendiente de aprobación/);
  agency.reviewTask(delivery.id);
  agency.close();

  const reopened = connect();
  assert.equal(reopened.workflowStatus("demo").awaitingOwnerApproval, true);
  assert.deepEqual(reopened.getTask(delivery.id).outputFiles, ["delivery.md"]);
  assert.equal(reopened.approveDelivery("demo").status, "completed");
  assert.equal(reopened.projectProgress("demo").percent, 100);

  const events = reopened.listEvents({ projectId: "demo", limit: 500 });
  const count = (type: string) => events.filter((e) => e.type === type).length;
  assert.equal(count("deliverable_ready"), 8);
  assert.equal(count("task_completed"), 8);
  assert.equal(count("review_requested"), 1);
  assert.equal(count("review_completed"), 1);
  assert.equal(count("project_updated"), 1);
  assert.ok(events.every((e) => e.origin === "test"));
  assert.ok(existsSync(join(root, "projects", "demo", "review.md")));
});

test("flujo ECO sin backend: mínimo de etapas; backend y omisiones bajo demanda", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Eco" });
  const plan = byStage(agency.planWorkflow("eco"));
  assert.deepEqual([...plan.keys()], ["brief", "copy", "frontend", "review", "delivery"]);
  assert.match(plan.get("copy")!.description, /Modo ECO/);
  assert.deepEqual(plan.get("copy")!.inputFiles, ["brief.md"]);
  assert.deepEqual(agency.listDependencies(plan.get("frontend")!.id).map((d) => d.dependsOnId), [plan.get("copy")!.id]);
  assert.equal(agency.listTasks({ agentId: "kai" }).length, 0);

  agency.createProject({ name: "Con backend" });
  const other = byStage(agency.planWorkflow("con-backend", { include: ["backend"] }));
  assert.equal(other.get("backend")!.agentId, "kai");
  assert.deepEqual(agency.listDependencies(other.get("review")!.id).map((d) => d.dependsOnId),
    [other.get("backend")!.id]);
});

test("reutiliza el entregable existente de una etapa omitida", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Reuso", mode: "standard" });
  agency.writeDeliverable("reuso", "design.md", doc("Plantilla"));
  const plan = byStage(agency.planWorkflow("reuso", { skip: ["strategy", "design"] }));
  assert.deepEqual(plan.get("frontend")!.inputFiles, ["brief.md", "design.md", "copy.md", "seo.md"]);
  assert.deepEqual(plan.get("copy")!.inputFiles, ["brief.md", "design.md"]);
});

test("premium exige solicitud expresa y entregables más completos", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Lux", mode: "premium" });
  assert.throws(() => agency.planWorkflow("lux"), /solicitud expresa/);
  const plan = byStage(agency.planWorkflow("lux", { premium: true }));
  assert.equal(plan.get("strategy")!.acceptanceCriteria.length, 2);
  agency.startTask(plan.get("brief")!.id);
  agency.writeDeliverable("lux", "brief.md", `# Brief\n\n${"dato ".repeat(12)}`);
  assert.throws(() => agency.completeTask(plan.get("brief")!.id), /mínimo 200/);
  agency.createProject({ name: "Normal" });
  assert.throws(() => agency.planWorkflow("normal", { premium: true }), /modo eco/);
});

test("rechaza etapas incorrectas y entregables inexistentes o vacíos", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Demo" });
  assert.throws(() => agency.planWorkflow("demo", { include: ["video"] }), /Etapa/);
  assert.throws(() => agency.planWorkflow("demo", { skip: ["delivery"] }), /entrega/);
  assert.throws(() => agency.planWorkflow("demo", { include: ["seo"], skip: ["seo"] }), /a la vez/);
  assert.equal(agency.listTasks().length, 0);

  const plan = byStage(agency.planWorkflow("demo"));
  const brief = plan.get("brief")!.id;
  agency.startTask(brief);
  assert.throws(() => agency.completeTask(brief), /brief\.md no existe/);
  agency.writeDeliverable("demo", "brief.md", "# Brief\n");
  assert.throws(() => agency.completeTask(brief), /mínimo 40/);
  assert.match(agency.checkDeliverables(brief)[0]!.problem!, /mínimo/);
  assert.equal(agency.getTask(brief).status, "working");
  assert.equal(agency.listEvents().filter((e) => e.type === "deliverable_ready").length, 0);
  agency.writeDeliverable("demo", "brief.md", doc("Brief"), { agentId: "atlas" });
  agency.completeTask(brief);

  const build = plan.get("frontend")!.id;
  produce(agency, plan.get("copy")!);
  agency.startTask(build);
  agency.writeDeliverable("demo", "website/notas.txt", "sin página", { agentId: "axel" });
  assert.throws(() => agency.completeTask(build), /página de inicio/);
});

test("traspaso entre agentes: derivado de la tarea, con archivos comprobados y sin pisar entregables", (t) => {
  const { agency, connect } = setup(t);
  agency.createProject({ name: "Demo", mode: "standard" });
  const plan = byStage(agency.planWorkflow("demo"));
  const design = plan.get("design")!;
  const input = { taskId: design.id, fromAgent: "nova", summary: "Estrategia lista (PRUEBA)." };
  assert.throws(() => agency.createHandoff(input), /Faltan dependencias/);
  produce(agency, plan.get("brief")!);
  produce(agency, plan.get("strategy")!);
  assert.throws(() => agency.createHandoff({ ...input, fromAgent: "luna" }), /distintos/);
  assert.throws(() => agency.createHandoff({ ...input, summary: "x".repeat(401) }), /400/);

  const handoff = agency.createHandoff(input);
  assert.deepEqual([handoff.toAgent, handoff.status, handoff.inputFiles, handoff.outputFiles],
    ["luna", "assigned", ["brief.md", "strategy.md"], ["design.md"]]);
  assert.equal(handoff.dependencies[0]!.dependsOnId, plan.get("strategy")!.id);
  agency.startTask(design.id);
  agency.close();
  const reopened = connect();
  assert.equal(reopened.getHandoff(handoff.id).status, "working");
  assert.equal(reopened.listEvents().filter((e) => e.type === "handoff_created").length, 1);
  assert.equal(reopened.listEvents().filter((e) => e.type === "task_assigned").length, 8);

  assert.throws(() => reopened.writeDeliverable("demo", "strategy.md", "x", { agentId: "luna" }), /pertenece a nova/);
  assert.throws(() => reopened.writeDeliverable("demo", "./STRATEGY.md", "x"), /pertenece a nova/);
  reopened.writeDeliverable("demo", "strategy.md", doc("Revisada"), { agentId: "nova" });
  reopened.writeDeliverable("demo", "strategy.md", doc("Autorizada"), { overwrite: true });
});

test("cada cambio de estado registra un único evento", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Demo" });
  const { id } = agency.createTask({ projectId: "demo", title: "t", agentId: "leo" });
  const after = (action: () => unknown) => {
    const before = agency.listEvents({ limit: 500 }).length;
    action();
    return agency.listEvents({ limit: 500 }).slice(0, -before).map((e) => e.type);
  };
  assert.deepEqual(after(() => agency.assignTask(id, "leo")), []);
  assert.deepEqual(after(() => agency.blockTask(id)), ["task_blocked"]);
  assert.deepEqual(after(() => agency.reopenTask(id)), ["task_reopened"]);
  assert.throws(() => agency.reopenTask(id), /Solo se reabren/);
  agency.startTask(id);
  assert.deepEqual(after(() => agency.waitTask(id)), ["task_waiting"]);
  agency.startTask(id);
  assert.deepEqual(after(() => agency.reviewTask(id)), ["task_reviewing"]);
  assert.deepEqual(after(() => agency.cancelTask(id)), ["task_cancelled"]);
  assert.deepEqual(after(() => agency.updateProject("demo", {})), []);
  assert.deepEqual(after(() => agency.updateProject("demo", { mode: "standard" })), ["project_updated"]);
  assert.deepEqual(after(() => agency.archiveProject("demo")), ["project_archived"]);
});

test("revisiones de cliente y de AgencyOS: informe obligatorio y separadas", (t) => {
  const { agency, root } = setup(t);
  agency.createProject({ name: "Uno" });
  agency.createProject({ name: "Dos" });
  const client = agency.requestReview({ projectId: "uno" });
  const general = agency.requestReview({ scope: "Fase 05 (PRUEBA)" });
  assert.deepEqual([client.scope, general.scope, general.projectId], ["client", "agency", null]);
  assert.ok(existsSync(join(root, "projects", "uno", "reviews", client.id, "request.md")));
  assert.ok(existsSync(join(root, "reviews", general.id, "request.md")));
  assert.throws(() => agency.completeReview(client.id, "APPROVED"), /informe antes/);
  assert.throws(() => agency.registerReport(client.id, "ok"), /vacío/);
  assert.equal(agency.readReport(client.id), null);
  agency.registerReport(client.id, doc("Informe ficticio"));
  assert.throws(() => agency.completeReview(client.id, "OK"), /Veredicto/);
  agency.completeReview(client.id, "BLOCKED");
  assert.throws(() => agency.registerReport(client.id, doc("x")), /ya está cerrada/);
  assert.equal(agency.listReviews("uno").length, 1);
  assert.equal(agency.listReviews("dos").length, 0);
  assert.deepEqual(agency.listReviews().map((r) => r.id), [general.id]);
  assert.equal(agency.listEvents({ projectId: "dos" }).length, 1);
  assert.equal(agency.readDeliverable("dos", "review.md"), null);
});

test("límite de dos correcciones; la tercera requiere al propietario", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Demo" });
  const plan = byStage(agency.planWorkflow("demo"));
  for (const stage of ["brief", "copy", "frontend"] as const) produce(agency, plan.get(stage)!);
  agency.startTask(plan.get("review")!.id);

  const correct = (cycle: number) => {
    const { id } = review(agency, "demo", "CHANGES_REQUIRED");
    if (cycle === 1) agency.completeTask(plan.get("review")!.id);
    const correction = agency.requestCorrection({ reviewId: id, summary: "Fallo ficticio" });
    assert.equal(correction.cycle, cycle);
    assert.throws(() => agency.requestCorrection({ reviewId: id, summary: "otra" }), /Ya hay/);
    assert.match(agency.workflowStatus("demo").deliveryBlocker!, /no está aprobada/);
    agency.startTask(correction.taskId);
    agency.writeDeliverable("demo", "website/index.html", `<h1>PRUEBA ${cycle}</h1>`, { agentId: "axel", overwrite: true });
    agency.completeTask(correction.taskId);
  };
  correct(1);
  assert.throws(() => agency.startTask(plan.get("delivery")!.id), /no está aprobada/);
  correct(2);

  const third = review(agency, "demo", "CHANGES_REQUIRED").id;
  const request = () => agency.requestCorrection({ reviewId: third, summary: "Fallo ficticio" });
  assert.throws(request, /intervención del propietario/);
  assert.throws(request, /intervención del propietario/);
  assert.equal(agency.listEvents().filter((e) => e.type === "correction_limit_reached").length, 1);
  assert.equal(agency.listCorrections("demo").length, 2);
  const extra = agency.requestCorrection({ reviewId: third, summary: "Autorizada", ownerApproved: true });
  assert.deepEqual([extra.cycle, extra.ownerAuthorized], [3, true]);

  const approved = review(agency, "demo", "APPROVED").id;
  assert.throws(() => agency.requestCorrection({ reviewId: approved, summary: "x" }), /no pide cambios/);
  assert.match(agency.workflowStatus("demo").deliveryBlocker!, /correcciones abiertas/);
});

test("aislamiento: un flujo y sus traspasos no tocan a otro cliente", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Uno" });
  agency.createProject({ name: "Dos" });
  const uno = byStage(agency.planWorkflow("uno"));
  agency.planWorkflow("dos");
  produce(agency, uno.get("brief")!);
  assert.equal(agency.readDeliverable("dos", "brief.md"), null);
  assert.equal(agency.listHandoffs("dos").length, 0);
  assert.ok(agency.workflowStatus("dos").tasks.every((task) => task.status === "assigned"));
  assert.throws(() => agency.createTask({ projectId: "dos", title: "x", inputFiles: ["../uno/brief.md"] }),
    /fuera del proyecto/);
});

test("migra una base de la fase 04 sin perder eventos ni revisiones", (t) => {
  const { root, agency } = setup(t);
  agency.close();
  const file = join(root, "data", "agencyos.db");
  rmSync(file);
  const db = new DatabaseSync(file);
  db.exec(MIGRATIONS[0]!);
  db.exec(`INSERT INTO projects VALUES ('viejo','Viejo','eco','draft','2026-01-01','2026-01-01');
    INSERT INTO tasks (id, project_id, title, description, status, priority, created_at, updated_at)
      VALUES ('t-1','viejo','a','','pending','low','2026-01-01','2026-01-01');
    INSERT INTO events (id, project_id, task_id, type, origin, message, created_at)
      VALUES ('e-1','viejo','t-1','task_created','test','m','2026-01-01');
    INSERT INTO reviews VALUES ('r-1','viejo','orion','requested',NULL,'review.md','2026-01-01',NULL);
    PRAGMA user_version = 1;`);
  db.close();
  const migrated = openAgency({ root, origin: "test" });
  assert.deepEqual(migrated.getTask("t-1").outputFiles, []);
  assert.equal(migrated.listEvents()[0]!.id, "e-1");
  assert.equal(migrated.getReview("r-1").scope, "client");
  migrated.close();
});

test("la CLI recorre traspaso, revisión y veredicto", (t) => {
  const { root, agency: core } = setup(t);
  core.close();
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", env: { ...process.env, AGENCYOS_HOME: root } });

  run("project", "create", "Demo");
  assert.equal(run("workflow", "plan", "demo", "--skip", "brief").status, 0);
  const { tasks } = JSON.parse(run("workflow", "status", "demo", "--json").stdout);
  const copy = tasks.find((task: Task) => task.stage === "copy");
  const handoff = run("handoff", "create", copy.id, "--from", "atlas", "--summary", "PRUEBA");
  assert.match(handoff.stdout, /atlas → leo/);
  const review = JSON.parse(run("review", "request", "demo", "--json").stdout);
  const report = join(root, "informe.md");
  writeFileSync(report, doc("Informe ficticio"));
  assert.match(run("review", "verdict", review.id, "APPROVED").stderr, /informe antes/);
  assert.equal(run("review", "report", review.id, report).status, 0);
  assert.match(run("review", "verdict", review.id, "APPROVED").stdout, /completed  APPROVED/);
  assert.match(run("review", "list", "demo").stdout, /APPROVED/);
  assert.match(run("review", "request", "--agency").stdout, /agency  AgencyOS/);
  assert.match(run("delivery", "approve", "demo").stderr, /--owner/);
  assert.equal(run("deliverable", "check", copy.id).status, 1);
});
