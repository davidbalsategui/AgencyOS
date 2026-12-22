import type { APIRoute } from "astro";
import { site } from "../config/site.ts";
import { isIndexable } from "../lib/seo.ts";

// Solo existe en producción con dominio definitivo.
export const getStaticPaths = () => (isIndexable(site) ? [{ params: { sitemap: "sitemap" } }] : []);

export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${new URL("/", site.siteUrl).href}</loc></url></urlset>`,
    { headers: { "Content-Type": "application/xml" } },
  );
