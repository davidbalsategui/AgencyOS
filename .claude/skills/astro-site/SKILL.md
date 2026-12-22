---
name: astro-site
description: "Construye una web estática en Astro, ligera, accesible y con componentes reutilizables. Úsala para implementar o corregir la interfaz de un proyecto."
---

# Web en Astro

## Entrada
`design.md`, `copy.md`, `seo.md` si existe y el código de `projects/<id>/website/`.

## Pasos
1. Si `website/` existe, respeta su estructura. Si no, crea un proyecto Astro mínimo con salida estática.
2. Separa `src/layouts/`, `src/components/`, `src/pages/` y `src/styles/tokens.css` (tokens de `design.md`).
3. Guarda los datos del negocio (nombre, contacto, horario, zona) en un único `src/data/business.ts`.
4. Usa HTML semántico: un `h1` por página, landmarks, enlace de salto y `lang`.
5. JavaScript de cliente solo para lo que HTML y CSS no resuelven; sin frameworks de UI por defecto.
6. Imágenes con `astro:assets`, `width`, `height` y `alt`; carga diferida salvo la principal. Fuentes locales.
7. Teléfono con `tel:`, email con `mailto:` y CTA principal accesible en móvil.
8. Deja los envíos de formulario a la skill de Kai.

## Salida
Código en `projects/<id>/website/` y `NOTES.md` con comandos de arranque, compilación y pendientes.

## Verificación
- [ ] La compilación termina sin errores.
- [ ] A 360, 768 y 1280 px no hay desplazamiento horizontal.
- [ ] Todo se usa con teclado, con foco visible.
- [ ] Objetivos en móvil: LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms. Anota lo medido y con qué; si no se midió, dilo.
- [ ] No quedan textos de relleno ni enlaces rotos.
