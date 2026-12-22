import { type Agency, openAgency } from "@agencyos/core";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Raíz del repositorio, buscada desde el directorio de ejecución (no desde el paquete compilado). */
export function repoRoot(): string {
  let dir = process.cwd();
  while (!existsSync(join(/* turbopackIgnore: true */ dir, "packages", "shared", "agents.json"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("No se encuentra la raíz de AgencyOS");
    dir = parent;
  }
  return dir;
}

export const dataRoot = (): string =>
  process.env.AGENCYOS_HOME ? resolve(/* turbopackIgnore: true */ process.env.AGENCYOS_HOME) : repoRoot();

/** Abre el núcleo, ejecuta y cierra: ninguna conexión sobrevive a la petición. */
export function withAgency<T>(work: (agency: Agency) => T): T {
  const agency = openAgency({ root: dataRoot(), origin: "manual" });
  try {
    return work(agency);
  } finally {
    agency.close();
  }
}
