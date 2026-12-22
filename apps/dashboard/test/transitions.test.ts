// Contrasta con el núcleo que cada acción ofrecida por el panel es aceptada.
import { type Agency, openAgency } from "@agencyos/core";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { canAssign, offeredActions, type TaskAction } from "../lib/transitions.ts";

const root = mkdtempSync(join(tmpdir(), "agencyos-dash-"));
const agency = openAgency({ root, origin: "test" });
after(() => {
  agency.close();
  rmSync(root, { recursive: true, force: true });
});
const project = agency.createProject({ name: "Demo transiciones" });

const PATHS: Record<string, (keyof Agency)[]> = {
  pending: [], assigned: [], working: ["startTask"], waiting: ["startTask", "waitTask"],
  reviewing: ["startTask", "reviewTask"], blocked: ["blockTask"], failed: ["startTask", "failTask"],
  completed: ["startTask", "completeTask"], cancelled: ["cancelTask"],
};
const RUN: Partial<Record<TaskAction, keyof Agency>> = {
  start: "startTask", resume: "startTask", wait: "waitTask", review: "reviewTask", complete: "completeTask",
  block: "blockTask", fail: "failTask", reopen: "reopenTask", cancel: "cancelTask",
};
const call = (name: keyof Agency, id: string) => (agency[name] as (taskId: string) => unknown)(id);

function taskIn(status: string): string {
  const { id } = agency.createTask({ projectId: project.id, title: status, agentId: status === "pending" ? undefined : "axel" });
  for (const step of PATHS[status]) call(step, id);
  assert.equal(agency.getTask(id).status, status);
  return id;
}

test("las acciones ofrecidas son válidas y las omitidas no", () => {
  for (const status of Object.keys(PATHS)) {
    const offered = offeredActions({ status: status as never });
    for (const [action, method] of Object.entries(RUN)) {
      // start y resume comparten método.
      if (offered.some((o) => RUN[o] === method)) {
        if (offered.includes(action as TaskAction)) assert.doesNotThrow(() => call(method, taskIn(status)), `${status}:${action}`);
      } else {
        assert.throws(() => call(method, taskIn(status)), `${status}:${action}`);
      }
    }
    const id = taskIn(status);
    if (canAssign(status as never)) assert.doesNotThrow(() => agency.assignTask(id, "kai"), status);
    else assert.throws(() => agency.assignTask(id, "kai"), status);
  }
});

test("no ofrece iniciar con dependencias ni completar una entrega sin aprobación", () => {
  assert.ok(!offeredActions({ status: "assigned", waitingOn: 1 }).includes("start"));
  assert.ok(!offeredActions({ status: "working", stage: "delivery" }).includes("complete"));
  assert.ok(offeredActions({ status: "reviewing", stage: "delivery" }).includes("approve"));
  assert.ok(!offeredActions({ status: "reviewing", stage: "delivery", deliveryBlocker: "x" }).includes("approve"));
});
