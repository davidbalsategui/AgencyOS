---
name: client-brief
description: "Recoge los hechos de un negocio y sus vacíos en brief.md. Úsala al abrir un proyecto web o cuando el cliente aporte datos nuevos."
---

# Briefing de cliente

## Entrada
Mensajes y materiales del cliente en `projects/<id>/`. Sin `<id>`, propón uno en minúsculas con guiones.

## Pasos
1. Inventaría los materiales y anota la ruta de origen de cada dato.
2. Rellena: nombre comercial y legal; actividad; servicios y precios; zona atendida; dirección, teléfono, email y horario.
3. Rellena: cliente habitual; motivo por el que le eligen; acción deseada (llamada, WhatsApp, reserva, presupuesto, visita); quién atiende los contactos y en qué plazo.
4. Rellena: pruebas reales (años, certificaciones, reseñas con fuente, trabajos); marca (logo, colores, fotos) y licencia de cada recurso; webs que le gustan o rechaza; dominio y plazo.
5. Marca cada vacío como `[PENDIENTE]`. No lo completes por analogía con el sector.
6. Agrupa hasta 8 preguntas, primero las que bloquean: actividad, zona, contacto y acción deseada.

## Salida
`projects/<id>/brief.md` con tres bloques: hechos (dato · fuente), `[PENDIENTE]` y preguntas.

## Verificación
- [ ] Cada hecho tiene fuente.
- [ ] Ningún campo está vacío sin `[PENDIENTE]`.
- [ ] No hay precios, reseñas, cifras ni acreditaciones que el cliente no haya aportado.
- [ ] No se ha copiado ningún dato de otro proyecto.
