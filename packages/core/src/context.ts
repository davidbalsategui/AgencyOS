import { randomUUID } from "node:crypto";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { EventOrigin, EventType } from "./types.ts";

export interface Context {
  db: DatabaseSync;
  root: string;
  origin: EventOrigin;
}

export const now = (): string => new Date().toISOString();
export const newId = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

export function all<T>(ctx: Context, sql: string, ...params: SQLInputValue[]): T[] {
  return ctx.db.prepare(sql).all(...params).map((row) => ({ ...row }) as T);
}

export function one<T>(ctx: Context, sql: string, ...params: SQLInputValue[]): T | undefined {
  return all<T>(ctx, sql, ...params)[0];
}

export function run(ctx: Context, sql: string, ...params: SQLInputValue[]) {
  return ctx.db.prepare(sql).run(...params);
}

export function recordEvent(
  ctx: Context,
  event: { projectId: string | null; type: EventType; message: string; taskId?: string; agentId?: string | null },
): void {
  run(
    ctx,
    `INSERT INTO events (id, project_id, task_id, agent_id, type, origin, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    randomUUID(), event.projectId, event.taskId ?? null, event.agentId ?? null, event.type, ctx.origin,
    event.message.slice(0, 200), now(),
  );
}
