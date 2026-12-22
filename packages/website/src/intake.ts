// Contrato del encargo: solo hechos aportados por el cliente. Se valida antes de escribir nada.
import { existsSync, statSync } from "node:fs";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { AgencyError } from "@agencyos/core";

export const FEATURES = ["contact-form", "booking", "payments", "accounts", "database"] as const;
/** Necesitan servidor propio; el formulario solo si no hay un receptor externo. */
const SERVER_FEATURES = ["booking", "payments", "accounts", "database"];

export interface Image { path: string; alt: string; caption?: string }

export interface Intake {
  id?: string;
  name: string;
  sector: string;
  objective: string;
  services: { name: string; text?: string; price?: string }[];
  contact: {
    email?: string; phone?: string; whatsapp?: string;
    address?: { street: string; city: string; postalCode: string; country: string };
    social?: { label: string; href: string }[];
    hours?: { days: string; time: string }[];
  };
  location?: string;
  audience?: string;
  style?: string;
  direction?: string;
  colors?: Record<string, string>;
  logo?: Image;
  photos?: Image[];
  testimonials?: { quote: string; author: string }[];
  faq?: { question: string; answer: string }[];
  about?: string[];
  language?: "es" | "en";
  features?: string[];
  formAction?: string;
  privacyUrl?: string;
  domain?: string;
  references?: string[];
  mode?: "eco" | "standard" | "premium";
  premiumRequested?: boolean;
  strategyNeeded?: boolean;
}

const KEYS = [
  "id", "name", "sector", "objective", "services", "contact", "location", "audience", "style", "direction",
  "colors", "logo", "photos", "testimonials", "faq", "about", "language", "features", "formAction", "privacyUrl",
  "domain", "references", "mode", "premiumRequested", "strategyNeeded",
];
const IMAGES = [".jpg", ".jpeg", ".png", ".webp", ".avif", ".svg"];

const fail = (message: string): never => { throw new AgencyError(message); };
const filled = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** Las imágenes pueden venir de cualquier carpeta del equipo, salvo la de otro cliente. */
function checkImage(root: string, image: Image): void {
  const path = resolve(image.path ?? "");
  const rel = relative(resolve(root, "projects"), path);
  if (!rel.startsWith("..") && !isAbsolute(rel)) fail(`No se usan imágenes de la carpeta de otro cliente: ${path}`);
  if (!IMAGES.includes(extname(path).toLowerCase()) || !existsSync(path) || !statSync(path).isFile()) {
    fail(`Imagen no válida o inexistente: ${path}`);
  }
  if (!filled(image.alt)) fail(`Falta el texto alternativo de la imagen: ${path}`);
}

export function parseIntake(root: string, input: unknown): Intake {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("El encargo debe ser un objeto JSON");
  const data = input as Intake;
  const unknown = Object.keys(data).filter((key) => !KEYS.includes(key));
  if (unknown.length) fail(`Campos desconocidos en el encargo: ${unknown.join(", ")}`);
  const contact = data.contact ?? {};
  const missing = [
    ...(["name", "sector", "objective"] as const).filter((key) => !filled(data[key])),
    ...(Array.isArray(data.services) && data.services.some((s) => filled(s.name)) ? [] : ["services"]),
    ...([contact.email, contact.phone, contact.whatsapp].some(filled) || contact.address ? [] : ["contact"]),
  ];
  if (missing.length) fail(`Faltan datos imprescindibles: ${missing.join(", ")}`);
  if (data.language && !["es", "en"].includes(data.language)) fail("Idioma no admitido: usa es o en");
  const feature = data.features?.find((f) => !(FEATURES as readonly string[]).includes(f));
  if (feature) fail(`Funcionalidad desconocida: ${feature} (admitidas: ${FEATURES.join(", ")})`);
  for (const url of [data.formAction, data.privacyUrl, data.domain]) {
    if (url !== undefined && !/^https:\/\/\S+$/.test(url)) fail(`URL no válida (debe ser https): ${url}`);
  }
  for (const image of [data.logo, ...(data.photos ?? [])]) if (image) checkImage(root, image);
  return data;
}

export function extraStages(intake: Intake): string[] {
  const features = intake.features ?? [];
  const backend = features.some((f) => SERVER_FEATURES.includes(f))
    || (features.includes("contact-form") && !intake.formAction);
  return [...(intake.strategyNeeded ? ["strategy"] : []), ...(backend ? ["backend"] : [])];
}
