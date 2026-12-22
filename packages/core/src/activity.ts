import { all, type Context } from "./context.ts";
import { findAgent } from "./agents.ts";
import { getProject } from "./projects.ts";
import { type AgencyEvent, EVENT_ORIGINS, oneOf } from "./types.ts";

export interface ActivityFilter {
  projectId?: string;
  agentId?: string;
  origin?: string;
  limit?: number;
}

/** Actividad, de la más reciente a la más antigua. */
export function listEvents(ctx: Context, filter: ActivityFilter = {}): AgencyEvent[] {
  const project = filter.projectId ? getProject(ctx, filter.projectId).id : null;
  const agent = filter.agentId ? findAgent(filter.agentId).id : null;
  const origin = filter.origin ? oneOf(filter.origin, EVENT_ORIGINS, "Origen") : null;
  const limit = Number.isInteger(filter.limit) ? Math.min(Math.max(filter.limit!, 1), 500) : 50;

  return all<AgencyEvent>(ctx,
    `SELECT id, project_id AS projectId, task_id AS taskId, agent_id AS agentId, type, origin, message,
       created_at AS createdAt FROM events
     WHERE (? IS NULL OR project_id = ?) AND (? IS NULL OR agent_id = ?) AND (? IS NULL OR origin = ?)
     ORDER BY seq DESC LIMIT ?`,
    project, project, agent, agent, origin, origin, limit);
}
