// Comprueba en un navegador real que la oficina se anima, celebra, respeta el movimiento reducido
// y se libera al salir. Requiere el panel en marcha con datos de scripts/demo-data.mjs.
// Uso: AGENCYOS_HOME=<temporal> node scripts/check-office.mjs <carpetaSalida>
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { openAgency } from "@agencyos/core";

const out = process.argv[2];
const home = process.env.AGENCYOS_HOME;
if (!out || !home || resolve(home) === resolve(import.meta.dirname, "..")) {
  throw new Error("Uso: AGENCYOS_HOME=<temporal> node scripts/check-office.mjs <carpetaSalida>");
}
mkdirSync(out, { recursive: true });
const url = "http://localhost:3000/oficina";
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
const failures = [];
const check = (name, ok) => { console.log(`${ok ? "OK " : "FALLO "}${name}`); if (!ok) failures.push(name); };

async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1500);
  return { context, page, errors };
}
const shot = (page) => page.locator("canvas").screenshot();

const { context, page, errors } = await open({ viewport: { width: 1440, height: 1000 } });
const first = await shot(page);
await page.waitForTimeout(1300);
check("la escena se anima", !first.equals(await shot(page)));

const agency = openAgency({ root: home, origin: "test" });
const task = agency.createTask({ projectId: "proyecto-de-prueba", title: `Entrega de prueba ${Date.now()}` });
agency.assignTask(task.id, "nova");
agency.startTask(task.id);
await page.getByRole("button", { name: /Nova · En proceso/ }).waitFor({ timeout: 10000 });
check("el estado se actualiza sin recargar", true);
await page.waitForTimeout(9000);
await page.screenshot({ path: join(out, "oficina-escritorio.png") });
agency.completeTask(task.id);
agency.close();
await page.getByRole("button", { name: /Nova · Completado/ }).waitFor({ timeout: 10000 });
await page.waitForTimeout(400);
await page.locator("canvas").screenshot({ path: join(out, "oficina-celebracion.png") });

await page.getByRole("button", { name: /^Axel ·/ }).click();
check("la ficha muestra al agente", await page.getByRole("heading", { name: "Axel" }).isVisible());
for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Acercar" }).click();
await page.locator("canvas").screenshot({ path: join(out, "oficina-zoom.png") });
await page.getByRole("button", { name: "Ver todo" }).click();
await page.getByRole("button", { name: "Pantalla completa" }).click();
await page.waitForTimeout(600);
check("pantalla completa", await page.evaluate(() => Boolean(document.fullscreenElement)));
await page.evaluate(() => document.exitFullscreen());

await page.getByRole("link", { name: "Skills", exact: true }).click();
await page.waitForURL(/skills/);
check("el lienzo se libera al salir", (await page.locator("canvas").count()) === 0);
await page.getByRole("link", { name: "Oficina virtual", exact: true }).click();
await page.locator("canvas").waitFor();
await page.waitForTimeout(1000);
check("vuelve a montarse una sola vez", (await page.locator("canvas").count()) === 1);
check(`sin errores de consola ${errors.slice(0, 3).join(" | ")}`, errors.length === 0);
await context.close();

const calm = await open({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
const still = await shot(calm.page);
await calm.page.waitForTimeout(1500);
await calm.page.locator("canvas").screenshot({ path: join(out, "oficina-movimiento-reducido.png") });
check("movimiento reducido: escena quieta", still.equals(await shot(calm.page)));
// Un lienzo vacío comprime a muy pocos KB.
check("movimiento reducido: escena dibujada", still.length > 30_000);
await calm.context.close();

const mobile = await open({ viewport: { width: 375, height: 812 } });
check("móvil sin desbordes", await mobile.page.evaluate(() => document.documentElement.scrollWidth <= 375));
await mobile.page.screenshot({ path: join(out, "oficina-movil.png") });
await mobile.context.close();

await browser.close();
process.exitCode = failures.length ? 1 : 0;
