---
name: local-seo
description: "Planifica y comprueba metadatos, datos estructurados e indexación de un negocio local. Úsala antes de redactar o al auditar una web."
---

# SEO local

## Entrada
`brief.md`, `strategy.md`, `copy.md` y la web compilada si existe.

## Pasos
1. Cruza servicios y zonas reales en búsquedas objetivo; marca el volumen como estimación o no lo indiques.
2. Asigna una intención por página. No crees páginas por localidad con texto repetido.
3. Por página: título único (≈60 caracteres), descripción única (≈155), un `h1`, URL corta, canonical y Open Graph.
4. JSON-LD con el subtipo de `LocalBusiness` adecuado y solo datos visibles en la web. Sin dirección pública, usa `areaServed`.
5. Sin `aggregateRating` ni `review` propios del negocio.
6. Nombre, dirección y teléfono idénticos en web, JSON-LD y ficha de Google.
7. Incluye `sitemap.xml`, `robots.txt` y `noindex` en demos.
8. Recomienda al propietario la ficha de Google; no la crees ni modifiques.

## Salida
`projects/<id>/seo.md`: búsquedas, tabla por página, JSON-LD y acciones priorizadas por impacto y esfuerzo.

## Verificación
- [ ] No hay títulos ni descripciones duplicados.
- [ ] El JSON-LD es JSON válido y coincide con `brief.md`.
- [ ] Ningún dato estructurado incluye `[PENDIENTE]`.
- [ ] No se prometen posiciones ni tráfico.
