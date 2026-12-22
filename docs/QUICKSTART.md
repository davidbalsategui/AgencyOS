# AgencyOS · Guía rápida

Todo funciona en tu equipo. Requisitos: Node.js 24 o superior y npm.

## 1. Iniciar
    npm ci
    powershell -File scripts\start.ps1 -Web clinica-aurea
Panel: http://localhost:3000 · Web de demostración: http://localhost:4322 (omite `-Web` si no la tienes).
Si Windows bloquea scripts, no cambies la política: usa `npm run build` y `npm run start`.
Para desarrollar el panel: `npm run dev`.

## 2. Panel
Inicio resume la agencia; la barra lateral lleva a oficina, proyectos, tareas, agentes, revisiones, actividad y consumo.

## 3. Crear un cliente
Clientes → nombre comercial y sector → Guardar cliente. No introduzcas datos personales.

## 4. Crear un proyecto
Proyectos → Nuevo → nombre, modo (ECO, Estándar, Premium) y cliente.

## 5. Encargar una web
En Claude Code, dentro de esta carpeta:
    /create-website <nombre>, sector <sector>. Objetivo: … Servicios: … Contacto: …
El panel registra tareas y estados, pero no ejecuta agentes: el trabajo lo hace Claude Code.

## 6. Ver la actividad
Oficina y Actividad distinguen «declarado» (tareas) de «observado» (hooks). Para lo segundo:
    npm run hooks -- install
Reinicia Claude Code, compruébalo con `/hooks` y retíralos con `npm run hooks -- uninstall`.
Solo se guardan identificador de sesión y agente, tipo, herramienta, modelo y hora.

## 7. Solicitar una revisión
Revisiones → Solicitar revisión. Entrega a Codex el archivo
`projects/<proyecto>/reviews/<id>/request.md` (o `reviews/<id>/request.md` si es de AgencyOS).

## 8. Correcciones
Registrar informe y veredicto es cosa del propietario (la web no lo hace):
    npm run agency -- review report <id> <informe.md>
    npm run agency -- review verdict <id> APPROVED|CHANGES_REQUIRED|BLOCKED
Una solicitud marcada como obsoleta no puede aprobar la versión actual: pide otra.
Máximo dos ciclos de corrección automáticos.

## 9. Consumo
El panel no conoce tu cuota, tokens ni coste; muestra «No disponible». Para la cuota usa `/usage` en Claude Code.
ECO reduce delegaciones; el panel y las animaciones no llaman a ningún modelo.

## 10. Detener
Ctrl+C en la terminal donde lo arrancaste.

## Problemas frecuentes
- Puerto 3000 ocupado: cierra la otra instancia del panel.
- «La base de datos es de una versión más reciente»: actualiza el repositorio.
- Probar sin tocar tus datos: define `AGENCYOS_HOME` con una carpeta temporal
  (`node scripts/demo-data.mjs` añade datos ficticios allí).
