"use server";

import type { Agency } from "@agencyos/core";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { translateStatuses } from "../labels.ts";
import { parsePrefs, PREFS_COOKIE } from "../prefs.ts";
import { TASK_ACTIONS, type TaskAction } from "../transitions.ts";
import { withAgency } from "./agency.ts";

export interface ActionState {
  error?: string;
  ok?: string;
}

const field = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, 2000).trim() : "";
};

/** Solo los errores del núcleo se muestran; el resto queda en el registro del servidor. */
function mutate(success: string, work: (agency: Agency) => unknown): ActionState {
  try {
    withAgency(work);
  } catch (error) {
    if (error instanceof Error && error.name === "AgencyError") return { error: translateStatuses(error.message) };
    console.error(error);
    return { error: "No se ha podido completar la operación. Revisa la consola del panel." };
  }
  revalidatePath("/", "layout");
  return { ok: success };
}

export async function createProjectAction(_: ActionState, form: FormData): Promise<ActionState> {
  const mode = field(form, "mode");
  if (mode === "premium" && form.get("confirmPremium") !== "on") {
    return { error: "Confirma que solicitas expresamente el modo premium." };
  }
  let id = "";
  const result = mutate("Proyecto creado", (agency) => {
    id = agency.createProject({ name: field(form, "name"), mode, clientId: field(form, "clientId") || undefined }).id;
  });
  if (result.error) return result;
  redirect(`/proyectos/${id}`);
}

export async function createClientAction(_: ActionState, form: FormData): Promise<ActionState> {
  return mutate("Cliente guardado", (a) => a.createClient({ name: field(form, "name"), sector: field(form, "sector") }));
}

export async function assignClientAction(_: ActionState, form: FormData): Promise<ActionState> {
  return mutate("Cliente vinculado", (a) => a.assignClient(field(form, "projectId"), field(form, "clientId") || null));
}

export async function planAction(_: ActionState, form: FormData): Promise<ActionState> {
  return mutate("Flujo planificado", (a) => a.planWorkflow(field(form, "projectId"), {
    include: form.get("backend") === "on" ? ["backend"] : [],
    premium: form.get("confirmPremium") === "on",
  }));
}

export async function archiveAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el archivado." };
  return mutate("Proyecto archivado", (a) => a.archiveProject(field(form, "projectId")));
}

export async function requestReviewAction(_: ActionState, form: FormData): Promise<ActionState> {
  return mutate("Solicitud creada. Entrégala al revisor; el panel no ejecuta ningún modelo.", (a) =>
    a.requestReview({ projectId: field(form, "projectId") || undefined, scope: field(form, "scope") || undefined }));
}

export async function assignTaskAction(_: ActionState, form: FormData): Promise<ActionState> {
  const agentId = field(form, "agentId");
  if (!agentId) return { error: "Elige un agente." };
  return mutate("Agente asignado", (a) => a.assignTask(field(form, "taskId"), agentId));
}

export async function taskAction(_: ActionState, form: FormData): Promise<ActionState> {
  const action = field(form, "action") as TaskAction;
  if (!TASK_ACTIONS.includes(action)) return { error: "Acción no válida." };
  if (action === "approve" && form.get("confirm") !== "on") return { error: "Marca la casilla para aprobar." };
  const id = field(form, "taskId");
  return mutate("Tarea actualizada", (a) => {
    const run: Record<TaskAction, () => unknown> = {
      start: () => a.startTask(id),
      resume: () => a.startTask(id),
      wait: () => a.waitTask(id),
      review: () => a.reviewTask(id),
      complete: () => a.completeTask(id),
      approve: () => a.approveDelivery(a.getTask(id).projectId),
      block: () => a.blockTask(id),
      fail: () => a.failTask(id),
      reopen: () => a.reopenTask(id),
      cancel: () => a.cancelTask(id),
    };
    return run[action]();
  });
}

export async function savePrefsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const prefs = parsePrefs(JSON.stringify({
    theme: field(form, "theme"),
    defaultMode: field(form, "defaultMode"),
    animations: form.get("animations") === "on",
    reducedMotion: form.get("reducedMotion") === "on",
    officeLabels: form.get("officeLabels") === "on",
  }));
  (await cookies()).set(PREFS_COOKIE, JSON.stringify(prefs), {
    path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "strict", httpOnly: true,
  });
  revalidatePath("/", "layout");
  return { ok: "Preferencias guardadas" };
}
