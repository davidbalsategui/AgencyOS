import type { Metadata } from "next";
import Link from "next/link";
import { ReviewRequestForm } from "@/components/ReviewRequestForm";
import { Empty, PageHeader, Section, Status } from "@/components/ui";
import { formatDate, reviewState } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { pendingReviews } from "@/lib/server/state";

export const metadata: Metadata = { title: "Revisiones" };

export default async function Reviews() {
  const data = withAgency((agency) => {
    const projects = agency.listProjects({ includeArchived: true });
    return {
      names: new Map(projects.map((p) => [p.id, p.name])),
      active: projects.filter((p) => p.status !== "archived"),
      reviews: pendingReviews(agency).map((r) => ({ ...r, stale: r.status !== "completed" && agency.reviewIsStale(r.id) })),
      corrections: projects.flatMap((p) => agency.listCorrections(p.id)
        .map((c) => ({ ...c, task: agency.getTask(c.taskId) }))),
    };
  });
  const groups = [
    ["Pendientes", data.reviews.filter((r) => r.status === "requested"), "No hay solicitudes pendientes."],
    ["Informes recibidos sin veredicto", data.reviews.filter((r) => r.status === "in_progress"), "No hay informes esperando veredicto."],
    ["Historial", data.reviews.filter((r) => r.status === "completed"), "Todavía no hay revisiones cerradas."],
  ] as const;

  return (
    <>
      <PageHeader title="Revisiones" description="Las realiza un revisor independiente fuera del panel. Aquí solo se solicitan y consultan." />
      {groups.map(([title, list, empty]) => (
        <Section key={title} title={title}>
          {list.length === 0 ? <Empty>{empty}</Empty> : (
            <ul className="card rows">
              {list.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link className="link font-medium" href={`/revisiones/${r.id}`}>{r.projectId ? data.names.get(r.projectId) : "AgencyOS"} · {r.id}</Link>
                    <Status value={reviewState(r)} />
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Revisor: {r.reviewer} · solicitada {formatDate(r.createdAt)}
                    {r.completedAt && ` · cerrada ${formatDate(r.completedAt)}`}
                  </p>
                  {r.stale && <p className="note mt-2">Solicitud obsoleta: el contenido ha cambiado. Solicita una nueva.</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      ))}

      <Section title="Correcciones">
        {data.corrections.length === 0 ? <Empty>No se han solicitado correcciones.</Empty> : (
          <ul className="card rows">
            {data.corrections.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0">
                  {c.task.title}
                  <span className="block text-muted">
                    <Link className="link" href={`/revisiones/${c.reviewId}`}>{c.reviewId}</Link> · ciclo {c.cycle}
                    {c.ownerAuthorized && " · autorizado por el propietario"}
                  </span>
                </span>
                <Status value={c.task.status} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Solicitar revisión">
        <ReviewRequestForm projects={data.active} />
      </Section>
    </>
  );
}
