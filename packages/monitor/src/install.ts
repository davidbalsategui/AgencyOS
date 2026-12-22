// Añade o retira los hooks en la configuración LOCAL del proyecto (.claude/settings.local.json).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const EVENTS = [
  "SessionStart", "SessionEnd", "SubagentStart", "SubagentStop", "PreToolUse", "PostToolUse", "Stop",
] as const;
const SCRIPT = "packages/monitor/src/hook.ts";

type Settings = { hooks?: Record<string, unknown[]> } & Record<string, unknown>;

export const hookSettings = (script = `\${CLAUDE_PROJECT_DIR}/${SCRIPT}`): Settings => ({
  hooks: Object.fromEntries(EVENTS.map((event) =>
    [event, [{ hooks: [{ type: "command", command: "node", args: [script], async: true, timeout: 10 }] }]])),
});

const read = (file: string): Settings => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {});
const ours = (group: unknown) => JSON.stringify(group).includes(SCRIPT);

function write(file: string, settings: Settings): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
}

export function uninstall(file: string): void {
  const settings = read(file);
  for (const [event, groups] of Object.entries(settings.hooks ?? {})) {
    settings.hooks![event] = groups.filter((g) => !ours(g));
    if (!settings.hooks![event]!.length) delete settings.hooks![event];
  }
  if (settings.hooks && !Object.keys(settings.hooks).length) delete settings.hooks;
  write(file, settings);
}

export function install(file: string): void {
  uninstall(file);
  const settings = read(file);
  settings.hooks ??= {};
  for (const [event, groups] of Object.entries(hookSettings().hooks!)) {
    settings.hooks[event] = [...(settings.hooks[event] ?? []), ...groups];
  }
  write(file, settings);
}

export const isInstalled = (file: string): boolean => JSON.stringify(read(file).hooks ?? {}).includes(SCRIPT);
