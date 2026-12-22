import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import agents from "@agencyos/shared/agents.json" with { type: "json" };
import skills from "@agencyos/shared/skills.json" with { type: "json" };

const root = new URL("../../../", import.meta.url);

test("el registro de skills coincide con las carpetas y los agentes", () => {
  const ids = skills.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(readdirSync(new URL(".claude/skills/", root)).sort(), [...ids].sort());
  for (const skill of skills) {
    assert.ok(agents.some((a) => a.id === skill.agent), `${skill.id}: agente desconocido`);
    assert.ok(skill.name && skill.category && skill.origin);
  }
});

test("cada SKILL.md tiene formato válido", () => {
  for (const skill of skills.filter((s) => s.origin === "local")) {
    assert.match(skill.version, /^\d+\.\d+\.\d+$/);
    assert.equal(skill.path, `.claude/skills/${skill.id}/SKILL.md`);
    const text = readFileSync(new URL(skill.path, root), "utf8").replaceAll("\r\n", "\n");
    // Tras name y description pueden ir claves oficiales, p. ej. disable-model-invocation.
    const front = /^---\nname: (.+)\ndescription: "(.+)"\n(?:[a-z-]+: .+\n)*---\n/.exec(text);
    assert.equal(front?.[1], skill.id);
    assert.equal(front?.[2], skill.description);
    for (const section of ["Entrada", "Pasos", "Salida", "Verificación"]) {
      assert.ok(text.includes(`\n## ${section}\n`), `${skill.id}: falta ${section}`);
    }
    assert.ok(text.trimEnd().split("\n").length <= 45, `${skill.id}: más de 45 líneas`);
  }
});

test("cada skill externa conserva procedencia y licencia", () => {
  const external = skills.filter((s) => s.origin !== "local");
  assert.ok(external.length <= 4);
  for (const skill of external) {
    assert.equal(skill.path, `.claude/skills/${skill.id}/SKILL.md`);
    const text = readFileSync(new URL(skill.path, root), "utf8").replaceAll("\r\n", "\n");
    assert.match(text, new RegExp(`^---\\nname: ${skill.id}\\n`));
    assert.match(skill.commit ?? "", /^[0-9a-f]{40}$/);
    assert.ok(skill.license);
    const files = readdirSync(new URL(`.claude/skills/${skill.id}/`, root));
    assert.ok(files.some((f) => f.startsWith("LICENSE")), `${skill.id}: falta licencia`);
  }
});
