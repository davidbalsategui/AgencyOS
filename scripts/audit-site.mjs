// Auditoría local de una web en marcha: capturas, consola, desbordes, imágenes, enlaces, axe, teclado y formulario demo.
// Uso: node scripts/audit-site.mjs <urlBase> <carpetaSalida> [ruta...]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright-core";

const [base, out, ...paths] = process.argv.slice(2);
if (!base || !out) throw new Error("Uso: node scripts/audit-site.mjs <urlBase> <carpetaSalida> [ruta...]");
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) throw new Error("Solo direcciones locales");
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const VIEWPORTS = [[375, 812], [768, 1024], [1440, 900], [1920, 1080]];
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
const report = [];
const problems = [];
for (const path of paths.length ? paths : ["/"]) {
  for (const [width, height] of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    context.setDefaultTimeout(15000);
    const page = await context.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    await page.goto(new URL(path, base).href, { waitUntil: "load" });
    // Recorre la página para que carguen las imágenes diferidas.
    for (let y = 0; y < await page.evaluate(() => document.body.scrollHeight); y += height) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(80);
    }
    // decode() de una imagen diferida sin cargar no resuelve: se fuerza la carga y se acota la espera.
    await page.evaluate(() => Promise.race([
      Promise.all([...document.images].map((i) => ((i.loading = "eager"), i.decode().catch(() => {})))),
      new Promise((done) => setTimeout(done, 5000)),
    ]));
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const name = `${path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "inicio"}-${width}x${height}`;
    await page.screenshot({ path: join(out, `${name}.png`) });
    await page.screenshot({ path: join(out, `${name}-completa.jpg`), fullPage: true, type: "jpeg", quality: 70 });

    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brokenImages: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src),
      h1: document.querySelectorAll("h1").length,
      links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    }));
    await page.addScriptTag({ path: axe });
    const violations = await page.evaluate(async () => (await window.axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
    })).violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));

    // Recorrido con teclado: cada parada debe ser visible y tener foco apreciable.
    const hidden = [];
    let stops = 0;
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return { label: `${el.tagName} ${el.getAttribute("type") ?? ""} ${el.getAttribute("name") ?? ""} ${el.textContent?.trim().slice(0, 30)}`,
          visible: r.width > 0 && r.height > 0, ring: s.outlineStyle !== "none" || s.boxShadow !== "none" };
      });
      if (!focus) break;
      stops++;
      if (!focus.visible || !focus.ring) hidden.push(focus.label);
    }

    let brokenLinks = [];
    if (width === 1440) {
      for (const href of new Set(layout.links)) {
        if (/^(https?:|mailto:|tel:)/.test(href)) continue;
        const url = new URL(href, page.url());
        const response = await context.request.get(url.href);
        const id = url.hash.slice(1);
        if (!response.ok()) brokenLinks.push(`${href} → ${response.status()}`);
        else if (id && url.pathname === new URL(page.url()).pathname &&
          !(await page.evaluate((v) => Boolean(document.getElementById(v)), id))) brokenLinks.push(href);
      }
    }

    const entry = { path, width, height, errors, ...layout, links: undefined, brokenLinks, violations, stops, hidden };
    report.push(entry);
    for (const [key, value] of Object.entries({ errors, brokenImages: layout.brokenImages, brokenLinks, violations, hidden })) {
      if (value.length) problems.push(`${path} ${width}px ${key}: ${value.slice(0, 4).join(" | ")}`);
    }
    if (layout.overflow > 0) problems.push(`${path} ${width}px desborda ${layout.overflow}px`);
    await context.close();
  }
}
await browser.close();
writeFileSync(join(out, "informe.json"), JSON.stringify(report, null, 2));
console.log(problems.length ? problems.join("\n") : `Sin problemas en ${report.length} vistas. Capturas en ${out}`);
process.exitCode = problems.length ? 1 : 0;
