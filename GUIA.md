# AgencyOS · Manual de ejecución
Copia los archivos del kit a la raíz del repositorio. Si ya tienes CLAUDE.md, AGENTS.md o docs/progress.md, integra las secciones sin perder tus instrucciones ni tu avance. Guarda una copia previa fuera del repositorio. Usa las terminales de Claude Code y Codex en esa misma carpeta.

CLAUDE.md contiene las reglas estables que Claude Code carga al iniciar. docs/progress.md conserva el punto de reanudación. Los prompts se leen uno por uno. No hace falta pegar el manual en la memoria ni activar memoria automática personal.

Antes de empezar, comprueba con /status la cuenta de Claude Code y con /usage el uso si tu versión lo permite. Revisa la facturación adicional en tu cuenta. ECO es una pauta de trabajo. No garantiza una cuota. Las skills se crean en 03 y 08 sin instalar catálogos externos.

## Secuencia
Copia la instrucción corta del paso correspondiente en la herramienta indicada. Espera al resultado antes de continuar. Tras 02 y 03 abre una nueva sesión para comprobar el descubrimiento. Tras cada revisión, corrige y vuelve a comprobar si hay bloqueos. Codex solo escribe informes, por lo que Atlas registra el veredicto en el siguiente paso. Para retomar usa el número de la tabla si el progreso aún apunta a una revisión ya terminada.

### 01 · Claude · Preparar el repositorio

> Lee prompts/01.md y ejecuta solo ese encargo.

