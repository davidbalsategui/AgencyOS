"use client";

// Marcador provisional: se sustituirá por el escenario PixiJS conservando OfficeProps.
import { AgentAvatar } from "@/components/AgentAvatar";
import type { OfficeProps } from "@/lib/office-types";
import { statusLabel } from "@/lib/labels";

export default function Office({ agents, showLabels }: OfficeProps) {
  return (
    <section aria-label="Oficina virtual" className="card">
      <div className="border-b border-line p-4">
        <p className="font-semibold">Escenario en construcción</p>
        <p className="text-sm text-muted">De momento se muestra el estado de cada agente en una lista.</p>
      </div>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-4">
        {agents.map((agent) => (
          <li key={agent.id} className="flex min-w-0 items-start gap-3 p-4">
            <AgentAvatar name={agent.name} color={agent.color} />
            <div className="min-w-0">
              <p className={showLabels ? "font-medium" : "sr-only"}>{agent.name}</p>
              <p className="text-sm">{statusLabel(agent.status)}</p>
              <p className="text-xs text-muted">Estado {agent.statusSource === "sin señal" ? "sin señal" : agent.statusSource}</p>
              {agent.task && <p className="truncate text-xs text-muted">{agent.task}{agent.project && ` · ${agent.project}`}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
