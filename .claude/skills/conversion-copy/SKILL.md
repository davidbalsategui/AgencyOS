---
name: conversion-copy
description: "Redacta titulares, secciones, CTA, objeciones y microcopy en copy.md. Úsala para escribir o revisar los textos comerciales de una web."
---

# Copy de conversión

## Entrada
`strategy.md`, secciones de `design.md` y, si existe, `seo.md`.

## Pasos
1. Titular del hero: servicio, beneficio comprobable y zona si es local. Máximo orientativo, 12 palabras.
2. Subtítulo: para quién es y cómo se consigue, en una o dos frases.
3. CTA con verbo y resultado ("Pedir presupuesto", "Llamar ahora"); el mismo texto para la conversión principal en toda la web.
4. Junto al CTA, di qué ocurre después: quién responde, por qué vía y en qué plazo, solo si está confirmado.
5. Servicios: problema, qué incluye y siguiente paso.
6. Responde cada objeción de la estrategia en la sección donde surge o en la FAQ.
7. Microcopy: etiquetas, ayudas, errores que digan cómo corregir, envío correcto y fallo con vía alternativa.
8. Elimina frases intercambiables ("calidad y confianza", "líderes del sector") o sustitúyelas por un hecho.

## Salida
`projects/<id>/copy.md` ordenado por página y sección, con los textos legales pendientes de revisión señalados.

## Verificación
- [ ] Cada afirmación remite al briefing o está como `[PENDIENTE]`.
- [ ] No hay testimonios, urgencia, escasez, garantías ni cifras inventadas.
- [ ] Cada CTA indica qué ocurre al pulsarlo.
- [ ] Todas las objeciones tienen respuesta o `[PENDIENTE]`.
