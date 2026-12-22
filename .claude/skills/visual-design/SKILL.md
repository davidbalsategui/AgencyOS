---
name: visual-design
description: "Fija dirección artística, tokens, jerarquía, componentes y contraste en design.md. Úsala tras la estrategia o al rediseñar una web."
---

# Diseño visual

## Entrada
`projects/<id>/strategy.md`, identidad y fotografías del cliente.

## Pasos
1. Escribe un concepto en una frase, ligado al oficio, el lugar o los materiales del negocio.
2. Elige dos rasgos propios (retícula, tipografía, tratamiento fotográfico, forma o ritmo) que lo distingan.
3. Define tokens con valores: colores por función, escala tipográfica, espaciado, radios, sombras y anchos. Fuentes con licencia comercial.
4. Ordena cada página: propuesta y CTA visibles sin desplazarse, prueba, servicios, objeciones, contacto.
5. Especifica componentes reutilizables (cabecera, hero, tarjeta de servicio, prueba, FAQ, formulario, CTA, pie) con estados normal, hover, foco, error y desactivado.
6. Describe el comportamiento a 360, 768 y 1280 px, incluido el acceso al CTA en móvil.
7. Movimiento solo si orienta o confirma, con alternativa para `prefers-reduced-motion`.
8. Sin fotos reales, indica qué fotografiar. No simules personal, locales ni trabajos.

## Salida
`projects/<id>/design.md`: concepto, rasgos, tokens, secciones, componentes, comportamiento móvil y accesibilidad.

## Verificación
- [ ] Tabla de pares texto/fondo con ratio calculado: 4,5:1 texto normal; 3:1 texto grande, controles y foco.
- [ ] Objetivos táctiles de 44 px recomendados, nunca menores de 24 px.
- [ ] Los dos rasgos propios aparecen en componentes concretos.
- [ ] Axel puede implementarlo sin inventar valores.
