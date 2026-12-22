// Textos e imágenes del cliente. Una sección vacía o ausente no se muestra.
import cuencos from "../assets/demo/cuencos.jpg";
import hero from "../assets/demo/hero.jpg";
import jarrones from "../assets/demo/jarrones.jpg";
import taller from "../assets/demo/taller.jpg";
import tazas from "../assets/demo/tazas.jpg";
import type { SectionContent } from "../config/types.ts";

export const content: SectionContent = {
  hero: {
    title: "Cerámica hecha despacio, para usar cada día",
    intro: "Piezas torneadas a mano, clases en grupos pequeños y vajilla por encargo.",
    primary: { label: "Reservar una clase", href: "#contact" },
    secondary: { label: "Ver piezas", href: "#gallery" },
    image: { src: hero, alt: "Ilustración de una botella clara, un cuenco rojizo y una taza verde sobre una mesa" },
  },
  services: {
    title: "Qué hacemos",
    items: [
      { name: "Clases de torno", text: "Grupos de seis personas como máximo. El barro y la cocción están incluidos.", detail: "2 horas por sesión" },
      { name: "Vajilla por encargo", text: "Acordamos forma, esmalte y cantidad antes de empezar, con una muestra cocida.", detail: "De 6 a 8 semanas" },
      { name: "Talleres para grupos", text: "Una tarde de modelado para equipos, celebraciones o familias.", detail: "De 6 a 12 personas" },
    ],
  },
  about: {
    title: "El taller",
    paragraphs: [
      "Taller Brisa es un negocio inventado para enseñar cómo queda una web con esta plantilla.",
      "Aquí iría la historia real del negocio: quién está detrás, cómo trabaja y qué lo distingue.",
    ],
    image: { src: taller, alt: "Ilustración de dos botellas de cerámica y una taza en una estantería de trabajo" },
  },
  benefits: {
    title: "Cómo trabajamos",
    items: [
      { name: "Grupos pequeños", text: "Cada persona tiene torno propio y atención directa." },
      { name: "Precio cerrado", text: "El presupuesto se acepta antes de modelar la primera pieza." },
      { name: "Esmaltes aptos para uso", text: "La ficha de cada esmalte se entrega con el encargo." },
    ],
  },
  gallery: {
    title: "Piezas",
    intro: "Ilustraciones de demostración. En una web real van fotografías propias del negocio.",
    images: [
      { src: jarrones, alt: "Tres jarrones de distintas alturas", caption: "Jarrones" },
      { src: cuencos, alt: "Dos cuencos anchos, verde y ocre", caption: "Cuencos" },
      { src: tazas, alt: "Dos tazas con asa, clara y rojiza", caption: "Tazas" },
    ],
  },
  // Vacío a propósito: la demo no inventa opiniones.
  testimonials: { title: "Opiniones", items: [] },
  pricing: {
    title: "Precios",
    note: "Importes de ejemplo, sin valor comercial.",
    items: [
      { name: "Clase suelta", price: "35 €", text: "Una sesión de 2 horas." },
      { name: "Bono de cuatro clases", price: "120 €", text: "Válido durante dos meses." },
      { name: "Vajilla por encargo", price: "Desde 25 € por pieza", text: "Presupuesto según forma y cantidad." },
    ],
  },
  faq: {
    title: "Preguntas frecuentes",
    items: [
      { question: "¿Necesito experiencia?", answer: "No. La primera sesión empieza por el centrado del barro." },
      { question: "¿Cuándo recojo mi pieza?", answer: "Tras el secado y dos cocciones, unas tres semanas después." },
      { question: "¿Puedo regalar una clase?", answer: "Sí. Indica en el mensaje que es un regalo y a nombre de quién." },
    ],
  },
  cta: {
    title: "¿Probamos con el barro?",
    intro: "Escríbenos con el día que te viene bien.",
    action: { label: "Reservar una clase", href: "#contact" },
  },
  contact: { title: "Contacto", intro: "Cuéntanos qué necesitas y para cuándo." },
};
