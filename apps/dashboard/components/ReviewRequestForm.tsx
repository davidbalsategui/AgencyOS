import { requestReviewAction } from "@/lib/server/actions";
import { ActionForm } from "./ActionForm";

/** Sin projectId ofrece elegir entre AgencyOS y los proyectos indicados. */
export function ReviewRequestForm({ projectId, projects }: { projectId?: string; projects?: { id: string; name: string }[] }) {
  return (
    <ActionForm action={requestReviewAction} resetOnSuccess className="card space-y-3 p-4">
      {projectId ? <input type="hidden" name="projectId" value={projectId} /> : (
        <div>
          <label className="label" htmlFor="review-project">Qué se revisa</label>
          <select className="input" id="review-project" name="projectId" defaultValue="">
            <option value="">Desarrollo de AgencyOS</option>
            {projects?.map((p) => <option key={p.id} value={p.id}>Web de {p.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor="scope">Alcance (opcional)</label>
        <textarea className="input" id="scope" name="scope" rows={3} maxLength={1000}
          placeholder="Cambios actuales y criterios de aceptación." />
      </div>
      <button className="btn btn-primary">Solicitar revisión</button>
    </ActionForm>
  );
}
