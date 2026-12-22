import type { Metadata } from "next";
import Link from "next/link";
import { AgentAvatar } from "@/components/AgentAvatar";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PageHeader, Status } from "@/components/ui";
import { formatDate } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { agentViews } from "@/lib/server/agent-view";
import { liveState } from "@/lib/server/state";

export const metadata: Metadata = { title: "Agentes" };

export default async function Agents() {
  const { views, state } = withAgency((a) => ({ views: agentViews(a), state: liveState(a) }));
  return (
    <>
      <LiveRefresh initial={JSON.stringify(state)} />
      <PageHeader title="Agentes" description="Un estado declarado no prueba que un modelo se esté ejecutando." />
      <ul className="card rows">
        {views.map(({ agent, state: s, status, project, skills, lastActivityAt }) => (
          <li key={agent.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.5fr)]">
            <div className="flex min-w-0 gap-3">
              <AgentAvatar name={agent.name} color={agent.color} />
              <div className="min-w-0">
                <h2 className="font-semibold"><Link className="link" href={`/agentes/${agent.id}`}>{agent.name}</Link></h2>
                <p className="text-sm">{agent.role}</p>
                <p className="text-sm text-muted">{agent.specialties.join(", ")}</p>
              </div>
            </div>
            <div className="text-sm">
              <Status value={s.status} /> <span className="text-muted">({s.statusSource})</span>
              <p className="mt-1 text-muted">Proveedor: {agent.provider}</p>
              <p className="text-muted">Modelo preferido: {agent.model ?? "No disponible"}</p>
            </div>
            <dl className="text-sm">
              <div><dt className="inline text-muted">Skills: </dt><dd className="inline">{skills.map((x) => x.name).join(", ") || "Ninguna registrada"}</dd></div>
              <div><dt className="inline text-muted">Proyecto actual: </dt><dd className="inline">{project ?? "Ninguno"}</dd></div>
              <div><dt className="inline text-muted">Tareas: </dt><dd className="inline">{status.assigned} abiertas, {status.completed} completadas</dd></div>
              <div><dt className="inline text-muted">Última actividad: </dt><dd className="inline">{formatDate(lastActivityAt)}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
