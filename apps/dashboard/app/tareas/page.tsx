import type { Metadata } from "next";
import Link from "next/link";
import { TaskCard } from "@/components/TaskCard";
import { Empty, PageHeader, Section } from "@/components/ui";
import { statusLabel } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { orNotFound } from "@/lib/server/lookup";

export const metadata: Metadata = { title: "Tareas" };

const COLUMNS = ["pending", "assigned", "working", "waiting", "reviewing", "completed", "blocked"] as const;

export default async function Tasks({ searchParams }: { searchParams: Promise<{ proyecto?: string }> }) {
  const { proyecto } = await searchParams;
  const data = withAgency((agency) => {
    const projects = agency.listProjects({ includeArchived: true });
    const tasks = orNotFound(() => agency.listTasks({ projectId: proyecto || undefined }));
    const blockers = new Map<string, string | null>();
    const cards = tasks.map((task) => {
      const project = projects.find((p) => p.id === task.projectId)!;
      const open = project.status !== "archived";
      if (!blockers.has(project.id)) blockers.set(project.id, agency.workflowStatus(project.id).deliveryBlocker);
      const waitingOn = agency.listDependencies(task.id)
        .filter((d) => d.required && agency.getTask(d.dependsOnId).status !== "completed").length;
      return { task, open, projectName: project.name, waitingOn, deliveryBlocker: blockers.get(project.id) ?? null };
    });
    return { cards, projects, agents: agency.listAgents().map(({ id, name }) => ({ id, name })) };
  });
  const closed = data.cards.filter((c) => c.task.status === "failed" || c.task.status === "cancelled");

  const list = (cards: typeof data.cards) => cards.map(({ open, ...card }) =>
    open ? <TaskCard key={card.task.id} agents={data.agents} {...card} /> : (
      <li key={card.task.id} className="card p-3 text-sm">{card.task.title}<span className="block text-xs text-muted">Proyecto archivado</span></li>
    ));

  return (
    <>
      <PageHeader title="Tareas" description="Cada botón registra un cambio declarado; no ejecuta ningún agente.">
        <form className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="proyecto">Proyecto</label>
            <select className="input" id="proyecto" name="proyecto" defaultValue={proyecto ?? ""} key={proyecto ?? ""}>
              <option value="">Todos los activos</option>
              {data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <button className="btn">Filtrar</button>
        </form>
      </PageHeader>

      {data.cards.length === 0 && (
        <div className="mb-4">
          <Empty href="/proyectos" cta="Ir a proyectos">No hay tareas. Planifica el flujo de un proyecto para crearlas.</Empty>
        </div>
      )}

      <div className="relative overflow-x-auto pb-2" role="region" aria-label="Tablero de tareas" tabIndex={0}>
        <div className="grid gap-3 lg:auto-cols-[15rem] lg:grid-flow-col">
          {COLUMNS.map((status) => {
            const cards = data.cards.filter((c) => c.task.status === status);
            return (
              <section key={status} className="min-w-0 rounded-lg border border-line bg-sidebar p-2">
                <h2 className="flex justify-between px-1 pb-2 text-sm font-semibold">
                  {statusLabel(status)}<span className="text-muted">{cards.length}</span>
                </h2>
                {cards.length === 0
                  ? <p className="px-1 text-xs text-muted">Sin tareas.</p>
                  : <ul className="space-y-2">{list(cards)}</ul>}
              </section>
            );
          })}
        </div>
      </div>

      <Section title="Fallidas y canceladas">
        {closed.length === 0
          ? <p className="text-sm text-muted">Ninguna.</p>
          : <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{list(closed)}</ul>}
      </Section>
      {proyecto && <p className="mt-4 text-sm"><Link className="link" href="/tareas">Ver todos los proyectos</Link></p>}
    </>
  );
}
