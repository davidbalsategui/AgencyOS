import type { APIRoute } from "astro";
import { site } from "../config/site.ts";
import { isIndexable } from "../lib/seo.ts";

// En demo se permite el rastreo para que se lea el noindex de cada página.
export const GET: APIRoute = () => {
  const sitemap = isIndexable(site) ? `Sitemap: ${new URL("/sitemap.xml", site.siteUrl).href}\n` : "";
  return new Response(`User-agent: *\nAllow: /\n${sitemap}`);
};
