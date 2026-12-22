import Link from "next/link";
import { LiveRefresh } from "@/components/LiveRefresh";
import { OfficeLive } from "@/components/office/OfficeLive";
import { Empty, PageHeader, Section, Stat, Status } from "@/components/ui";
import { EVENT_LABELS, formatDate, MODE_LABELS, ORIGIN_LABELS, reviewState } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { getPrefs } from "@/lib/server/prefs";
import { liveState, pendingReviews } from "@/lib/server/state";

export default async function Home() {
  const prefs = await getPrefs();
  const data = withAgency((agency) => ({
    state: liveState(agency),
    projects: agency.listProjects().filter((p) => p.status !== "completed")
      .map((p) => agency.projectProgress(p.id)),
    tasks: agency.listTasks({ open: true }).slice(0, 6),
    reviews: pendingReviews(agency).filter((r) => r.status !== "completed"),
    events: agency.listEvents({ limit: 8 }),
  }));
  const { counters } = data.state;
  const working = data.state.agents.filter((a) => a.status === "working");

  return (
    <>
      <LiveRefresh initial={JSON.stringify(data.state)} />
      <PageHeader title="Hola, David" description="Resumen de la agencia en este equipo.">
        <Link href="/proyectos/nuevo" className="btn btn-primary">Crear proyecto</Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Proyectos activos" value={counters.activeProjects} href="/proyectos" />
        <Stat label="Tareas pendientes" value={counters.openTasks} href="/tareas" />
        <Stat label="Agentes trabajando" value={counters.workingAgents} href="/agentes" />
        <Stat label="Revisiones pendientes" value={counters.pendingReviews} href="/revisiones" />
      </div>

      <nav aria-label="Accesos rápidos" className="mt-4 flex flex-wrap gap-2">
        <Link href="/tareas" className="btn">Ver tablero de tareas</Link>
        <Link href="/clientes" className="btn">Dar de alta un cliente</Link>
        <Link href="/revisiones" className="btn">Solicitar revisión</Link>
        <Link href="/consumo" className="btn">Ver consumo</Link>
      </nav>

      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <Section title="Proyectos activos">
          {data.projects.length === 0 ? (
            <Empty href="/proyectos/nuevo" cta="Crear el primer proyecto">Todavía no hay proyectos activos.</Empty>
          ) : (
            <ul className="card rows">
              {data.projects.map(({ project, percent, total }) => (
                <li key={project.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/proyectos/${project.id}`} className="link min-w-0 font-medium">{project.name}</Link>
                    <Status value={project.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted">{MODE_LABELS[project.mode]} · {total} tareas · {percent}% completado</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Tareas pendientes">
          {data.tasks.length === 0 ? (
            <Empty href="/proyectos" cta="Planificar un flujo">No hay tareas abiertas.</Empty>
          ) : (
            <ul className="card rows">
              {data.tasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/tareas?proyecto=${task.projectId}`} className="link min-w-0">{task.title}</Link>
                  <Status value={task.status} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Agentes trabajando">
          {working.length === 0 ? (
            <Empty>Ningún agente tiene trabajo declarado ni actividad observada ahora.</Empty>
          ) : (
            <ul className="card rows">
              {working.map((agent) => (
                <li key={agent.id} className="px-4 py-3">
                  <Link href={`/agentes/${agent.id}`} className="link font-medium">{agent.name}</Link>
                  <span className="text-sm text-muted"> · {agent.statusSource}{agent.task && ` · ${agent.task}`}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Revisiones pendientes">
          {data.reviews.length === 0 ? (
            <Empty>No hay revisiones pendientes.</Empty>
          ) : (
            <ul className="card rows">
              {data.reviews.map((review) => (
                <li key={review.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/revisiones/${review.id}`} className="link min-w-0">
                    {review.id} · {review.projectId ?? "AgencyOS"}
                  </Link>
                  <Status value={reviewState(review)} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="Oficina" action={<Link href="/oficina" className="link text-sm">Abrir la oficina virtual</Link>}>
        <OfficeLive
          agents={data.state.agents}
          reducedMotion={prefs.reducedMotion || !prefs.animations}
          showLabels={prefs.officeLabels}
        />
      </Section>

      <Section title="Actividad reciente" action={<Link href="/actividad" className="link text-sm">Ver toda</Link>}>
        {data.events.length === 0 ? (
          <Empty>Aquí aparecerán los eventos registrados.</Empty>
        ) : (
          <ul className="card rows">
            {data.events.map((event) => (
              <li key={event.id} className="px-4 py-3 text-sm">
                <p><span className="font-medium">{EVENT_LABELS[event.type]}</span> · {event.message}</p>
                <p className="text-muted">{formatDate(event.createdAt)} · {ORIGIN_LABELS[event.origin]}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
