// Recorrido integral en una raíz temporal: proyecto, flujo, traspaso, revisión y reinicio.
// El informe es un dato de prueba: no representa una revisión real de Codex.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openAgency } from "@agencyos/core";

test("el estado completo sobrevive al reinicio", (t) => {
  const root = mkdtempSync(join(tmpdir(), "agencyos-integral-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  let agency = openAgency({ root, origin: "test" });
  const client = agency.createClient({ name: "Cliente Integral" });
  agency.createProject({ name: "Integral", clientId: client.id });
  agency.planWorkflow("integral");
  const [first, second] = agency.listTasks({ projectId: "integral" });
  assert.throws(() => agency.startTask(second!.id), /depend|pendiente|asign/i);
  agency.assignTask(first!.id, "atlas");
  agency.startTask(first!.id);
  agency.writeDeliverable("integral", "brief.md", "# Brief\n\nProyecto ficticio para comprobar la persistencia del núcleo tras un reinicio.");
  agency.completeTask(first!.id);
  const review = agency.requestReview({ projectId: "integral" });
  agency.recordObservation({ sessionId: "s", kind: "session_start" });
  const before = {
    tasks: agency.listTasks({ projectId: "integral" }),
    events: agency.listEvents({ projectId: "integral" }).length,
    progress: agency.projectProgress("integral"),
  };
  agency.close();

  agency = openAgency({ root, origin: "test" });
  try {
    assert.deepEqual(agency.listTasks({ projectId: "integral" }), before.tasks);
    assert.equal(agency.listEvents({ projectId: "integral" }).length, before.events);
    assert.deepEqual(agency.projectProgress("integral"), before.progress);
    assert.equal(agency.getReview(review.id).status, "requested");
    assert.equal(agency.listObservations().length, 1);
    assert.equal(agency.listClients()[0]!.projects, 1);
  } finally {
    agency.close();
  }
});
