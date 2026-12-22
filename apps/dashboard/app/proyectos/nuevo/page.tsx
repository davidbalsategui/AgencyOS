import type { Metadata } from "next";
import Link from "next/link";
import { ProjectForm } from "@/components/ProjectForm";
import { PageHeader } from "@/components/ui";
import { withAgency } from "@/lib/server/agency";
import { getPrefs } from "@/lib/server/prefs";

export const metadata: Metadata = { title: "Crear proyecto" };

export default async function NewProject() {
  const prefs = await getPrefs();
  const clients = withAgency((a) => a.listClients()).map(({ id, name }) => ({ id, name }));
  return (
    <>
      <PageHeader title="Crear proyecto" description="Se crea su carpeta privada. El flujo se planifica después.">
        <Link href="/proyectos" className="btn">Volver</Link>
      </PageHeader>
      <ProjectForm clients={clients} defaultMode={prefs.defaultMode} />
    </>
  );
}
