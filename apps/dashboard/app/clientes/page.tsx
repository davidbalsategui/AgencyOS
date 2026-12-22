import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Empty, PageHeader, Section } from "@/components/ui";
import { assignClientAction, createClientAction } from "@/lib/server/actions";
import { withAgency } from "@/lib/server/agency";

export const metadata: Metadata = { title: "Clientes" };

export default async function Clients() {
  const { clients, projects } = withAgency((a) => ({ clients: a.listClients(), projects: a.listProjects() }));
  return (
    <>
      <PageHeader title="Clientes" description="Solo nombre comercial y sector. No se guardan datos personales ni de contacto." />

      <Section title="Alta de cliente">
        <ActionForm action={createClientAction} resetOnSuccess className="card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-0 flex-1 basis-56">
            <label className="label" htmlFor="name">Nombre comercial</label>
            <input className="input" id="name" name="name" required maxLength={120} autoComplete="off" />
          </div>
          <div className="min-w-0 flex-1 basis-56">
            <label className="label" htmlFor="sector">Sector (opcional)</label>
            <input className="input" id="sector" name="sector" maxLength={80} autoComplete="off" />
          </div>
          <button className="btn btn-primary">Guardar cliente</button>
        </ActionForm>
      </Section>

      <Section title="Clientes registrados">
        {clients.length === 0 ? <Empty>Todavía no hay clientes.</Empty> : (
          <ul className="card rows">
            {clients.map((client) => (
              <li key={client.id} className="p-4">
                <p className="font-medium">{client.name}</p>
                <p className="text-sm text-muted">{client.sector ?? "Sector sin indicar"} · {client.projects} proyectos</p>
                <ul className="mt-1 flex flex-wrap gap-3 text-sm">
                  {projects.filter((p) => p.clientId === client.id).map((p) => (
                    <li key={p.id}><Link className="link" href={`/proyectos/${p.id}`}>{p.name}</Link></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Vincular proyecto">
        {clients.length === 0 || projects.length === 0 ? (
          <Empty href="/proyectos/nuevo" cta="Crear proyecto">Hace falta al menos un cliente y un proyecto activo.</Empty>
        ) : (
          <ActionForm action={assignClientAction} className="card flex flex-wrap items-end gap-3 p-4">
            <div className="min-w-0 flex-1 basis-56">
              <label className="label" htmlFor="projectId">Proyecto</label>
              <select className="input" id="projectId" name="projectId">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="min-w-0 flex-1 basis-56">
              <label className="label" htmlFor="clientId">Cliente</label>
              <select className="input" id="clientId" name="clientId">
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                <option value="">Sin cliente</option>
              </select>
            </div>
            <button className="btn">Vincular</button>
          </ActionForm>
        )}
      </Section>
    </>
  );
}
