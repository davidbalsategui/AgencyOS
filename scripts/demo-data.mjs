// Datos ficticios para probar el panel en una raíz temporal. Nunca escribe en la base real.
// Uso: AGENCYOS_HOME=<carpeta temporal> node scripts/demo-data.mjs
import { resolve } from "node:path";
import { openAgency } from "@agencyos/core";

const home = process.env.AGENCYOS_HOME;
if (!home || resolve(home) === resolve(import.meta.dirname, "..")) {
  throw new Error("Define AGENCYOS_HOME con una carpeta temporal distinta del repositorio");
}
const agency = openAgency({ root: home, origin: "test" });
const client = agency.createClient({ name: "Cliente Ficticio", sector: "Demostración" });
agency.createProject({ name: "Proyecto de prueba", clientId: client.id });
const task = (title, agentId, ...steps) => {
  const created = agency.createTask({ projectId: "proyecto-de-prueba", title });
  agency.assignTask(created.id, agentId);
  for (const step of steps) agency[step](created.id, step === "blockTask" ? "Falta información de prueba" : undefined);
};
task("Maquetar portada", "axel", "startTask");
task("Revisar textos", "leo", "startTask", "reviewTask");
task("Preparar formulario", "kai", "startTask", "blockTask");
task("Plan de metadatos", "sage");
task("Dirección artística", "luna", "startTask", "completeTask");
agency.close();
console.log("Datos de prueba creados en", home);
