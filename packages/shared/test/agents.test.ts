import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import agents from "@agencyos/shared/agents.json" with { type: "json" };

const dir = new URL("../../../.claude/agents/", import.meta.url);

test("el registro tiene ocho identificadores y colores únicos", () => {
  assert.equal(agents.length, 8);
  assert.equal(new Set(agents.map((a) => a.id)).size, 8);
  assert.equal(new Set(agents.map((a) => a.color)).size, 8);
});

test("cada subagente del registro coincide con su archivo", () => {
  const subagents = agents.filter((a) => a.kind === "subagent");
  assert.deepEqual(
    readdirSync(dir).sort(),
    subagents.map((a) => `${a.id}.md`).sort(),
  );
  for (const agent of subagents) {
    const text = readFileSync(new URL(`${agent.id}.md`, dir), "utf8").replaceAll("\r\n", "\n");
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1];
    assert.ok(front, `${agent.id}: falta frontmatter`);
    const meta = Object.fromEntries(front.split("\n").map((l) => l.split(/: (.*)/s)));
    assert.equal(meta.name, agent.id);
    assert.equal(meta.model, agent.model);
    assert.ok(meta.description && meta.tools);
    assert.doesNotMatch(meta.tools, /\b(Agent|Task)\b/);
    assert.ok(text.trimEnd().split("\n").length <= 45, `${agent.id}: más de 45 líneas`);
  }
});

test("Orion es externo y no existe como subagente de Claude", () => {
  assert.equal(agents.find((a) => a.id === "orion")?.kind, "external");
  assert.equal(existsSync(new URL("orion.md", dir)), false);
});
