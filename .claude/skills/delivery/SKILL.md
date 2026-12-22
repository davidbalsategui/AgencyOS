---
name: delivery
description: "Verifica una web terminada, sus licencias y pendientes antes de entregarla al propietario. Úsala al cerrar un proyecto."
---

# Entrega

## Entrada
`projects/<id>/` completo: `brief.md`, documentos de cada especialista y `website/`.

## Pasos
1. Compila desde limpio y recorre cada página, enlace, CTA y formulario.
2. Contrasta datos de contacto, precios y afirmaciones de la web con `brief.md`.
3. Busca `[PENDIENTE]`, `[HIPÓTESIS]`, texto de relleno y marcas de demo en el resultado compilado.
4. Revisa 360 y 1280 px, teclado y contraste.
5. Anota cada recurso (imagen, fuente, icono, librería): origen, licencia y uso comercial. Sin prueba, se retira.
6. Comprueba que no viajan `.env`, credenciales ni datos de otro cliente.
7. Pide la revisión independiente de Orion; si no se ejecutó, indícalo.
8. No despliegues: pide la aprobación del propietario.

## Salida
`projects/<id>/delivery.md`: comprobaciones (resultado y evidencia), licencias, pendientes, límites de lo probado e instrucciones de publicación.

## Verificación
- [ ] Cada casilla tiene evidencia o figura como "no comprobado".
- [ ] Cero recursos sin licencia documentada.
- [ ] Cero marcadores pendientes en la web compilada; si quedan, el estado es "no entregable".
- [ ] La aprobación del propietario consta o está pendiente de forma explícita.
