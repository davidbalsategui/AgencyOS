import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Empty, PageHeader, Section, Status } from "@/components/ui";
import { EVENT_LABELS, formatDate, OBSERVATION_LABELS, ORIGIN_LABELS } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { agentViews } from "@/lib/server/agent-view";

export const metadata: Metadata = { title: "Agente" };

export default async function AgentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = withAgency((agency) => {
    const view = agentViews(agency).find((v) => v.agent.id === id);
    if (!view) return null;
    const history = [
      ...agency.listEvents({ agentId: id, limit: 50 }).map((e) => ({
        key: e.id, at: e.createdAt, text: `${EVENT_LABELS[e.type]} · ${e.message}`, origin: ORIGIN_LABELS[e.origin],
      })),
      ...agency.listObservations({ agentId: id, limit: 50 }).map((o) => ({
        key: `o${o.id}`, at: o.at, text: `${OBSERVATION_LABELS[o.kind]}${o.tool ? ` · ${o.tool}` : ""}`, origin: "Observado",
      })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
    return { ...view, history };
  });
  if (!data) notFound();
  const { agent, state, status, projects, skills, history } = data;

  return (
    <>
      <PageHeader title={agent.name} description={`${agent.role} · ${agent.specialties.join(", ")}`}>
        <div className="flex items-center gap-3">
          <AgentAvatar name={agent.name} color={agent.color} size={44} />
          <span><Status value={state.status} /> <span className="text-sm text-muted">({state.statusSource})</span></span>
        </div>
      </PageHeader>
      <p className="text-sm text-muted">
        Proveedor: {agent.provider} · Modelo preferido: {agent.model ?? "No disponible"} · Última actividad: {formatDate(data.lastActivityAt)}
      </p>

      <Section title="Skills">
        {skills.length === 0 ? <Empty>Sin skills registradas.</Empty> : (
          <ul className="card rows">
            {skills.map((s) => <li key={s.id} className="px-4 py-3 text-sm"><span className="font-medium">{s.name}</span>. {s.description}</li>)}
          </ul>
        )}
      </Section>

      <Section title="Tareas">
        {status.tasks.length === 0 ? <Empty>Sin tareas asignadas.</Empty> : (
          <ul className="card rows">
            {status.tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  {t.title}
                  <Link className="link block text-sm" href={`/proyectos/${t.projectId}`}>{projects.get(t.projectId)}</Link>
                </span>
                <Status value={t.status} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Historial">
        {history.length === 0 ? <Empty>Sin actividad registrada ni observada.</Empty> : (
          <ul className="card rows">
            {history.map((h) => (
              <li key={h.key} className="px-4 py-3 text-sm">
                <p>{h.text}</p>
                <p className="text-muted">{formatDate(h.at)} · {h.origin}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
