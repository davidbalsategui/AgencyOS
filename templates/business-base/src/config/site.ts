// Configuración del cliente. Junto con src/content/ es lo único que se edita por negocio.
import type { SiteConfig } from "./types.ts";

export const site: SiteConfig = {
  demo: true,
  lang: "es",
  siteUrl: undefined,
  direction: "editorial",
  theme: {},
  header: { enabled: true, cta: { label: "Pedir información", href: "#contact" } },
  footer: { enabled: true, note: "Negocio ficticio creado para demostrar la plantilla.", legal: [] },
  sections: [
    { id: "hero" }, { id: "services" }, { id: "about" }, { id: "benefits" }, { id: "gallery" },
    { id: "testimonials" }, { id: "pricing" }, { id: "faq" }, { id: "cta" }, { id: "contact" },
  ],
  business: {
    name: "Taller Brisa",
    sector: "Cerámica artesanal",
    address: { street: "Calle de Ejemplo 1", city: "Ciudad Ficticia", postalCode: "00000", country: "ES" },
    phone: "+34 000 000 000",
    email: "hola@example.com",
    whatsapp: "34000000000",
    social: [{ label: "Instagram", href: "https://example.com/instagram" }],
    hours: [{ days: "Martes a viernes", time: "10:00–14:00 y 17:00–20:00" }, { days: "Sábado", time: "10:00–14:00" }],
  },
  form: {},
  seo: {
    title: "Taller Brisa · Demostración de cerámica artesanal",
    description: "Demostración de plantilla web con un taller de cerámica ficticio: clases, encargos y piezas.",
  },
};
