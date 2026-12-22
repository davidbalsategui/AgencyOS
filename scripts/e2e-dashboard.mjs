// Recorrido integral del panel en un navegador real, con datos ficticios en una raíz temporal.
// Arranca y detiene su propio servidor (requiere `npm run build -w apps/dashboard`).
// Uso: node scripts/e2e-dashboard.mjs <carpetaCapturas>
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const out = process.argv[2];
if (!out) throw new Error("Uso: node scripts/e2e-dashboard.mjs <carpetaCapturas>");
mkdirSync(out, { recursive: true });
const repo = resolve(import.meta.dirname, "..");
const home = mkdtempSync(join(tmpdir(), "agencyos-e2e-"));
const port = 3100;
const base = `http://localhost:${port}`;
const next = join(repo, "node_modules", "next", "dist", "bin", "next");
let server;

async function startServer() {
  server = spawn(process.execPath, [next, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: join(repo, "apps", "dashboard"), env: { ...process.env, AGENCYOS_HOME: home, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: "ignore",
  });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${base}/api/state`)).ok) return; } catch { /* aún arrancando */ }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error("El panel no arrancó");
}
const stopServer = () => new Promise((done) => { server.once("exit", done); server.kill(); });

const results = [];
async function step(name, work) {
  try {
    await work();
    results.push(true);
    console.log(`OK ${name}`);
  } catch (error) {
    results.push(false);
    console.log(`FALLO ${name}: ${error.message.split("\n")[0]}`);
  }
}

await startServer();
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(8000);
const errors = [];
page.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load resource|Failed to fetch/.test(m.text()) && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));
const go = (path) => page.goto(base + path);
const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor()
  .catch(() => { throw new Error(`no se ve ${text} en ${page.url()}`); });

await step("crear cliente", async () => {
  await go("/clientes");
  await page.getByLabel("Nombre comercial").fill("Cliente E2E");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await see("Cliente E2E");
});
await step("crear proyecto vinculado", async () => {
  await go("/proyectos/nuevo");
  await page.getByLabel("Nombre del proyecto").fill("Proyecto E2E");
  await page.getByLabel("Cliente (opcional)").selectOption({ label: "Cliente E2E" });
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await page.waitForURL(/proyectos\/proyecto-e2e/);
});
await step("planificar el flujo", async () => {
  await page.getByRole("button", { name: "Planificar flujo" }).click();
  await page.getByRole("button", { name: "Planificar flujo" }).waitFor({ state: "detached" });
});
await step("iniciar la primera tarea desde el tablero", async () => {
  await go("/tareas");
  const card = page.locator("li.card").filter({ has: page.getByRole("button", { name: "Iniciar", includeHidden: true }) }).first();
  await card.locator("summary").click();
  await card.getByRole("button", { name: "Iniciar" }).click();
  await page.waitForFunction(() => document.body.innerText.includes("En proceso"));
});
await step("la oficina refleja el trabajo declarado", async () => {
  await go("/oficina");
  await page.locator("canvas").waitFor();
  await see(/En proceso \(declarado\)/);
});
await step("solicitar revisión", async () => {
  await go("/revisiones");
  await page.getByLabel("Qué se revisa").selectOption({ label: "Web de Proyecto E2E" });
  await page.getByRole("button", { name: "Solicitar revisión" }).click();
  // Espera la confirmación: reiniciar antes cortaría la petición en curso.
  await see("Solicitud creada");
});
await step("persistencia tras reiniciar el servidor", async () => {
  await stopServer();
  await startServer();
  await go("/proyectos/proyecto-e2e");
  await see("Proyecto E2E");
  await go("/tareas");
  await see("En proceso");
  await go("/revisiones");
  await see("Proyecto E2E");
});
await step("inicio en escritorio y móvil", async () => {
  await go("/");
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(out, "inicio-escritorio.png") });
  await page.setViewportSize({ width: 375, height: 812 });
  await go("/tareas");
  if (await page.evaluate(() => document.documentElement.scrollWidth > 375)) throw new Error("desborda en móvil");
  await page.screenshot({ path: join(out, "tareas-movil.png") });
});
await step("errores del núcleo en español", async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go("/clientes");
  await page.getByLabel("Nombre comercial").fill("Cliente E2E");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await see(/Ya existe/);
});
await step("rechaza otros hosts y orígenes", async () => {
  const forged = await fetch(`${base}/api/state`, { headers: { Origin: "http://ejemplo.test" }, method: "POST" });
  if (forged.status < 400) throw new Error(`origen ajeno aceptado (${forged.status})`);
});
await step("sin errores de consola", async () => { if (errors.length) throw new Error(errors.slice(0, 3).join(" | ")); });

await browser.close();
await stopServer();
rmSync(home, { recursive: true, force: true, maxRetries: 10 });
const failed = results.filter((ok) => !ok).length;
console.log(`${results.length - failed}/${results.length} pasos correctos`);
process.exitCode = failed ? 1 : 0;
