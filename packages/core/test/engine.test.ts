import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { type Agency, openAgency } from "@agencyos/core";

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

test("crea, actualiza y archiva proyectos validando estados y duplicados", (t) => {
  const { agency, root } = setup(t);
  const project = agency.createProject({ name: "Panadería Río" });
  assert.equal(project.id, "panaderia-rio");
  assert.deepEqual([project.status, project.mode], ["draft", "eco"]);
  assert.ok(existsSync(join(root, "projects", "panaderia-rio")));
  assert.throws(() => agency.createProject({ name: "Panadería Río" }), /Ya existe/);
  assert.throws(() => agency.createProject({ name: "x", id: "../fuera" }), /no válido/);
  assert.throws(() => agency.createProject({ name: "x", id: "con" }), /no válido/);
  assert.throws(() => agency.createProject({ name: "x", mode: "turbo" }), /Modo/);
  assert.throws(() => agency.updateProject(project.id, { status: "completed" }), /no permitida/);
  assert.equal(agency.updateProject(project.id, { status: "planning", mode: "standard" }).mode, "standard");

  agency.archiveProject(project.id);
  assert.equal(agency.listProjects().length, 0);
  assert.equal(agency.listProjects({ includeArchived: true }).length, 1);
  assert.throws(() => agency.createTask({ projectId: project.id, title: "tarde" }), /archivado/);
});

test("no reutiliza una carpeta de cliente sin registrar", (t) => {
  const { agency, root } = setup(t);
  mkdirSync(join(root, "projects", "ajeno"), { recursive: true });
  assert.throws(() => agency.createProject({ name: "Ajeno" }), /no está registrada/);
  assert.equal(agency.listProjects().length, 0);
});

test("flujo Luna → Axel: dependencias, eventos, agentes y persistencia", (t) => {
  const { agency, connect } = setup(t);
  const { id: projectId } = agency.createProject({ name: "Demo" });
  const design = agency.createTask({ projectId, title: "Diseño", agentId: "luna", priority: "high" });
  const build = agency.createTask({ projectId, title: "Maquetar", dependsOn: [design.id] });
  assert.equal(build.status, "pending");
  assert.throws(() => agency.startTask(build.id), /pending → working/);
  assert.equal(agency.assignTask(build.id, "axel").status, "assigned");

  // Asignada no significa en ejecución.
  assert.equal(agency.agentStatus("axel").state, "idle");
  assert.equal(agency.agentStatus("axel").evidence, null);
  assert.throws(() => agency.startTask(build.id), /Faltan dependencias/);

  agency.startTask(design.id);
  assert.deepEqual([agency.agentStatus("luna").state, agency.agentStatus("luna").evidence], ["working", "declared"]);
  agency.writeDeliverable(projectId, "design.md", "# Diseño demo\n");
  agency.completeTask(design.id);
  agency.startTask(build.id);
  agency.waitTask(build.id);
  assert.equal(agency.agentStatus("axel").state, "waiting");
  agency.startTask(build.id);
  agency.reviewTask(build.id);
  agency.close();

  const reopened = connect();
  assert.equal(reopened.getTask(build.id).status, "reviewing");
  assert.equal(reopened.readDeliverable(projectId, "design.md"), "# Diseño demo\n");
  assert.equal(reopened.projectProgress(projectId).percent, 50);
  reopened.completeTask(build.id);
  assert.equal(reopened.projectProgress(projectId).percent, 100);
  assert.equal(reopened.agentStatus("luna").state, "completed");
  assert.equal(reopened.agentStatus("orion").state, "offline");
  assert.equal(reopened.agentStatus("nova").lastActivityAt, null);

  const events = reopened.listEvents({ projectId }).reverse();
  assert.deepEqual(events.map((e) => e.type), [
    "project_created", "task_created", "task_assigned", "task_created", "task_assigned", "task_started",
    "task_completed", "task_started", "task_started", "task_completed",
  ]);
  assert.ok(events.every((e) => e.origin === "test" && e.id && e.createdAt));
  assert.equal(reopened.listEvents({ origin: "observed" }).length, 0);
  assert.equal(reopened.listEvents({ agentId: "luna", limit: 1 })[0]?.type, "task_completed");
});

test("rechaza transiciones inválidas y permite bloquear, fallar, reabrir y cancelar", (t) => {
  const { agency } = setup(t);
  const { id: projectId } = agency.createProject({ name: "Demo" });
  const { id } = agency.createTask({ projectId, title: "Textos" });
  assert.throws(() => agency.completeTask(id), /pending → completed/);
  assert.throws(() => agency.assignTask(id, "nadie"), /Agente desconocido/);
  assert.throws(() => agency.createTask({ projectId, title: " " }), /vacío/);
  assert.throws(() => agency.createTask({ projectId, title: "x", priority: "urgent" }), /Prioridad/);
  assert.equal(agency.blockTask(id, "falta el briefing").status, "blocked");
  assert.equal(agency.reopenTask(id).status, "pending");
  agency.assignTask(id, "leo");
  agency.startTask(id);
  assert.throws(() => agency.assignTask(id, "nova"), /No se puede asignar/);
  assert.throws(() => agency.archiveProject(projectId), /en curso/);
  agency.failTask(id);
  assert.equal(agency.agentStatus("leo").state, "blocked");
  assert.equal(agency.reopenTask(id).status, "assigned");
  agency.cancelTask(id);
  assert.throws(() => agency.startTask(id), /cancelled → working/);
  assert.equal(agency.listTasks({ open: true }).length, 0);
});

