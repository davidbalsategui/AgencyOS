import registry from "@agencyos/shared/agents.json" with { type: "json" };
import { all, type Context, one } from "./context.ts";
import { getProject } from "./projects.ts";
import { AgencyError, type EventOrigin, type Task } from "./types.ts";

export type Agent = (typeof registry)[number];
export type AgentState = "idle" | "working" | "waiting" | "reviewing" | "completed" | "blocked" | "offline";

export interface AgentStatus {
  agent: Agent;
  /** Derivado de lo registrado en AgencyOS; no prueba que el modelo se esté ejecutando. */
  state: AgentState;
  /** "observed" solo si un evento observado respalda la tarea actual. */
  evidence: "declared" | "observed" | null;
  activeProjectId: string | null;
  assigned: number;
  completed: number;
  tasks: Task[];
  lastActivityAt: string | null;
  lastActivityOrigin: EventOrigin | null;
}

export const listAgents = (): Agent[] => registry;

export function findAgent(id: string): Agent {
  const agent = registry.find((a) => a.id === id);
  if (!agent) throw new AgencyError(`Agente desconocido: "${id}"`);
  return agent;
}

// De más a menos prioritario cuando un agente tiene varias tareas.
const CURRENT = [
  ["working", "working"], ["reviewing", "reviewing"], ["waiting", "waiting"],
  ["blocked", "blocked"], ["failed", "blocked"],
] as const;

export function agentStatus(ctx: Context, agentId: string, projectId?: string): AgentStatus {
  const agent = findAgent(agentId);
  if (projectId) getProject(ctx, projectId);
  const scope = projectId ?? null;

  const tasks = all<Task>(ctx,
    `SELECT t.id, t.project_id AS projectId, t.title, t.description, t.status, t.priority, t.agent_id AS agentId,
       t.created_at AS createdAt, t.updated_at AS updatedAt, t.started_at AS startedAt, t.completed_at AS completedAt
     FROM tasks t JOIN projects p ON p.id = t.project_id
     WHERE t.agent_id = ? AND (p.id = ? OR (? IS NULL AND p.status <> 'archived'))
     ORDER BY t.updated_at DESC, t.rowid DESC`, agent.id, scope, scope);
  const last = one<{ createdAt: string; origin: EventOrigin }>(ctx,
    `SELECT created_at AS createdAt, origin FROM events
     WHERE agent_id = ? AND (? IS NULL OR project_id = ?) ORDER BY seq DESC LIMIT 1`, agent.id, scope, scope);

  let current: Task | undefined;
  let state: AgentState | undefined;
  for (const [taskStatus, agentState] of CURRENT) {
    current = tasks.find((t) => t.status === taskStatus);
    if (current) {
      state = agentState;
      break;
    }
  }
  const open = tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
  const completed = tasks.filter((t) => t.status === "completed").length;
  if (!state) {
    if (!open.length && completed) state = "completed";
    else if (!tasks.length && agent.kind === "external") state = "offline";
    else state = "idle";
  }

  let evidence: AgentStatus["evidence"] = null;
  if (current) {
    const observed = one(ctx, "SELECT 1 FROM events WHERE task_id = ? AND agent_id = ? AND origin = 'observed'",
      current.id, agent.id);
    evidence = observed ? "observed" : "declared";
  }

  return {
    agent,
    state,
    evidence,
    activeProjectId: current?.projectId ?? open[0]?.projectId ?? null,
    assigned: open.length,
    completed,
    tasks,
    lastActivityAt: last?.createdAt ?? null,
    lastActivityOrigin: last?.origin ?? null,
  };
}
