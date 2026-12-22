import type { SectionContent, SectionId, SectionSetting } from "../config/types.ts";

/** Una sección se muestra si está activada y tiene con qué llenarse. */
export function hasContent(id: SectionId, content: SectionContent): boolean {
  switch (id) {
    case "hero": return Boolean(content.hero?.title);
    case "services": return Boolean(content.services?.items.length);
    case "about": return Boolean(content.about?.paragraphs.length);
    case "benefits": return Boolean(content.benefits?.items.length);
    case "gallery": return Boolean(content.gallery?.images.length);
    case "testimonials": return Boolean(content.testimonials?.items.length);
    case "pricing": return Boolean(content.pricing?.items.length);
    case "faq": return Boolean(content.faq?.items.length);
    case "cta": return Boolean(content.cta?.action);
    case "contact": return Boolean(content.contact?.title);
  }
}

export const visibleSections = (settings: SectionSetting[], content: SectionContent): SectionSetting[] =>
  settings.filter((s) => s.enabled !== false && hasContent(s.id, content));
