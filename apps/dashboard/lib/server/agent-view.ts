import type { Agency } from "@agencyos/core";
import skills from "@agencyos/shared/skills.json" with { type: "json" };
import { officeAgents } from "./state.ts";

export function agentViews(agency: Agency) {
  const office = new Map(officeAgents(agency).map((a) => [a.id, a]));
  const projects = new Map(agency.listProjects({ includeArchived: true }).map((p) => [p.id, p.name]));
  return agency.listAgents().map((agent) => {
    const status = agency.agentStatus(agent.id);
    const observation = agency.listObservations({ agentId: agent.id, limit: 1 })[0];
    const last = [status.lastActivityAt, observation?.at].filter(Boolean).sort().at(-1) ?? null;
    return {
      agent,
      state: office.get(agent.id)!,
      status,
      project: status.activeProjectId ? projects.get(status.activeProjectId) ?? null : null,
      projects,
      skills: skills.filter((s) => s.agent === agent.id),
      lastActivityAt: last,
    };
  });
}
