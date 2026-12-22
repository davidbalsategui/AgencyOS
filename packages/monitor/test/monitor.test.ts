// Adaptador de hooks e instalador. Entradas sintéticas: no prueban la integración real.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { openAgency } from "@agencyos/core";
import { normalize } from "../src/adapter.ts";
import { EVENTS, install, uninstall } from "../src/install.ts";

function folder(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "agencyos-hook-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}
const hook = fileURLToPath(new URL("../src/hook.ts", import.meta.url));
const run = (home: string, input: string) =>
  spawnSync(process.execPath, [hook], { input, encoding: "utf8", env: { ...process.env, AGENCYOS_HOME: home } });

test("solo conserva campos permitidos", () => {
  const out = normalize({
    hook_event_name: "PreToolUse", session_id: "s1", tool_name: "Read", tool_use_id: "t1",
    agent_id: "a1", agent_type: "nova", tool_input: { file_path: "secreto.txt" }, prompt: "no guardar",
    transcript_path: "x", cwd: "y",
  });
  assert.deepEqual(out, {
    sessionId: "s1", kind: "tool_start", agentRef: "a1", agentType: "nova", tool: "Read", toolUseId: "t1", model: undefined,
  });
  assert.equal(normalize({ hook_event_name: "UserPromptSubmit", session_id: "s1" }), null);
  assert.equal(normalize({ hook_event_name: "Stop" }), null);
  assert.equal(normalize("texto"), null);
});

test("el hook registra la observación y nunca falla ni escribe en la salida", (t) => {
  const home = folder(t);
  const event = { hook_event_name: "SubagentStart", session_id: "s1", agent_id: "a1", agent_type: "sage" };
  for (const input of [JSON.stringify(event), "{roto", ""]) {
    const result = run(home, input);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "");
  }
  const agency = openAgency({ root: home, origin: "test" });

  const seen = agency.listObservations().map((o) => [o.agentId, o.kind]);
  agency.close();
  assert.deepEqual(seen, [["sage", "subagent_start"]]);
});

test("instalar y desinstalar es reversible y respeta la configuración ajena", (t) => {
  const file = join(folder(t), "settings.local.json");
  const foreign = { permissions: { allow: ["Bash(ls)"] }, hooks: { Stop: [{ hooks: [{ type: "command", command: "otro" }] }] } };
  writeFileSync(file, JSON.stringify(foreign));
  install(file);
  install(file);
  const installed = JSON.parse(readFileSync(file, "utf8"));
  for (const event of EVENTS) assert.equal(installed.hooks[event].filter((g: object) => JSON.stringify(g).includes("monitor/src/hook.ts")).length, 1, event);
  assert.equal(installed.hooks.PreToolUse[0].hooks[0].async, true);
  uninstall(file);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), foreign);
});
