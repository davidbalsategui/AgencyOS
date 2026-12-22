"use client";

import { Maximize, Minus, Plus, Scan } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { statusLabel } from "@/lib/labels";
import type { OfficeAgent, OfficeProps } from "@/lib/office-types";
import type { Scene } from "./scene";

const source = (agent: OfficeAgent) => (agent.statusSource === "sin señal" ? "sin señal" : agent.statusSource);

export default function Office({ agents, reducedMotion, showLabels }: OfficeProps) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const agent = agents.find((a) => a.id === selected);

  useEffect(() => {
    let cancelled = false;
    let created: Scene | null = null;
    import("./scene")
      .then(({ createScene }) => createScene(host.current!, setSelected))
      .then((next) => {
        if (cancelled) return next.destroy();
        created = scene.current = next;
        setReady(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      created?.destroy();
      scene.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => scene.current?.configure({ reducedMotion, showLabels }), [ready, reducedMotion, showLabels]);
  useEffect(() => scene.current?.update(agents), [ready, agents]);
  useEffect(() => scene.current?.select(selected), [ready, selected]);

  function onKeyDown(event: KeyboardEvent) {
    const s = scene.current;
    if (!s) return;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => s.pan(40, 0), ArrowRight: () => s.pan(-40, 0), ArrowUp: () => s.pan(0, 40),
      ArrowDown: () => s.pan(0, -40), "+": () => s.zoom(1.25), "-": () => s.zoom(0.8), "0": () => s.fit(),
      Escape: () => setSelected(null),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    move();
  }

  return (
    <section aria-label="Oficina virtual" className="card overflow-hidden">
      <div ref={frame} className="flex flex-col bg-[#14121f]">
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-card p-2">
          <button type="button" className="btn" onClick={() => scene.current?.zoom(1.25)} disabled={!ready}><Plus size={16} aria-hidden />Acercar</button>
          <button type="button" className="btn" onClick={() => scene.current?.zoom(0.8)} disabled={!ready}><Minus size={16} aria-hidden />Alejar</button>
          <button type="button" className="btn" onClick={() => scene.current?.fit()} disabled={!ready}><Scan size={16} aria-hidden />Ver todo</button>
          <button
            type="button" className="btn" disabled={!ready}
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())}
          ><Maximize size={16} aria-hidden />Pantalla completa</button>
          <p className="ml-auto text-xs text-muted">Arrastra para moverte. Ctrl + rueda para ampliar.</p>
        </div>
        <div
          ref={host} tabIndex={0} role="group" onKeyDown={onKeyDown}
          aria-label="Plano de la oficina. Flechas para desplazar, más y menos para ampliar, cero para ver todo."
          className="aspect-[4/3] max-h-[72vh] min-h-64 w-full flex-1 cursor-grab touch-pan-y sm:aspect-[16/10]"
        />
      </div>
      {failed && <p role="status" className="note m-3">No se pudo iniciar el escenario gráfico. El estado de los agentes sigue disponible debajo.</p>}
      {agent && (
        <div className="border-t border-line p-4" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold">{agent.name}</h2>
              <p className="text-sm text-muted">{agent.role}</p>
            </div>
            <div className="flex gap-2">
              <Link className="btn" href={`/agentes/${agent.id}`}>Ver ficha</Link>
              <button type="button" className="btn" onClick={() => setSelected(null)}>Cerrar</button>
            </div>
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-muted">Estado</dt><dd>{statusLabel(agent.status)} ({source(agent)})</dd></div>
            <div><dt className="text-muted">Tarea actual</dt><dd>{agent.task ? `${agent.task}${agent.project ? ` · ${agent.project}` : ""}` : "Ninguna registrada"}</dd></div>
            <div><dt className="text-muted">Últimas acciones</dt><dd>{agent.recent.length ? <ul>{agent.recent.map((line) => <li key={line}>{line}</li>)}</ul> : "Sin registro"}</dd></div>
            <div><dt className="text-muted">Skills relacionadas</dt><dd>{agent.skills.join(", ") || "Ninguna registrada"}</dd></div>
          </dl>
        </div>
      )}
      <ul className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
        {agents.map((item) => (
          <li key={item.id}>
            <button
              type="button" aria-pressed={selected === item.id} onClick={() => setSelected(selected === item.id ? null : item.id)}
              className="flex w-full min-w-0 items-center gap-2 px-3 py-2 text-left aria-pressed:bg-bg"
            >
              <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: item.color }} />
              <span className="min-w-0 text-sm">
                <span className="font-medium">{item.name}</span>
                <span className="text-muted"> · {statusLabel(item.status)} ({source(item)})</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
