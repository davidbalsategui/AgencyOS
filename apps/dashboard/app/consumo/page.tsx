import type { Metadata } from "next";
import { Empty, PageHeader, Section, Stat } from "@/components/ui";
import { formatDuration } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";

export const metadata: Metadata = { title: "Consumo" };

export default async function Usage() {
  const data = withAgency((agency) => {
    const completed = agency.listProjects({ includeArchived: true })
      .flatMap((p) => agency.listTasks({ projectId: p.id, status: "completed" }));
    const durations = completed.filter((t) => t.startedAt && t.completedAt)
      .map((t) => ({ id: t.id, title: t.title, ms: Date.parse(t.completedAt!) - Date.parse(t.startedAt!) }));
    const observations = agency.listObservations({ limit: 1000 });
    const agents = agency.listAgents().map((a) => ({
      name: a.name,
      done: completed.filter((t) => t.agentId === a.id).length,
      signals: observations.filter((o) => o.agentId === a.id).length,
    }));
    const models = [...new Set(observations.flatMap((o) => (o.model ? [o.model] : [])))];
    return { completed: completed.length, durations, agents, models, observations: observations.length };
  });
  const total = data.durations.reduce((sum, d) => sum + d.ms, 0);

  return (
    <>
      <PageHeader title="Consumo" description="Solo datos registrados en este equipo. No se estima ningún coste." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Tareas completadas" value={data.completed} />
        <Stat label="Duración media" value={data.durations.length ? formatDuration(total / data.durations.length) : "No disponible"} />
        <Stat label="Observaciones recientes" value={data.observations} />
        <Stat label="Tokens" value="No disponible" />
        <Stat label="Cuota restante" value="No disponible" />
        <Stat label="Coste" value="No disponible" />
      </div>
      <p className="mt-2 text-sm text-muted">La duración va del inicio al cierre registrado e incluye las esperas. Se cuentan como máximo las últimas 1000 observaciones.</p>

      <Section title="Por agente">
        <div className="card relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr><th className="px-4 py-2 font-medium">Agente</th><th className="px-4 py-2 font-medium">Completadas</th><th className="px-4 py-2 font-medium">Observaciones</th></tr>
            </thead>
            <tbody className="rows">
              {data.agents.map((a) => (
                <tr key={a.name}><th scope="row" className="px-4 py-2 font-medium">{a.name}</th><td className="px-4 py-2 tabular-nums">{a.done}</td><td className="px-4 py-2 tabular-nums">{a.signals}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Duración por tarea">
        {data.durations.length === 0 ? <Empty>No hay tareas completadas con inicio y cierre.</Empty> : (
          <ul className="card rows">
            {data.durations.map((d) => (
              <li key={d.id} className="flex justify-between gap-3 px-4 py-2 text-sm"><span className="min-w-0">{d.title}</span><span className="shrink-0">{formatDuration(d.ms)}</span></li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Modelos observados">
        <p className="text-sm">{data.models.length ? data.models.join(", ") : "No disponible: ninguna señal ha informado del modelo."}</p>
      </Section>
    </>
  );
}
