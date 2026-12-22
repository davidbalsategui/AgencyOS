"use client";

import { useEffect, useState } from "react";
import { subscribeLive } from "@/lib/live";
import type { OfficeProps } from "@/lib/office-types";
import Office from "./Office";

/** Mantiene la oficina al día con /api/events. El escenario solo recibe props. */
export function OfficeLive({ agents: initial, reducedMotion, showLabels }: OfficeProps) {
  const [agents, setAgents] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => setAgents(initial), [initial]);
  useEffect(() => setSystemReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => subscribeLive({ state: (state) => setAgents(state.agents), offline: setOffline }), []);

  return (
    <>
      {offline && <p role="status" className="note mb-3">Sin conexión con el panel. Se muestra el último estado recibido.</p>}
      <Office agents={agents} reducedMotion={reducedMotion || systemReduced} showLabels={showLabels} />
    </>
  );
}