Comprueba la raíz, Git, Node LTS y npm. Conserva cualquier implementación previa. Configura npm workspaces para apps/* y packages/* con TypeScript, scripts de comprobación y README de arranque. Excluye del Git datos locales, projects/, reviews/, .env salvo ejemplos vacíos, SQLite y auxiliares, logs, dependencias, builds y ajustes personales. Comprueba con git check-ignore y avisa si ya hay archivos sensibles rastreados sin mostrar contenido. Verifica una prueba mínima. No crees aún el panel. Al cerrar, deja como siguiente paso Claude 02.

### 02 · Claude · Configurar seis especialistas

> Lee prompts/02.md y ejecuta solo ese encargo.

Crea .claude/agents/{nova,luna,leo,axel,kai,sage}.md con frontmatter oficial, nombre en minúsculas, descripción de activación, herramientas mínimas y modelo compatible. Haiku para Nova, Leo y Sage, Sonnet para el resto si están disponibles. Nova entrega strategy.md con audiencia y oferta. Luna design.md con tipografía, paleta y móvil. Leo copy.md con títulos y CTA. Axel implementa interfaz accesible. Kai integra formularios y persistencia solo si se requiere. Sage entrega seo.md con búsquedas locales y metadatos. Acota cada rol a 45 líneas, sin delegación ni precarga masiva. Registra los ocho puestos con id, proveedor, rol y avatar en packages/shared/agents.json. Valida YAML e identificadores sin invocar agentes. Explica cómo comprobar /agents. Al cerrar, deja como siguiente paso Claude 03.

### 03 · Claude · Instalar skills locales

> Lee prompts/03.md y ejecuta solo ese encargo.

Crea skills nativas en .claude/skills/<nombre>/SKILL.md con name y description válidos, entrada, pasos, salida y criterio verificable. client-brief recoge hechos y vacíos. business-strategy define oferta y cliente. visual-design fija jerarquía, componentes y contraste. conversion-copy redacta CTA y objeciones. astro-site estructura páginas ligeras. secure-forms cubre validación en servidor y privacidad. local-seo comprueba metadatos y datos reales. delivery verifica entrega y licencias. Máximo 45 líneas cada una. Reutiliza equivalentes existentes. Evita plugins externos. Verifica nombres únicos y explica cómo comprobar descubrimiento en una sesión nueva. Al cerrar, deja como siguiente paso Claude 04.

### 04 · Claude · Motor de tareas

> Lee prompts/04.md y ejecuta solo ese encargo.

Implementa packages/core con SQLite local, migraciones y CLI documentada. Proyectos, tareas, dependencias, eventos y revisiones con IDs, marcas temporales, agente y rutas relativas. Estados pending, assigned, working, waiting, reviewing, completed, blocked, failed y cancelled. Permite crear, listar, asignar, iniciar y completar. Valida transiciones, dependencias, aislamiento y rutas. Usa parámetros SQL y transacciones. Prueba persistencia tras reinicio, ciclos, duplicados y errores en una base temporal. Al cerrar, deja como siguiente paso Claude 05.

### 05 · Claude · Comunicación y traspaso

> Lee prompts/05.md y ejecuta solo ese encargo.

Implementa un flujo local de brief, estrategia, diseño, textos, implementación, SEO y revisión. Omite pasos innecesarios. Cada tarea guarda objetivo, dependencias, archivos de entrada y salida y criterio de aceptación. Añade comandos para solicitar revisión y registrar informe de Codex con veredicto. Prueba un traspaso entre dos roles con datos sintéticos aislados. Documenta el recorrido en README. No lances modelos. Al cerrar, deja como siguiente paso Codex 06.

### 06 · Codex · Revisión del núcleo

> Lee prompts/06.md y ejecuta solo ese encargo.

Revisa las fases 01 a 05, especialmente aislamiento, persistencia, agentes y carga de contexto. Comprueba scripts y ejecuta pruebas locales seguras. Guarda reviews/core.md. Si hay cambios usa el prompt de corrección y después el de reverificación del manual.

### 07 · Claude · Plantilla de negocio

> Lee prompts/07.md y ejecuta solo ese encargo.

Lee reviews/core.md y registra el veredicto. Si faltan pruebas esenciales o hay bloqueos pendientes, detente. Crea templates/business-base con Astro y configuración tipada para marca, tipografía, navegación, servicios, galería opcional, FAQ, contacto y CTA. Usa HTML semántico, poco JS, imágenes adaptables y contenido editable. Oculta secciones sin datos. Incluye SEO básico y desactiva indexación en demo. Verifica build, enlaces internos y navegación por teclado si hay navegador disponible. Al cerrar, deja como siguiente paso Claude 08.

### 08 · Claude · Automatizar el encargo

> Lee prompts/08.md y ejecuta solo ese encargo.

Crea .claude/skills/create-website/SKILL.md invocable manualmente con /create-website y disable-model-invocation: true. Interpreta el encargo, pregunta solo por datos bloqueantes, crea projects/<id>/brief.md, registra tareas en la CLI, selecciona skills y especialistas mínimos, reutiliza la plantilla sin alterar el original y entrega website/ y solicitud para Orion. Impide sobrescrituras y publicación. Prueba la preparación local de un proyecto temporal sin lanzar agentes. Al cerrar, deja como siguiente paso Claude 09.

### 09 · Claude · Primera web

> Lee prompts/09.md y ejecuta solo ese encargo.

Usa el procedimiento create-website para una demo ficticia de Clínica Aurea en Madrid. Objetivo de cita, blanco cálido, verde salvia, títulos editoriales y foco en móvil. Inicio, tratamientos, clínica, FAQ y contacto. Sin testimonios, credenciales ni recogida real de datos. Marca demo y noindex. Trabaja en projects/clinica-aurea/ y registra solo tareas reales. Verifica compilación y proporciona comando de vista local. Al cerrar, deja como siguiente paso Codex 10.

### 10 · Codex · Revisión comercial

> Lee prompts/10.md y ejecuta solo ese encargo.

Examina projects/clinica-aurea/ aunque esté excluido de Git. Revisa textos, CTA, privacidad, navegación por teclado, enlaces y compilación. Si es posible inspecciona 375×812, 768×1024 y 1440×900. Prioriza tres mejoras con mayor impacto y guarda reviews/web.md.

### 11 · Claude · Panel local

> Lee prompts/11.md y ejecuta solo ese encargo.

Lee reviews/web.md y registra el veredicto. Si faltan pruebas esenciales o hay bloqueos pendientes, detente. Crea apps/dashboard con Next.js App Router, Tailwind y TypeScript. Conecta el núcleo desde servidor y limita ejecución a localhost. Valida origen y entradas en mutaciones. Inicio, proyectos, tablero de tareas, ocho agentes, skills, revisiones y consumo observado. Permite crear proyecto y asignar tarea. Usa barra lateral oscura, acento violeta y foco visible. Ofrece estados vacíos y reserva espacio para la oficina. Sin terminal remota ni cifras ficticias. Comprueba build y persistencia al recargar. Al cerrar, deja como siguiente paso Claude 12.

### 12 · Claude · Escenario de oficina

> Lee prompts/12.md y ejecuta solo ese encargo.

Integra PixiJS en cliente con escena isométrica pixel art original. Ocho mesas distinguibles, sala de reuniones, plantas y café. Usa suelo cálido, sombras coherentes y monitores iluminados. Separa mapa, texturas y cámara. Admite zoom, desplazamiento y vista completa. Libera recursos al desmontar. Comprueba render y redimensionado. Deja los personajes para la fase siguiente. Al cerrar, deja como siguiente paso Claude 13.

### 13 · Claude · Personajes y estados

> Lee prompts/13.md y ejecuta solo ese encargo.

Crea ocho personajes pixel art originales diferenciados por ropa, color y accesorios. Anima reposo, caminar, teclear y revisión. Mapea estados de tareas a cada puesto, resuelve tareas simultáneas y muestra inactividad cuando falte señal. Al seleccionar un agente muestra su tarea y último evento. Añade alternativa accesible por teclado, movimiento reducido y pausa en segundo plano. Verifica transiciones con datos de prueba aislados. Al cerrar, deja como siguiente paso Claude 14.

### 14 · Claude · Actividad real

> Lee prompts/14.md y ejecuta solo ese encargo.

Comprueba los hooks oficiales de la versión instalada de Claude Code. Prepara adaptador local opcional y documenta activación y reversión sin sobrescribir ajustes personales. Registra solo IDs, tipo, hora y origen disponibles. Valida entradas, limita tamaño, evita duplicados, caduca sesiones interrumpidas y tolera panel apagado. Actualiza el panel por SSE o consulta local ligera. Mantén Orion manual si falta señal oficial. Separa uso observado y cuota desconocida. Prueba eventos sintéticos aislados. Identifica qué falta validar en vivo. Al cerrar, deja como siguiente paso Claude 15.

### 15 · Claude · Prueba real de bajo consumo

> Lee prompts/15.md y ejecuta solo ese encargo.

Comprueba si están activos los hooks. Si faltan, indica cómo activarlos y deja pendiente la prueba. Si están activos, pide únicamente a Nova resumir el objetivo de la demo en una frase sin editar archivos. Comprueba si hay eventos reales de inicio y fin y atribución correcta. Si no existen, registra la limitación sin repetir llamadas. Verifica la vía manual de Orion. Al cerrar, deja como siguiente paso Codex 16.

### 16 · Codex · Auditoría final

> Lee prompts/16.md y ejecuta solo ese encargo.

Revisa cambios posteriores al núcleo, integración del panel, oficina, privacidad, hooks, costes evitables y pruebas. Verifica que el panel en reposo no inicia peticiones a modelos. Distingue mediciones de estimaciones. Guarda reviews/final.md con bloqueos y mejoras ordenadas por impacto.

### 17 · Claude · Preparar GitHub

> Lee prompts/17.md y ejecuta solo ese encargo.

Lee reviews/final.md y registra el veredicto. Si faltan pruebas esenciales o hay bloqueos pendientes, detente. Revisa git status y archivos rastreados. Comprueba que clientes, secretos, logs, bases y ajustes privados quedan fuera. No muestres valores sensibles. Actualiza README con instalación limpia, scripts reales, hooks opcionales, revisión y arranque local. Ejecuta build y pruebas. Devuelve lista de archivos aptos, pendientes y propuesta de commit. No hagas push ni publiques.

## Prompts reutilizables
Sustituye los elementos entre corchetes antes de enviar.

### Claude · Retomar
> Lee docs/progress.md. Indica la última comprobación y ejecuta solo el siguiente paso si corresponde a Claude. Si toca Codex, dime qué archivo abrir allí y detente.

### Claude · Corregir
> Lee reviews/[core/web/final].md. Corrige los bloqueos confirmados con cambios mínimos. Ejecuta pruebas relevantes y deja las evidencias en reviews/resolution.md. Conserva el informe original. Espera la revisión de Orion.

### Codex · Reverificar
> Revisa los hallazgos de reviews/[core/web/final].md frente a los cambios y reviews/resolution.md. Repite pruebas pertinentes y añade al informe el veredicto actualizado al inicio sin borrar el historial.

### Claude · Error puntual
> ECO. Reproduce [error sin secretos] con [comando]. Aísla la causa y aplica el cambio mínimo. Ejecuta la prueba correspondiente y resume el resultado.

### Claude · Cerrar sesión
> Actualiza docs/progress.md con trabajo comprobado, cambios pendientes, bloqueo y próximo prompt. No implementes nada más.

### Claude · Cliente nuevo tras la fase 08
> /create-website Negocio [nombre], sector [sector], zona [ciudad], objetivo [acción], servicios [lista], material autorizado [rutas], estilo [dirección], modo STANDARD. Pregunta por datos imprescindibles ausentes. Prepara vista local y revisión, sin publicar.

### Claude · Cambios de cliente
> ECO. En projects/[id]/ modifica solo [cambio]. Mantén el resto intacto. Comprueba [criterio] en móvil y escritorio. Resume el diff para Orion.

### Codex · Entrega
> Revisa projects/[id]/website/ frente al brief aprobado. Comprueba build, navegación, formularios en entorno de prueba, privacidad, SEO, licencias y accesibilidad. Guarda reviews/[id]-entrega.md y separa los bloqueos de las recomendaciones.

### GitHub Desktop · Publicación privada
Tras la fase 17 revisa el diff y selecciona solo archivos del sistema. Haz un commit local. Si el repositorio es nuevo usa Publish repository con Keep this code private activado. Si ya tiene remoto verifica propietario, privacidad y rama antes de Push origin. Comprueba en GitHub que aparece el commit y que faltan los datos privados. Mantén los sitios reales en repositorios separados.

Documentación oficial: [memoria](https://code.claude.com/docs/en/memory), [agentes](https://code.claude.com/docs/en/sub-agents), [skills](https://code.claude.com/docs/en/skills), [hooks](https://code.claude.com/docs/en/hooks).
