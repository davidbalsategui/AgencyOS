import type { Agency } from "@agencyos/core";
import skills from "@agencyos/shared/skills.json" with { type: "json" };
import { translateStatuses } from "../labels.ts";
import type { LiveState, OfficeAgent } from "../office-types.ts";

/** El observado vigente manda; si no, lo declarado en tareas; si no hay nada, "sin señal". */
export function officeAgents(agency: Agency): OfficeAgent[] {
  const live = new Set(agency.liveActivity().map((l) => l.agentId));
  const names = new Map(agency.listProjects({ includeArchived: true }).map((p) => [p.id, p.name]));
  return agency.listAgents().map((agent) => {
    const status = agency.agentStatus(agent.id);
    const observed = live.has(agent.id);
    // Junto a actividad observada solo se muestra trabajo en curso, no una tarea detenida.
    const current = observed ? ["working", "reviewing"] : ["working", "reviewing", "waiting", "blocked", "failed"];
    const task = status.tasks.find((t) => current.includes(t.status));
    return {
      id: agent.id,
      name: agent.name,
      role: agent.role,
      color: agent.color,
      status: observed ? "working" : status.state,
      statusSource: observed ? "observado" : task ? "declarado" : "sin señal",
      task: task?.title,
      project: task ? names.get(task.projectId) : undefined,
      skills: skills.filter((s) => s.agent === agent.id).map((s) => s.name),
      recent: agency.listEvents({ agentId: agent.id, limit: 3 }).map((e) => translateStatuses(e.message)),
      completed: status.tasks.filter((t) => t.status === "completed").length,
    };
  });
}

export function pendingReviews(agency: Agency) {
  const projects = agency.listProjects({ includeArchived: true });
  return [
    ...agency.listReviews(),
    ...projects.flatMap((p) => agency.listReviews(p.id)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function liveState(agency: Agency): LiveState {
  const agents = officeAgents(agency);
  const projects = agency.listProjects();
  return {
    agents,
    counters: {
      activeProjects: projects.filter((p) => p.status !== "completed").length,
      openTasks: agency.listTasks({ open: true }).length,
      workingAgents: agents.filter((a) => a.status === "working").length,
      pendingReviews: pendingReviews(agency).filter((r) => r.status !== "completed").length,
    },
    version: `${agency.listEvents({ limit: 1 })[0]?.id ?? ""}:${agency.listObservations({ limit: 1 })[0]?.id ?? ""}`,
  };
}
