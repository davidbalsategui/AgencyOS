// Actividad observada por los hooks de Claude Code. Separada de los eventos declarados: aquí solo
// entra lo que la herramienta comunica, sin prompts, rutas ni contenido.
import { createHash } from "node:crypto";
import { listAgents } from "./agents.ts";
import { all, type Context, now, run } from "./context.ts";
import { AgencyError, type LiveActivity, type Observation, OBSERVATION_KINDS, oneOf } from "./types.ts";

/** Sin señales durante este tiempo, la actividad se considera obsoleta. */
export const ACTIVITY_TTL_MS = 10 * 60_000;
const RETENTION_MS = 30 * 24 * 60 * 60_000;

export interface ObservationInput {
  sessionId: string;
  kind: string;
  /** Identificador de la instancia de subagente, si la hay. */
  agentRef?: string;
  agentType?: string;
  tool?: string;
  toolUseId?: string;
  model?: string;
  at?: string;
}

const short = (value: string | undefined, max = 80): string | null =>
  typeof value === "string" && /^[\w.:\-[\]]+$/.test(value) ? value.slice(0, max) : null;

/** Devuelve false si ya estaba registrada. */
export function recordObservation(ctx: Context, input: ObservationInput): boolean {
  const kind = oneOf(input.kind, OBSERVATION_KINDS, "Tipo de observación");
  const sessionId = short(input.sessionId, 120);
  if (!sessionId) throw new AgencyError("La observación necesita un identificador de sesión");
  const agentRef = short(input.agentRef, 120);
  const agentType = short(input.agentType);
  // La sesión principal es Atlas; un subagente ajeno a la agencia no se atribuye a nadie.
  const known = listAgents().find((a) => a.id === agentType && a.id !== "orion")?.id;
  const agentId = known ?? (agentType === null && agentRef === null ? "atlas" : null);
  const at = input.at ?? now();
  const toolUseId = short(input.toolUseId, 120);
  const key = createHash("sha256")
    .update([sessionId, agentRef, kind, toolUseId ?? at].join("|")).digest("hex");
  if (kind === "session_start") {
    run(ctx, "DELETE FROM observations WHERE at < ?", new Date(Date.parse(at) - RETENTION_MS).toISOString());
  }
  return Number(run(ctx, `INSERT OR IGNORE INTO observations
    (session_id, agent_ref, agent_type, agent_id, kind, tool, model, at, dedupe) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    sessionId, agentRef, agentType, agentId, kind, short(input.tool), short(input.model), at, key).changes) > 0;
}

const COLUMNS = `id, session_id AS sessionId, agent_ref AS agentRef, agent_type AS agentType, agent_id AS agentId,
  kind, tool, model, at`;

export const listObservations = (ctx: Context, options: { limit?: number; agentId?: string } = {}): Observation[] =>
  all<Observation>(ctx, `SELECT ${COLUMNS} FROM observations ${options.agentId ? "WHERE agent_id = ?" : ""}
    ORDER BY at DESC, id DESC LIMIT ?`, ...(options.agentId ? [options.agentId] : []),
    Math.min(Math.max(options.limit ?? 100, 1), 1000));

/** Estado de cada agente según las señales vigentes. */
export function liveActivity(ctx: Context, at: string = now()): LiveActivity[] {
  const since = new Date(Date.parse(at) - ACTIVITY_TTL_MS).toISOString();
  const recent = all<Observation>(ctx, `SELECT ${COLUMNS} FROM observations WHERE at > ? AND at <= ?
    ORDER BY at, id`, since, at);
  // Una entrada por instancia: la sesión principal o cada subagente.
  const open = new Map<string, Observation>();
  // Los hooks son asíncronos: una señal de herramienta puede llegar después del cierre.
  const finished = new Set<string>();
  for (const event of recent) {
    const key = `${event.sessionId}|${event.agentRef ?? ""}`;
    if (event.kind === "session_end") {
      for (const k of open.keys()) if (k.startsWith(`${event.sessionId}|`)) open.delete(k);
    } else if (event.kind === "subagent_stop") {
      finished.add(key);
      open.delete(key);
    } else if (event.kind === "stop") open.delete(key);
    else if (event.kind === "subagent_start") {
      finished.delete(key);
      open.set(key, event);
    } else if (event.kind === "tool_start" && !finished.has(key)) open.set(key, event);
    else if (event.kind === "tool_end" && open.has(key)) open.set(key, event);
  }
  return [...open.values()].filter((e) => e.agentId).map((e) =>
    ({ agentId: e.agentId!, active: true, tool: e.tool, since: e.at, sessionId: e.sessionId }));
}
