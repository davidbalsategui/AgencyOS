// Contrato de personalización de un cliente: configuración (site.ts) y contenido (content/).
import type { ImageMetadata } from "astro";

export type Direction = "editorial" | "modern" | "warm";
export type SectionId =
  | "hero" | "services" | "about" | "benefits" | "gallery"
  | "testimonials" | "pricing" | "faq" | "cta" | "contact";

export interface Colors {
  background: string; surface: string; text: string; muted: string;
  primary: string; onPrimary: string; secondary: string; onSecondary: string;
  line: string; control: string;
}

export interface Theme { colors?: Partial<Colors>; fonts?: { display?: string; body?: string } }
export interface Link { label: string; href: string }
export interface Picture { src: ImageMetadata; alt: string }

export interface SiteConfig {
  /** true: aviso visible, noindex y formulario que no envía nada. */
  demo: boolean;
  lang: "es" | "en";
  /** Dominio definitivo. Sin él no hay canonical, sitemap ni datos estructurados. */
  siteUrl?: string;
  direction: Direction;
  theme?: Theme;
  header: { enabled: boolean; cta?: Link };
  footer: { enabled: boolean; note?: string; legal?: Link[] };
  /** El orden de la lista es el orden en la página. */
  sections: SectionSetting[];
  business: {
    name: string;
    sector: string;
    logo?: Picture;
    address?: { street: string; city: string; postalCode: string; country: string };
    phone?: string;
    email?: string;
    /** Solo dígitos, con prefijo internacional. */
    whatsapp?: string;
    social?: Link[];
    hours?: { days: string; time: string }[];
  };
  /** Sin action no se muestra formulario (salvo en demo, donde no envía). */
  form?: { action?: string; privacy?: Link };
  seo: { title: string; description: string; image?: string };
}

export interface SectionSetting { id: SectionId; enabled?: boolean }

interface Block { title: string; intro?: string }

export interface SectionContent {
  hero?: Block & { primary?: Link; secondary?: Link; image?: Picture };
  services?: Block & { items: { name: string; text: string; detail?: string }[] };
  about?: Block & { paragraphs: string[]; image?: Picture };
  benefits?: Block & { items: { name: string; text: string }[] };
  gallery?: Block & { images: (Picture & { caption?: string })[] };
  /** Solo opiniones reales y con permiso. */
  testimonials?: Block & { items: { quote: string; author: string }[] };
  pricing?: Block & { note?: string; items: { name: string; price: string; text?: string }[] };
  faq?: Block & { items: { question: string; answer: string }[] };
  cta?: Block & { action: Link };
  contact?: Block;
}