test("impide ciclos, duplicados y dependencias entre proyectos; no deja restos", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Uno" });
  agency.createProject({ name: "Dos" });
  const a = agency.createTask({ projectId: "uno", title: "a" });
  const b = agency.createTask({ projectId: "uno", title: "b", dependsOn: [a.id] });
  const c = agency.createTask({ projectId: "uno", title: "c", dependsOn: [b.id] });
  assert.throws(() => agency.addDependency(a.id, c.id), /circular/);
  assert.throws(() => agency.addDependency(a.id, a.id), /sí misma/);
  assert.throws(() => agency.addDependency(b.id, a.id), /ya existe/);
  const events = agency.listEvents().length;
  assert.throws(() => agency.createTask({ projectId: "dos", title: "d", dependsOn: [a.id] }), /mismo proyecto/);
  assert.equal(agency.listTasks({ projectId: "dos" }).length, 0);
  assert.equal(agency.listEvents().length, events);

  const d = agency.createTask({ projectId: "uno", title: "d", optionalDependsOn: [a.id], agentId: "kai" });
  assert.equal(agency.startTask(d.id).status, "working");
  agency.removeDependency(b.id, a.id);
  assert.equal(agency.listDependencies(b.id).length, 0);
});

test("aísla los archivos de cada cliente", (t) => {
  const { agency, root } = setup(t);
  agency.createProject({ name: "Uno" });
  agency.createProject({ name: "Dos" });
  for (const path of ["../dos/brief.md", "..\\dos\\brief.md", join(root, "x.md"), "website/../../dos/x", ".", "a.md:oculto"]) {
    assert.throws(() => agency.writeDeliverable("uno", path, "x"), /fuera del proyecto/, path);
  }
  symlinkSync(join(root, "projects", "dos"), join(root, "projects", "uno", "website"), "junction");
  assert.throws(() => agency.writeDeliverable("uno", "website/index.html", "x"), /fuera del proyecto/);
  assert.equal(agency.readDeliverable("dos", "index.html"), null);
  assert.throws(() => agency.readDeliverable("tres", "brief.md"), /No existe/);
});

test("registra revisiones sin ejecutar al revisor", (t) => {
  const { agency } = setup(t);
  agency.createProject({ name: "Uno" });
  const review = agency.requestReview({ projectId: "uno" });
  assert.deepEqual([review.status, review.reviewer, review.reportPath, review.verdict],
    ["requested", "orion", "review.md", null]);
  assert.throws(() => agency.requestReview({ projectId: "uno", reportPath: "../x.md" }), /fuera del proyecto/);
  assert.throws(() => agency.completeReview(review.id, "OK"), /Veredicto/);
  assert.equal(agency.completeReview(review.id, "CHANGES_REQUIRED").status, "completed");
  assert.throws(() => agency.completeReview(review.id, "APPROVED"), /ya está cerrada/);
  assert.equal(agency.listEvents({ agentId: "orion" }).length, 2);
});

test("la base de datos aplica claves foráneas, restricciones y versión de esquema", (t) => {
  const { agency, root, connect } = setup(t);
  agency.createProject({ name: "Uno" });
  agency.close();
  const db = new DatabaseSync(join(root, "data", "agencyos.db"));
  db.exec("PRAGMA foreign_keys = ON");
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
  assert.throws(() => db.exec("UPDATE projects SET status = 'raro'"), /CHECK/);
  assert.throws(() => db.exec("DELETE FROM projects"), /FOREIGN KEY/);
  db.exec("PRAGMA user_version = 99");
  db.close();
  assert.throws(connect, /más reciente/);
});

test("la CLI opera sobre AGENCYOS_HOME y devuelve errores legibles", (t) => {
  const { root } = setup(t);
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  const agency = (...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", env: { ...process.env, AGENCYOS_HOME: root } });

  assert.equal(agency("project", "create", "Demo CLI").status, 0);
  const task = JSON.parse(agency("task", "create", "demo-cli", "Portada", "--agent", "luna", "--json").stdout);
  assert.equal(agency("task", "start", task.id).status, 0);
  assert.equal(agency("task", "complete", task.id).status, 0);
  assert.match(agency("project", "status", "demo-cli").stdout, /Progreso: 100%/);
  assert.match(agency("agents", "status", "luna").stdout, /Luna +completed/);
  assert.match(agency("activity").stdout, /manual +task_completed/);
  const failed = agency("task", "start", task.id);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /^Error: Transición/m);
});
