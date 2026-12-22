import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, Section, Status } from "@/components/ui";
import { formatDate, MODE_LABELS } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";

export const metadata: Metadata = { title: "Proyectos" };

export default async function Projects() {
  const rows = withAgency((agency) => {
    const clients = new Map(agency.listClients().map((c) => [c.id, c.name]));
    return agency.listProjects({ includeArchived: true }).map((p) => ({
      ...agency.projectProgress(p.id), client: p.clientId ? clients.get(p.clientId) : null,
    }));
  });
  const groups = [
    ["En marcha", rows.filter((r) => r.project.status !== "archived")],
    ["Archivados", rows.filter((r) => r.project.status === "archived")],
  ] as const;

  return (
    <>
      <PageHeader title="Proyectos">
        <Link href="/proyectos/nuevo" className="btn btn-primary">Crear proyecto</Link>
      </PageHeader>
      {rows.length === 0 && <Empty href="/proyectos/nuevo" cta="Crear el primer proyecto">Todavía no hay proyectos.</Empty>}
      {groups.map(([title, list]) => list.length > 0 && (
        <Section key={title} title={title}>
          <ul className="card rows">
            {list.map(({ project, total, percent, client }) => (
              <li key={project.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/proyectos/${project.id}`} className="link min-w-0 font-medium">{project.name}</Link>
                  <Status value={project.status} />
                </div>
                <p className="mt-1 text-sm text-muted">
                  {MODE_LABELS[project.mode]} · {client ?? "Sin cliente"} · {total} tareas · {percent}% completado
                  · actualizado {formatDate(project.updatedAt)}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </>
  );
}
