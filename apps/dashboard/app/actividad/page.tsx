import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHeader } from "@/components/ui";
import { EVENT_LABELS, formatDate, OBSERVATION_LABELS, ORIGIN_LABELS } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { liveState } from "@/lib/server/state";

export const metadata: Metadata = { title: "Actividad" };

type Query = { origen?: string; agente?: string; proyecto?: string };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { origen = "", agente = "", proyecto = "" } = await searchParams;
  const data = withAgency((agency) => {
    const agents = agency.listAgents();
    const projects = agency.listProjects({ includeArchived: true });
    const agentId = agents.find((a) => a.id === agente)?.id;
    const projectId = projects.find((p) => p.id === proyecto)?.id;
    const name = (id: string | null) => agents.find((a) => a.id === id)?.name ?? "Sin agente";
    const eventOrigin = ["manual", "test", "observed"].includes(origen) ? origen : undefined;

    const events = agency.listEvents({ agentId, projectId, origin: eventOrigin, limit: 200 }).map((e) => ({
      key: e.id, at: e.createdAt, observed: e.origin === "observed", tag: ORIGIN_LABELS[e.origin],
      title: EVENT_LABELS[e.type], detail: e.message, who: name(e.agentId),
    }));
    // Las observaciones no pertenecen a ningún proyecto: se ocultan al filtrar por uno.
    const observations = projectId || (origen && origen !== "observed") ? [] :
      agency.listObservations({ agentId, limit: 200 }).map((o) => ({
        key: `o${o.id}`, at: o.at, observed: true, tag: "Observado", title: OBSERVATION_LABELS[o.kind],
        detail: [o.tool, o.model].filter(Boolean).join(" · "), who: name(o.agentId),
      }));
    return {
      rows: [...events, ...observations].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200),
      agents, projects, state: liveState(agency),
    };
  });

  return (
    <>
      <LiveRefresh initial={JSON.stringify(data.state)} />
      <PageHeader title="Actividad" description="Manual y prueba: eventos declarados. Observado: señales de Claude Code." />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-4" key={`${origen}|${agente}|${proyecto}`}>
        {([
          ["origen", "Origen", origen, Object.entries(ORIGIN_LABELS)],
          ["agente", "Agente", agente, data.agents.map((a) => [a.id, a.name])],
          ["proyecto", "Proyecto", proyecto, data.projects.map((p) => [p.id, p.name])],
        ] as const).map(([name, label, value, options]) => (
          <div key={name} className="min-w-0 flex-1 basis-44">
            <label className="label" htmlFor={name}>{label}</label>
            <select className="input" id={name} name={name} defaultValue={value}>
              <option value="">Todos</option>
              {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </div>
        ))}
        <button className="btn btn-primary">Filtrar</button>
        {(origen || agente || proyecto) && <Link className="btn" href="/actividad">Limpiar</Link>}
      </form>

      {data.rows.length === 0 ? <Empty>No hay actividad con estos filtros.</Empty> : (
        <ul className="card rows">
          {data.rows.map((row) => (
            <li key={row.key} className={`border-l-2 px-4 py-3 text-sm ${row.observed ? "border-l-primary" : "border-l-transparent"}`}>
              <p>
                <span className={`badge mr-2 ${row.observed ? "text-accent" : "text-muted"}`}>{row.tag}</span>
                <span className="font-medium">{row.title}</span>{row.detail && ` · ${row.detail}`}
              </p>
              <p className="text-muted">{formatDate(row.at)} · {row.who}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
