// Una sola conexión SSE por pestaña, compartida por todos los componentes que escuchan.
import type { LiveState } from "./office-types";

type Listener = { state: (state: LiveState) => void; offline?: (offline: boolean) => void };

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let last: LiveState | null = null;

export function subscribeLive(listener: Listener): () => void {
  listeners.add(listener);
  if (!source) {
    source = new EventSource("/api/events");
    source.onopen = () => listeners.forEach((l) => l.offline?.(false));
    source.onerror = () => listeners.forEach((l) => l.offline?.(true));
    source.onmessage = (event) => {
      const state = (last = JSON.parse(event.data) as LiveState);
      listeners.forEach((l) => l.state(state));
    };
  } else if (last) listener.state(last);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    source?.close();
    source = null;
    last = null;
  };
}
