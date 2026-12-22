// Regresiones de M01–M04 y M06 (reviews/core.md). Datos ficticios en raíces temporales.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { openAgency, type Stage, type Task } from "@agencyos/core";

const doc = (title: string) => `# ${title}\n\n${"Contenido ficticio de prueba. ".repeat(5)}\n`;

function setup(t: TestContext, mode = "eco") {
  const root = mkdtempSync(join(tmpdir(), "agencyos-debt-"));
  const agency = openAgency({ root, origin: "test" });
  t.after(() => { agency.close(); rmSync(root, { recursive: true, force: true }); });
  agency.createProject({ name: "Demo", mode });
  return { agency, root };
}
type Agency = ReturnType<typeof setup>["agency"];
const byStage = (tasks: Task[]) => new Map(tasks.map((task) => [task.stage as Stage, task]));

function produce(agency: Agency, task: Task) {
  agency.startTask(task.id);
  for (const path of task.outputFiles) {
    const file = path === "website/" ? "website/index.html" : path;
    agency.writeDeliverable("demo", file, path === "website/" ? "<h1>V1</h1>" : doc(task.title),
      { agentId: task.agentId!, overwrite: true });
  }
  agency.completeTask(task.id);
}

test("M01: una corrección sin cambios no puede darse por completada", (t) => {
  const { agency } = setup(t);
  const plan = byStage(agency.planWorkflow("demo"));
  for (const stage of ["brief", "copy", "frontend"] as const) produce(agency, plan.get(stage)!);
  const review = agency.requestReview({ projectId: "demo" });
  agency.registerReport(review.id, doc("Informe ficticio"));
  agency.completeReview(review.id, "CHANGES_REQUIRED");
  const { taskId } = agency.requestCorrection({ reviewId: review.id, summary: "Cambiar el titular" });
  agency.startTask(taskId);
  assert.throws(() => agency.completeTask(taskId), /no ha cambiado/);
  agency.writeDeliverable("demo", "website/index.html", "<h1>V2</h1>", { agentId: "axel" });
  assert.equal(agency.completeTask(taskId).status, "completed");
});

test("M02: disponibilidad, traspaso e inicio coinciden", (t) => {
  const { agency } = setup(t);
  const plan = byStage(agency.planWorkflow("demo"));
  const brief = plan.get("brief")!.id;
  const copy = plan.get("copy")!.id;
  agency.cancelTask(brief);
  agency.removeDependency(copy, brief);
  assert.equal(agency.workflowStatus("demo").tasks.find((task) => task.id === copy)!.ready, false);
  assert.throws(() => agency.startTask(copy), /brief\.md no existe/);
  assert.throws(() => agency.createHandoff({ taskId: copy, fromAgent: "atlas", summary: "x" }), /brief\.md/);

  agency.writeDeliverable("demo", "brief.md", doc("Brief"));
  agency.blockTask(copy, "falta un dato");
  assert.throws(() => agency.createHandoff({ taskId: copy, fromAgent: "atlas", summary: "x" }), /reábrela/);
});

test("M03: dos agentes no se pisan la web", (t) => {
  const { agency } = setup(t, "standard");
  const plan = byStage(agency.planWorkflow("demo", { include: ["backend"] }));
  agency.writeDeliverable("demo", "website/index.html", "<h1>Axel</h1>", { agentId: "axel" });
  assert.throws(() => agency.writeDeliverable("demo", "website/index.html", "<h1>Kai</h1>", { agentId: "kai" }),
    /tarea en curso/);
  const extra = agency.createTask({ projectId: "demo", title: "a", agentId: "axel", outputFiles: ["website/"] });
  const other = agency.createTask({ projectId: "demo", title: "b", agentId: "kai", outputFiles: ["website/api/"] });
  agency.startTask(extra.id);
  assert.throws(() => agency.startTask(other.id), /ya está escribiendo/);
  agency.writeDeliverable("demo", "website/index.html", "<h1>Axel 2</h1>", { agentId: "axel" });
  assert.ok(plan.get("backend"));
});

test("M04: un registro de informe fallido no deja archivos", (t) => {
  const { agency, root } = setup(t);
  agency.writeDeliverable("demo", "brief.md", doc("Brief"));
  const review = agency.requestReview({ projectId: "demo" });
  mkdirSync(join(root, "projects", "demo", "review.md"));
  assert.throws(() => agency.registerReport(review.id, doc("Informe ficticio")));
  assert.equal(existsSync(join(root, "projects", "demo", review.reportPath)), false);
  assert.equal(agency.getReview(review.id).status, "requested");
});

test("M06: cada etapa recibe lo que necesita y SEO se aplica antes de revisar", (t) => {
  const { agency } = setup(t, "standard");
  const plan = byStage(agency.planWorkflow("demo", { include: ["backend"] }));
  const inputs = (stage: Stage) => plan.get(stage)!.inputFiles;
  assert.ok(inputs("copy").includes("design.md"));
  assert.ok(inputs("backend").includes("copy.md"));
  assert.ok(inputs("seo").includes("strategy.md") && !inputs("seo").includes("website/"));
  assert.ok(inputs("frontend").includes("seo.md"));
  assert.throws(() => agency.startTask(plan.get("frontend")!.id), /Faltan dependencias/);
  assert.ok(plan.get("review")!.acceptanceCriteria.some((c) => /seo\.md/.test(c)));
});
