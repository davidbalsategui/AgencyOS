import { DELIVERABLES } from "@agencyos/core";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { ReviewRequestForm } from "@/components/ReviewRequestForm";
import { Empty, PageHeader, Section, Stat, Status } from "@/components/ui";
import { formatDate, MODE_LABELS, reviewState } from "@/lib/labels";
import { archiveAction, assignClientAction, planAction } from "@/lib/server/actions";
import { withAgency } from "@/lib/server/agency";
import { orNotFound } from "@/lib/server/lookup";

export const metadata: Metadata = { title: "Detalle del proyecto" };

export default async function ProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = withAgency((agency) => {
    const project = orNotFound(() => agency.getProject(id));
    const tasks = agency.listTasks({ projectId: id });
    return {
      project,
      progress: agency.projectProgress(id),
      tasks,
      agents: agency.listAgents().filter((a) => tasks.some((t) => t.agentId === a.id)),
      files: DELIVERABLES.map((file) => ({ file, exists: agency.readDeliverable(id, file) !== null })),
      reviews: agency.listReviews(id),
      clients: agency.listClients(),
    };
  });
  const { project, progress, tasks } = data;
  const open = project.status !== "archived";
  const planned = tasks.some((t) => t.stage);

  return (
    <>
      <PageHeader title={project.name} description={`Modo ${MODE_LABELS[project.mode]} · creado ${formatDate(project.createdAt)}`}>
        <Status value={project.status} />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Progreso" value={`${progress.percent}%`} />
        <Stat label="Tareas" value={progress.total} />
        <Stat label="Completadas" value={progress.byStatus.completed} />
        <Stat label="Bloqueadas" value={progress.byStatus.blocked} />
      </div>
      <progress className="mt-3 h-2 w-full accent-[var(--primary)]" max={100} value={progress.percent}
        aria-label="Progreso del proyecto" />

      {open && !planned && (
        <Section title="Planificar flujo">
          <ActionForm action={planAction} className="card space-y-3 p-4">
            <p className="text-sm text-muted">Crea las tareas del flujo según el modo, asignadas y sin iniciar.</p>
            <input type="hidden" name="projectId" value={project.id} />
            <label className="check"><input type="checkbox" name="backend" />Incluir backend (formularios o integraciones)</label>
            {project.mode === "premium" && (
              <label className="check">
                <input type="checkbox" name="confirmPremium" required />Solicito expresamente el flujo premium.
              </label>
            )}
            <button className="btn btn-primary">Planificar flujo</button>
          </ActionForm>
        </Section>
      )}

      <Section title="Tareas" action={tasks.length > 0 && <Link className="link text-sm" href={`/tareas?proyecto=${id}`}>Gestionar en el tablero</Link>}>
        {tasks.length === 0 ? <Empty>El proyecto no tiene tareas.</Empty> : (
          <ul className="card rows">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  {task.title}
                  <span className="block text-sm text-muted">{data.agents.find((a) => a.id === task.agentId)?.name ?? "Sin agente"}</span>
                </span>
                <Status value={task.status} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Agentes">
        {data.agents.length === 0 ? <Empty>Ningún agente asignado.</Empty> : (
          <ul className="flex flex-wrap gap-2">
            {data.agents.map((a) => <li key={a.id}><Link className="btn" href={`/agentes/${a.id}`}>{a.name}</Link></li>)}
          </ul>
        )}
      </Section>

      <Section title="Entregables">
        <ul className="card rows">
          {data.files.map(({ file, exists }) => (
            <li key={file} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              {exists
                ? <Link className="link" href={`/proyectos/${id}/entregables/${file}`}>{file}</Link>
                : <span>{file}</span>}
              <span className={exists ? "text-success" : "text-muted"}>{exists ? "Disponible" : "Sin generar"}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Revisiones">
        {data.reviews.length > 0 && (
          <ul className="card rows mb-3">
            {data.reviews.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <Link className="link" href={`/revisiones/${r.id}`}>{r.id}</Link>
                <Status value={reviewState(r)} />
              </li>
            ))}
          </ul>
        )}
        {open ? <ReviewRequestForm projectId={id} /> : <Empty>Un proyecto archivado no admite revisiones.</Empty>}
      </Section>

      {open && (
        <>
          <Section title="Cliente">
            <ActionForm action={assignClientAction} className="card flex flex-wrap items-end gap-3 p-4">
              <input type="hidden" name="projectId" value={project.id} />
              <div className="min-w-0 flex-1 basis-56">
                <label className="label" htmlFor="clientId">Cliente vinculado</label>
                <select className="input" id="clientId" name="clientId" defaultValue={project.clientId ?? ""}>
                  <option value="">Sin cliente</option>
                  {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <button className="btn">Guardar cliente</button>
            </ActionForm>
          </Section>
          <Section title="Archivar">
            <ActionForm action={archiveAction} className="card space-y-3 p-4">
              <input type="hidden" name="projectId" value={project.id} />
              <label className="check">
                <input type="checkbox" name="confirm" required />
                Entiendo que archivar no se puede deshacer. Los archivos se conservan.
              </label>
              <button className="btn text-danger">Archivar proyecto</button>
            </ActionForm>
          </Section>
        </>
      )}
    </>
  );
}
