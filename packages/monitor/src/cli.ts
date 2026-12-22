// npm run hooks -- status|print|install|uninstall
import { fileURLToPath } from "node:url";
import { hookSettings, install, isInstalled, uninstall } from "./install.ts";

const file = fileURLToPath(new URL("../../../.claude/settings.local.json", import.meta.url));
const command = process.argv[2] ?? "status";

if (command === "print") console.log(JSON.stringify(hookSettings(), null, 2));
else if (command === "install") {
  install(file);
  console.log(`Hooks añadidos en ${file}. Reinicia Claude Code y revísalos con /hooks.`);
} else if (command === "uninstall") {
  uninstall(file);
  console.log("Hooks retirados.");
} else console.log(isInstalled(file) ? "Hooks instalados." : "Hooks no instalados: npm run hooks -- install");
