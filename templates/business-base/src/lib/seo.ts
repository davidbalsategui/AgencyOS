import type { SiteConfig } from "../config/types.ts";

export const isIndexable = (config: SiteConfig): boolean => !config.demo && Boolean(config.siteUrl);

export function seoFor(config: SiteConfig, path: string) {
  const indexable = isIndexable(config);
  const url = indexable ? new URL(path, config.siteUrl).href : null;
  const { business, seo } = config;
  return {
    title: seo.title,
    description: seo.description,
    robots: config.demo ? "noindex, nofollow" : "index, follow",
    canonical: url,
    image: indexable && seo.image ? new URL(seo.image, config.siteUrl).href : null,
    jsonLd: url
      ? {
          "@context": "https://schema.org",
          "@type": "LocalBusiness",
          name: business.name,
          url,
          telephone: business.phone,
          email: business.email,
          address: business.address && {
            "@type": "PostalAddress",
            streetAddress: business.address.street,
            addressLocality: business.address.city,
            postalCode: business.address.postalCode,
            addressCountry: business.address.country,
          },
          sameAs: business.social?.map((s) => s.href),
        }
      : null,
  };
}
