---
name: secure-forms
description: "Implementa formularios con validación en servidor, antiabuso y privacidad. Úsala cuando una web recoja datos o envíe mensajes."
---

# Formularios seguros

## Entrada
Campos y destino aprobados, `copy.md` y `projects/<id>/website/`. Sin destino confirmado, no simules el envío.

## Pasos
1. Pide solo lo necesario para responder; cada campo extra requiere motivo.
2. HTML: `label`, `type`, `autocomplete`, errores asociados con `aria-describedby`.
3. Servidor: esquema con lista de campos permitidos, tipos y longitudes máximas; rechaza el resto. La validación del navegador no cuenta.
4. Limita método, tamaño del cuerpo y frecuencia; comprueba origen; añade campo trampa. CAPTCHA solo con abuso real.
5. Evita inyección en cabeceras de email, HTML y consultas (parametrizadas).
6. Secretos en variables de entorno; deja `.env.example` vacío.
7. No registres el contenido del mensaje ni datos personales.
8. Privacidad junto al envío: responsable, finalidad, base, destinatarios, plazo y derechos, con enlace a la política. Consentimiento comercial en casilla aparte y sin marcar.
9. El éxito se muestra solo si el destino aceptó el mensaje; si falla, conserva lo escrito y ofrece teléfono o email.

## Salida
Código de servidor en `website/`, `.env.example` y notas de prueba. Los textos legales quedan marcados para revisión del propietario.

## Verificación
- [ ] Prueba local: válido, vacío, demasiado largo, campo desconocido, campo trampa relleno y exceso de envíos.
- [ ] Ningún error revela detalles internos.
- [ ] No hay credenciales en el código.
- [ ] Se indica qué requiere un servicio externo y no se ha probado.
