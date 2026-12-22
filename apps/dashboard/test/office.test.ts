import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activityOf, AMBIENT_SPOTS, celebrates, findPath, FURNITURE, HEIGHT, isWalkable, STATIONS, WIDTH,
} from "../lib/office/world.ts";

test("mobiliario dentro del mapa y sin solaparse", () => {
  const taken = new Set<string>();
  for (const f of FURNITURE) {
    for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.d; y++) {
      assert.ok(x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT, `${f.kind} fuera en ${x},${y}`);
      assert.ok(!taken.has(`${x},${y}`), `${f.kind} solapa en ${x},${y}`);
      taken.add(`${x},${y}`);
    }
  }
});

test("los ocho puestos llegan a los lugares de descanso sin atravesar muebles", () => {
  assert.equal(Object.keys(STATIONS).length, 8);
  for (const [agent, { seat }] of Object.entries(STATIONS)) {
    for (const spot of AMBIENT_SPOTS) {
      assert.ok(isWalkable(...spot), `lugar ocupado ${spot}`);
      const path = findPath(seat, spot);
      assert.ok(path.length > 1, `${agent} no llega a ${spot}`);
      for (const tile of path.slice(1)) assert.ok(isWalkable(...tile), `${agent} atraviesa ${tile}`);
      assert.ok(findPath(spot, seat).length > 1);
    }
  }
});

test("los estados no inventan actividad", () => {
  assert.equal(activityOf("working"), "working");
  assert.equal(activityOf("assigned"), "waiting");
  assert.equal(activityOf("failed"), "blocked");
  assert.equal(activityOf("offline"), "idle");
  assert.equal(celebrates(undefined, 3), false);
  assert.equal(celebrates(2, 3), true);
  assert.equal(celebrates(3, 3), false);
});
