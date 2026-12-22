// Punto de entrada de los hooks. Regla absoluta: no bloquear ni interrumpir a Claude Code.
import { fileURLToPath } from "node:url";
import { normalize } from "./adapter.ts";

try {
  let raw = "";
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (raw.length > 5_000_000) break;
  }
  const observation = normalize(JSON.parse(raw));
  if (observation) {
    const { openAgency } = await import("@agencyos/core");
    const root = process.env.AGENCYOS_HOME || fileURLToPath(new URL("../../../", import.meta.url));
    const agency = openAgency({ root, origin: "observed" });
    try {
      agency.recordObservation(observation);
    } finally {
      agency.close();
    }
  }
} catch {
  // Un fallo de monitorización se ignora a propósito.
}
process.exitCode = 0;
