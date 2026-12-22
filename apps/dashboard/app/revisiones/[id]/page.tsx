import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section, Status, Empty } from "@/components/ui";
import { formatDate, reviewState } from "@/lib/labels";
import { withAgency } from "@/lib/server/agency";
import { orNotFound } from "@/lib/server/lookup";

export const metadata: Metadata = { title: "Revisión" };

export default async function ReviewDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { review, stale, report, problem } = withAgency((agency) => {
    const review = orNotFound(() => agency.getReview(id));
    let report: string | null = null;
    let problem: string | null = null;
    try {
      report = agency.readReport(id);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AgencyError")) throw error;
      problem = error.message;
    }
    return { review, stale: agency.reviewIsStale(id), report, problem };
  });
  const base = review.projectId ? `projects/${review.projectId}/reviews/${review.id}` : `reviews/${review.id}`;
  const commands = [
    ...(review.status === "requested" ? [`npm run agency -- review report ${review.id} ${base}/report.md`] : []),
    `npm run agency -- review verdict ${review.id} <APPROVED|CHANGES_REQUIRED|BLOCKED>`,
  ].join("\n");

  return (
    <>
      <PageHeader
        title={`Revisión ${review.id}`}
        description={`${review.projectId ?? "AgencyOS"} · revisor ${review.reviewer} · ${formatDate(review.createdAt)}`}
      >
        <Link href="/revisiones" className="btn">Volver</Link>
      </PageHeader>
      <p>
        <Status value={reviewState(review)} />
        {review.completedAt && <span className="ml-2 text-sm text-muted">Cerrada {formatDate(review.completedAt)}</span>}
      </p>
      {stale && (
        <p className="note mt-3">
          {review.status === "completed"
            ? "El contenido ha cambiado desde esta revisión: el veredicto no cubre la versión actual."
            : "Solicitud obsoleta: el contenido ha cambiado y no podrá aprobarse. Solicita una nueva."}
        </p>
      )}
      {review.status === "completed" && review.evidence === "pending" && (
        <p className="note mt-3">Revisión anterior al registro de huellas: no sirve como evidencia de entrega.</p>
      )}

      <Section title="Informe y hallazgos">
        {problem ? <p role="alert" className="note">{problem}</p>
          : report ? <pre className="code">{report}</pre>
          : <Empty>Todavía no hay informe registrado. La solicitud está en {base}/request.md</Empty>}
      </Section>

      {review.status !== "completed" && (
        <Section title="Registro por el propietario">
          <p className="mb-2 text-sm text-muted">
            El panel no registra informes ni veredictos. Ejecuta en la raíz de AgencyOS, con el informe real del revisor:
          </p>
          <pre className="code">{commands}</pre>
        </Section>
      )}
    </>
  );
}
