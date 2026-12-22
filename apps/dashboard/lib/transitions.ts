// Acciones que el panel ofrece para cada estado. Refleja las transiciones del núcleo; la prueba
// test/transitions.test.ts las contrasta con él para detectar divergencias.
import type { TaskStatus } from "@agencyos/core";

export const TASK_ACTIONS = ["start", "resume", "wait", "review", "complete", "approve", "block", "fail", "reopen", "cancel"] as const;
export type TaskAction = (typeof TASK_ACTIONS)[number];

export const ACTION_LABELS: Record<TaskAction, string> = {
  start: "Iniciar",
  resume: "Reanudar",
  wait: "Poner en espera",
  review: "Pasar a revisión",
  complete: "Completar",
  approve: "Aprobar entrega",
  block: "Bloquear",
  fail: "Marcar fallida",
  reopen: "Reabrir",
  cancel: "Cancelar",
};

export interface TaskContext {
  status: TaskStatus;
  stage?: string | null;
  /** Dependencias obligatorias sin completar. */
  waitingOn?: number;
  /** Motivo por el que la entrega no puede avanzar. */
  deliveryBlocker?: string | null;
}

const BY_STATUS: Record<TaskStatus, TaskAction[]> = {
  pending: ["block", "cancel"],
  assigned: ["start", "block", "cancel"],
  working: ["complete", "review", "wait", "block", "fail", "cancel"],
  waiting: ["resume", "block", "fail", "cancel"],
  reviewing: ["complete", "resume", "block", "fail", "cancel"],
  blocked: ["reopen", "cancel"],
  failed: ["reopen", "cancel"],
  completed: [],
  cancelled: [],
};

const ASSIGNABLE: TaskStatus[] = ["pending", "assigned", "blocked", "failed"];
export const canAssign = (status: TaskStatus): boolean => ASSIGNABLE.includes(status);

export function offeredActions(task: TaskContext): TaskAction[] {
  const delivery = task.stage === "delivery";
  return BY_STATUS[task.status].flatMap((action): TaskAction[] => {
    const starts = action === "start" || action === "resume";
    if (starts && (task.waitingOn ?? 0) > 0) return [];
    if (starts && delivery && task.deliveryBlocker) return [];
    if (action === "complete" && delivery) {
      return task.status === "reviewing" && !task.deliveryBlocker ? ["approve"] : [];
    }
    return [action];
  });
}
