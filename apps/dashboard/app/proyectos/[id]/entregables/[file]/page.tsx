import { DELIVERABLES } from "@agencyos/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { withAgency } from "@/lib/server/agency";
import { orNotFound } from "@/lib/server/lookup";

export const metadata: Metadata = { title: "Entregable" };

export default async function Deliverable({ params }: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await params;
  // Lista cerrada: ninguna otra ruta llega al disco.
  if (!(DELIVERABLES as readonly string[]).includes(file)) notFound();
  const content = withAgency((a) => orNotFound(() => a.readDeliverable(id, file)));
  if (content === null) notFound();

  return (
    <>
      <PageHeader title={file} description={`Proyecto ${id} · contenido sin interpretar`}>
        <Link href={`/proyectos/${id}`} className="btn">Volver al proyecto</Link>
      </PageHeader>
      <pre className="code">{content || "El archivo está vacío."}</pre>
    </>
  );
}
