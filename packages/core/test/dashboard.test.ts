// Clientes, actividad observada y vigencia de revisiones. Datos ficticios en raíces temporales.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { openAgency } from "@agencyos/core";

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "agencyos-"));
  const agency = openAgency({ root, origin: "test" });
  t.after(() => { agency.close(); rmSync(root, { recursive: true, force: true }); });
  return agency;
}

test("clientes: alta, vínculo con proyectos y validación", (t) => {
  const agency = setup(t);
  const client = agency.createClient({ name: "Cliente Ficticio", sector: "Salud" });
  assert.equal(client.id, "cliente-ficticio");
  assert.throws(() => agency.createClient({ name: "Cliente Ficticio" }), /Ya existe/);
  assert.throws(() => agency.createClient({ name: "  " }), /nombre/i);
  agency.createProject({ name: "Uno", clientId: client.id });
  agency.createProject({ name: "Dos" });
  assert.throws(() => agency.assignClient("dos", "nadie"), /No existe/);
  assert.equal(agency.assignClient("dos", client.id).clientId, client.id);
  assert.equal(agency.assignClient("dos", null).clientId, null);
  assert.deepEqual(agency.listClients().map((c) => [c.id, c.projects]), [["cliente-ficticio", 1]]);
});

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 10, minute)).toISOString();
const state = (agency: ReturnType<typeof setup>, agent: string, minute: number) =>
  agency.liveActivity(at(minute)).find((a) => a.agentId === agent)?.active ?? false;

test("actividad observada: subagentes, duplicados, cierre y caducidad", (t) => {
  const agency = setup(t);
  const start = { sessionId: "s1", kind: "subagent_start", agentRef: "a1", agentType: "nova", at: at(0) };
  assert.equal(agency.recordObservation(start), true);
  assert.equal(agency.recordObservation(start), false);
  assert.equal(state(agency, "nova", 1), true);
  assert.equal(state(agency, "nova", 30), false, "sin señales caduca");
  agency.recordObservation({ ...start, kind: "subagent_stop", at: at(2) });
  assert.equal(state(agency, "nova", 3), false);

  // La sesión principal es Atlas; un subagente ajeno a la agencia no se atribuye a nadie.
  agency.recordObservation({ sessionId: "s1", kind: "tool_start", tool: "Read", toolUseId: "u1", at: at(3) });
  agency.recordObservation({ sessionId: "s1", kind: "subagent_start", agentRef: "x", agentType: "general-purpose", at: at(3) });
  assert.equal(state(agency, "atlas", 4), true);
  assert.equal(agency.liveActivity(at(4)).filter((a) => a.active).length, 1);

  agency.recordObservation({ sessionId: "s1", kind: "subagent_start", agentRef: "a2", agentType: "leo", at: at(5) });
  agency.recordObservation({ sessionId: "s1", kind: "session_end", at: at(6) });
  assert.equal(state(agency, "leo", 7), false, "una sesión cerrada no deja agentes activos");
  assert.equal(state(agency, "atlas", 7), false);
  assert.throws(() => agency.recordObservation({ sessionId: "s1", kind: "inventado" }), /Tipo de observación/);
  assert.equal(agency.listObservations({ limit: 2 }).length, 2);
});

test("una revisión queda obsoleta cuando cambia el contenido", (t) => {
  const agency = setup(t);
  agency.createProject({ name: "Demo" });
  agency.writeDeliverable("demo", "brief.md", "# Brief\n\nPrueba.");
  const review = agency.requestReview({ projectId: "demo" });
  assert.equal(agency.reviewIsStale(review.id), false);
  agency.writeDeliverable("demo", "brief.md", "# Brief\n\nCambiado.", { overwrite: true });
  assert.equal(agency.reviewIsStale(review.id), true);
});

test("las observaciones antiguas se purgan al iniciar una sesión", (t) => {
  const agency = setup(t);
  agency.recordObservation({ sessionId: "vieja", kind: "session_start", at: "2020-01-01T00:00:00.000Z" });
  agency.recordObservation({ sessionId: "nueva", kind: "session_start" });
  assert.deepEqual(agency.listObservations().map((o) => o.sessionId), ["nueva"]);
});

test("una señal rezagada no reabre un subagente ya terminado", (t) => {
  const agency = setup(t);
  const nova = { sessionId: "s", agentRef: "a1", agentType: "nova" };
  agency.recordObservation({ ...nova, kind: "subagent_start", at: at(0) });
  agency.recordObservation({ ...nova, kind: "subagent_stop", at: at(1) });
  agency.recordObservation({ ...nova, kind: "tool_end", toolUseId: "u1", at: at(2) });
  agency.recordObservation({ ...nova, kind: "tool_start", toolUseId: "u2", at: at(2) });
  assert.equal(state(agency, "nova", 3), false);
  // La sesión principal: el fin rezagado de una herramienta no la reactiva tras «stop».
  agency.recordObservation({ sessionId: "s", kind: "stop", at: at(3) });
  agency.recordObservation({ sessionId: "s", kind: "tool_end", toolUseId: "u3", at: at(4) });
  assert.equal(state(agency, "atlas", 5), false);
  // Si el subagente se reanuda, vuelve a contar.
  agency.recordObservation({ ...nova, kind: "subagent_start", at: at(6) });
  assert.equal(state(agency, "nova", 7), true);
});
