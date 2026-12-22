import Link from "next/link";
import type { Task } from "@agencyos/core";
import { PRIORITY_LABELS } from "@/lib/labels";
import { assignTaskAction, taskAction } from "@/lib/server/actions";
import { ACTION_LABELS, canAssign, offeredActions } from "@/lib/transitions";
import { ActionForm } from "./ActionForm";

export interface TaskCardProps {
  task: Task;
  projectName: string;
  agents: { id: string; name: string }[];
  waitingOn: number;
  deliveryBlocker: string | null;
}

export function TaskCard({ task, projectName, agents, waitingOn, deliveryBlocker }: TaskCardProps) {
  const actions = offeredActions({ status: task.status, stage: task.stage, waitingOn, deliveryBlocker });
  const agent = agents.find((a) => a.id === task.agentId);
  return (
    <li className="card p-3">
      <h3 className="text-sm font-medium">{task.title}</h3>
      <p className="mt-1 text-xs text-muted">
        <Link className="link" href={`/proyectos/${task.projectId}`}>{projectName}</Link>
        {" · "}{agent?.name ?? "Sin agente"} · prioridad {PRIORITY_LABELS[task.priority].toLowerCase()}
      </p>
      {waitingOn > 0 && <p className="mt-1 text-xs text-warning">Esperando {waitingOn} dependencia(s).</p>}
      {task.stage === "delivery" && deliveryBlocker && task.status !== "completed" && (
        <p className="mt-1 text-xs text-warning">Entrega retenida: {deliveryBlocker}.</p>
      )}
      {(actions.length > 0 || canAssign(task.status)) && (
        <details className="mt-2">
          <summary className="text-sm font-medium text-accent">Acciones<span className="sr-only"> de {task.title}</span></summary>
          <div className="mt-2 space-y-2">
            {canAssign(task.status) && (
              <ActionForm action={assignTaskAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="taskId" value={task.id} />
                <select className="input min-w-0 flex-1" name="agentId" defaultValue={task.agentId ?? ""}
                  aria-label={`Agente para ${task.title}`}>
                  <option value="">Elegir agente</option>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <button className="btn">Asignar</button>
              </ActionForm>
            )}
            {actions.length > 0 && (
              <ActionForm action={taskAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="taskId" value={task.id} />
                {actions.includes("approve") && (
                  <label className="check basis-full">
                    <input type="checkbox" name="confirm" />Apruebo la entrega como propietario. No publica nada.
                  </label>
                )}
                {actions.map((action) => (
                  <button key={action} name="action" value={action} className="btn">{ACTION_LABELS[action]}</button>
                ))}
              </ActionForm>
            )}
          </div>
        </details>
      )}
    </li>
  );
}
