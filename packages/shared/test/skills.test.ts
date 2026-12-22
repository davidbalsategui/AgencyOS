import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import agents from "@agencyos/shared/agents.json" with { type: "json" };
import skills from "@agencyos/shared/skills.json" with { type: "json" };

const root = new URL("../../../", import.meta.url);

test("el registro de skills coincide con las carpetas y los agentes", () => {
  const ids = skills.map((s) => s.id);
  assert.equal(new Set(ids).size, 8);
  assert.deepEqual(readdirSync(new URL(".claude/skills/", root)).sort(), [...ids].sort());
  for (const skill of skills) {
    assert.ok(agents.some((a) => a.id === skill.agent), `${skill.id}: agente desconocido`);
    assert.ok(skill.name && skill.category && skill.origin);
    assert.match(skill.version, /^\d+\.\d+\.\d+$/);
  }
});

test("cada SKILL.md tiene formato válido", () => {
  for (const skill of skills) {
    assert.equal(skill.path, `.claude/skills/${skill.id}/SKILL.md`);
    const text = readFileSync(new URL(skill.path, root), "utf8").replaceAll("\r\n", "\n");
    const front = /^---\nname: (.+)\ndescription: "(.+)"\n---\n/.exec(text);
    assert.equal(front?.[1], skill.id);
    assert.equal(front?.[2], skill.description);
    for (const section of ["Entrada", "Pasos", "Salida", "Verificación"]) {
      assert.ok(text.includes(`\n## ${section}\n`), `${skill.id}: falta ${section}`);
    }
    assert.ok(text.trimEnd().split("\n").length <= 45, `${skill.id}: más de 45 líneas`);
  }
});
