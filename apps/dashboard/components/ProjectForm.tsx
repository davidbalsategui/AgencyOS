"use client";

import { useState } from "react";
import { createProjectAction } from "@/lib/server/actions";
import { ActionForm } from "./ActionForm";

interface Props {
  clients: { id: string; name: string }[];
  defaultMode: string;
}

export function ProjectForm({ clients, defaultMode }: Props) {
  const [mode, setMode] = useState(defaultMode);
  return (
    <ActionForm action={createProjectAction} className="card max-w-xl space-y-4 p-5">
      <div>
        <label className="label" htmlFor="name">Nombre del proyecto</label>
        <input className="input" id="name" name="name" required maxLength={120} autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor="mode">Modo de producción</label>
        <select className="input" id="mode" name="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="eco">ECO: reutiliza y hace lo esencial</option>
          <option value="standard">Estándar: flujo completo</option>
          <option value="premium">Premium: mayor profundidad</option>
        </select>
      </div>
      {mode === "premium" && (
        <label className="check">
          <input type="checkbox" name="confirmPremium" required />
          Solicito expresamente el modo premium. No autoriza servicios de pago.
        </label>
      )}
      <div>
        <label className="label" htmlFor="clientId">Cliente (opcional)</label>
        <select className="input" id="clientId" name="clientId" defaultValue="">
          <option value="">Sin cliente</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <button className="btn btn-primary">Crear proyecto</button>
    </ActionForm>
  );
}
