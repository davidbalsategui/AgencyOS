const STATUS: Record<string, string> = {
  pending: "Pendiente", assigned: "Asignado", working: "En proceso", waiting: "En espera",
  reviewing: "En revisión", completed: "Completado", blocked: "Bloqueado", failed: "Fallida", cancelled: "Cancelada",
  draft: "Borrador", planning: "Planificación", in_progress: "En curso", review: "En revisión", archived: "Archivado",
  idle: "Sin tarea activa", offline: "Sin conexión", requested: "Solicitada", report_received: "Informe recibido",
  APPROVED: "Aprobada", CHANGES_REQUIRED: "Requiere cambios", BLOCKED: "Bloqueada",
};

export const reviewState = (review: { status: string; verdict: string | null }): string =>
  review.verdict ?? (review.status === "in_progress" ? "report_received" : review.status);

export const MODE_LABELS: Record<string, string> = { eco: "ECO", standard: "Estándar", premium: "Premium" };
export const PRIORITY_LABELS: Record<string, string> = { low: "Baja", medium: "Media", high: "Alta", critical: "Crítica" };
export const ORIGIN_LABELS: Record<string, string> = { manual: "Manual", test: "Prueba", observed: "Observado" };

export const EVENT_LABELS: Record<string, string> = {
  project_created: "Proyecto creado", project_updated: "Proyecto actualizado", project_archived: "Proyecto archivado",
  task_created: "Tarea creada", task_assigned: "Tarea asignada", task_started: "Tarea iniciada",
  task_completed: "Tarea completada", task_failed: "Tarea fallida", task_blocked: "Tarea bloqueada",
  task_waiting: "Tarea en espera", task_reviewing: "Tarea en revisión", task_cancelled: "Tarea cancelada",
  task_reopened: "Tarea reabierta", review_requested: "Revisión solicitada", review_completed: "Revisión cerrada",
  handoff_created: "Traspaso", deliverable_ready: "Entregable listo", correction_requested: "Corrección solicitada",
  correction_limit_reached: "Límite de correcciones",
};

export const OBSERVATION_LABELS: Record<string, string> = {
  session_start: "Inicio de sesión", session_end: "Fin de sesión", subagent_start: "Subagente iniciado",
  subagent_stop: "Subagente detenido", tool_start: "Herramienta iniciada", tool_end: "Herramienta finalizada",
  stop: "Turno terminado",
};

export const statusLabel = (value: string): string => STATUS[value] ?? value;

/** Traduce los nombres internos de estado que aparecen dentro de los mensajes del núcleo. */
export const translateStatuses = (message: string): string =>
  message.replace(/\b(pending|assigned|working|waiting|reviewing|completed|blocked|failed|cancelled)\b/g,
    (word) => `«${STATUS[word]}»`);

const DATE = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" });
export const formatDate = (iso: string | null): string => (iso ? DATE.format(new Date(iso)) : "Sin registro");

export function formatDuration(ms: number): string {
  if (ms < 60_000) return "menos de 1 min";
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
