// Simulación visual: datos ficticios en una carpeta temporal y un panel aparte en el puerto 3200.
// No ejecuta agentes ni modelos y no toca la base real. Requiere `npm run build`. Ctrl+C para parar.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openAgency } from "@agencyos/core";

const repo = resolve(import.meta.dirname, "..");
const home = mkdtempSync(join(tmpdir(), "agencyos-sim-"));
const agency = openAgency({ root: home, origin: "test" });
const client = agency.createClient({ name: "Cliente Ficticio", sector: "Simulación" });
const project = agency.createProject({ name: "Web de ejemplo", clientId: client.id });

// Orion queda fuera: las revisiones son externas y no se simulan.
const WORK = {
  atlas: ["Repartir el encargo", "Preparar la entrega"], nova: ["Definir la estrategia", "Analizar el público"],
  luna: ["Dirección artística", "Sistema visual"], leo: ["Redactar la portada", "Textos de servicios"],
  axel: ["Maquetar la portada", "Adaptar a móvil"], kai: ["Formulario de contacto", "Validación del servidor"],
  sage: ["Metadatos y esquema", "Revisar la conversión"],
};
const current = new Map();
const turns = new Map();

function advance(agentId) {
  let task = current.get(agentId);
  if (!task) {
    const turn = turns.get(agentId) ?? 0;
    turns.set(agentId, turn + 1);
    task = agency.createTask({ projectId: project.id, title: WORK[agentId][turn % WORK[agentId].length], agentId });
    current.set(agentId, agency.startTask(task.id));
    return `${agentId} empieza: ${task.title}`;
  }
  const roll = Math.random();
  let next;
  if (task.status === "blocked") next = agency.reopenTask(task.id);
  else if (task.status === "assigned" || task.status === "waiting") next = agency.startTask(task.id);
  else if (task.status === "working" && roll < 0.3) next = agency.reviewTask(task.id);
  else if (task.status === "working" && roll < 0.42) next = agency.waitTask(task.id);
  else if (task.status === "working" && roll < 0.5) next = agency.blockTask(task.id, "Falta un dato de ejemplo");
  else next = agency.completeTask(task.id);
  if (next.status === "completed") current.delete(agentId);
  else current.set(agentId, next);
  return `${agentId}: ${next.status}`;
}

for (const agentId of ["axel", "luna", "leo"]) advance(agentId);
const agents = Object.keys(WORK);
const timer = setInterval(() => {
  try {
    console.log(advance(agents[Math.floor(Math.random() * agents.length)]));
  } catch (error) {
    console.log(error.message);
  }
}, 3500);

const server = spawn(process.execPath,
  [join(repo, "node_modules", "next", "dist", "bin", "next"), "start", "-p", "3200", "-H", "127.0.0.1"],
  { cwd: join(repo, "apps", "dashboard"), stdio: "inherit",
    env: { ...process.env, AGENCYOS_HOME: home, AGENCYOS_DEMO: "1", NEXT_TELEMETRY_DISABLED: "1" } });

function stop() {
  clearInterval(timer);
  server.kill();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", () => {
  clearInterval(timer);
  agency.close();
  rmSync(home, { recursive: true, force: true, maxRetries: 10 });
});
console.log("Simulación en http://localhost:3200/oficina");
