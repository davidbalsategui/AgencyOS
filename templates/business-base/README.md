# Plantilla business-base

Web comercial estática (Astro + TypeScript). Proyecto independiente: no forma parte de los workspaces.

## Uso

    npm install
    npm run dev       # desarrollo
    npm run check     # tipos, pruebas, compilación y verificación de dist/
    npm run preview   # sirve lo compilado en http://localhost:4321

En demo, `/demo/editorial/`, `/demo/modern/` y `/demo/warm/` muestran las tres direcciones.
Variable opcional para no enviar telemetría de Astro: `ASTRO_TELEMETRY_DISABLED=1`.

## Personalizar un cliente

| Qué | Dónde |
| --- | --- |
| Negocio, dirección visual, colores, tipografías, cabecera, pie, orden de secciones, SEO | `src/config/site.ts` |
| Textos, servicios, precios, preguntas, imágenes, CTA | `src/content/content.ts` |
| Rótulos de interfaz (`es`, `en`) | `src/content/ui.ts` |
| Fotografías y logotipo | `src/assets/` |

Sustituye `src/assets/demo/`; no entregues las ilustraciones de demostración.
Estructura (`components/`), valores visuales (`config/directions.ts`) y estilos (`styles/`) no deberían cambiar por cliente.

- Una sección se oculta con `enabled: false` o si no tiene contenido.
- Los CTA apuntan a anclas: si desactivas el destino, cámbialos (`npm run check` lo detecta).
- Los colores propios van en `theme.colors` (`#rrggbb`); comprueba su contraste, las pruebas solo cubren las tres paletas.
- Tipografías propias: instala el paquete, impórtalo en `layouts/Base.astro` y nómbralo en `theme.fonts`.

## Pasar a producción

1. `demo: false` y `siteUrl` con el dominio definitivo (activa indexación, canonical, sitemap y datos estructurados).
2. Para el formulario, define `form.action` (servicio receptor) y `form.privacy`. Sin `action` no se muestra.
3. Datos, textos, imágenes y licencias reales; testimonios solo con permiso.
4. Añade los enlaces legales en `footer.legal`.

Fuentes: Bodoni Moda, Instrument Sans, Schibsted Grotesk, Young Serif y Figtree (OFL-1.1, autoalojadas).
Ilustraciones de demo generadas para este proyecto.
