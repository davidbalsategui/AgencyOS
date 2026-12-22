import assert from "node:assert/strict";
import { test } from "node:test";
import { DIRECTIONS } from "../src/config/directions.ts";
import { contrast } from "../src/lib/contrast.ts";
import { visibleSections } from "../src/lib/sections.ts";
import { seoFor } from "../src/lib/seo.ts";
import { themeStyle } from "../src/lib/theme.ts";
import type { SectionContent, SectionSetting, SiteConfig } from "../src/config/types.ts";

const all: SectionSetting[] = [{ id: "services" }, { id: "gallery" }, { id: "testimonials" }, { id: "faq" }, { id: "contact" }];
const content = {
  services: { title: "Servicios", items: [{ name: "A", text: "a" }] },
  gallery: { title: "Galería", images: [] },
  faq: { title: "Preguntas", items: [{ question: "¿?", answer: "a" }] },
  contact: { title: "Contacto" },
} as SectionContent;

test("oculta secciones sin contenido o desactivadas y respeta el orden", () => {
  assert.deepEqual(visibleSections(all, content).map((s) => s.id), ["services", "faq", "contact"]);
  const custom: SectionSetting[] = [{ id: "contact" }, { id: "faq", enabled: false }, { id: "services" }];
  assert.deepEqual(visibleSections(custom, content).map((s) => s.id), ["contact", "services"]);
});

test("las tres direcciones cumplen contraste AA y el cliente puede sobrescribir colores", () => {
  for (const [name, d] of Object.entries(DIRECTIONS)) {
    const c = d.colors;
    for (const [fg, bg] of [
      [c.text, c.background], [c.text, c.surface], [c.muted, c.background], [c.muted, c.surface],
      [c.onPrimary, c.primary], [c.primary, c.background], [c.primary, c.surface], [c.onSecondary, c.secondary],
    ]) assert.ok(contrast(fg!, bg!) >= 4.5, `${name}: ${fg} sobre ${bg} = ${contrast(fg!, bg!).toFixed(2)}`);
    assert.ok(contrast(c.control, c.background) >= 3, `${name}: borde de campos`);
  }
  assert.match(themeStyle("modern", { colors: { primary: "#123456" } }), /--color-primary:#123456;/);
  assert.throws(() => themeStyle("modern", { colors: { primary: "red;}body{" } }), /Color no válido/);
});

const config = {
  demo: false, lang: "es", siteUrl: "https://ejemplo.test",
  business: { name: "Negocio", address: { street: "Calle 1", city: "Ciudad", postalCode: "00000", country: "ES" } },
  seo: { title: "Título", description: "Descripción" },
} as SiteConfig;

test("SEO: la demo no se indexa; canonical y datos estructurados solo con dominio", () => {
  const live = seoFor(config, "/");
  assert.equal(live.robots, "index, follow");
  assert.equal(live.canonical, "https://ejemplo.test/");
  assert.equal(live.jsonLd?.["@type"], "LocalBusiness");

  const demo = seoFor({ ...config, demo: true }, "/");
  assert.equal(demo.robots, "noindex, nofollow");
  assert.equal(demo.canonical, null);
  assert.equal(demo.jsonLd, null);
  assert.equal(seoFor({ ...config, siteUrl: undefined }, "/").canonical, null);
});
