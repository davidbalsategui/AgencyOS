import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listEvents } from "./activity.ts";
import { agentStatus, listAgents } from "./agents.ts";
import type { Context } from "./context.ts";
import { openDatabase } from "./db.ts";
import { readDeliverable, resolveInProject, writeDeliverable } from "./files.ts";
import * as projects from "./projects.ts";
import * as reviews from "./reviews.ts";
import * as tasks from "./tasks.ts";
import { EVENT_ORIGINS, type EventOrigin, oneOf } from "./types.ts";

export * from "./types.ts";
export { DELIVERABLES } from "./files.ts";
export type { Agent, AgentState, AgentStatus } from "./agents.ts";
export type { ProjectProgress } from "./projects.ts";
export type { NewTask, TaskFilter } from "./tasks.ts";
export type { ActivityFilter } from "./activity.ts";

export const PRODUCT_NAME = "AgencyOS";

export interface AgencyOptions {
  /** Carpeta que contiene data/ y projects/. Por defecto, la raíz del repositorio. */
  root?: string;
  /** Origen con el que se marcan los eventos. */
  origin?: EventOrigin;
}

type Bound<F> = F extends (ctx: Context, ...args: infer A) => infer R ? (...args: A) => R : never;

function bind<T extends Record<string, (ctx: Context, ...args: never[]) => unknown>>(ctx: Context, fns: T) {
  return Object.fromEntries(
    Object.entries(fns).map(([name, fn]) => [name, (...args: never[]) => fn(ctx, ...args)]),
  ) as { [K in keyof T]: Bound<T[K]> };
}

export function openAgency(options: AgencyOptions = {}) {
  const root = resolve(options.root ?? fileURLToPath(new URL("../../../", import.meta.url)));
  const origin = oneOf(options.origin ?? "manual", EVENT_ORIGINS, "Origen");
  const ctx: Context = { db: openDatabase(join(root, "data", "agencyos.db")), root, origin };

  const { getProject, listProjects, createProject, updateProject, archiveProject, projectProgress } = projects;

  return {
    ...bind(ctx, { getProject, listProjects, createProject, updateProject, archiveProject, projectProgress }),
    ...bind(ctx, { ...tasks }),
    ...bind(ctx, { ...reviews }),
    ...bind(ctx, { listEvents, agentStatus }),
    listAgents,
    resolveInProject: (projectId: string, path: string) => resolveInProject(root, projects.getProject(ctx, projectId).id, path),
    readDeliverable: (projectId: string, path: string) =>
      readDeliverable(root, projects.getProject(ctx, projectId).id, path),
    writeDeliverable: (projectId: string, path: string, content: string) =>
      writeDeliverable(root, projects.assertOpen(ctx, projectId).id, path, content),
    close: () => ctx.db.close(),
  };
}

export type Agency = ReturnType<typeof openAgency>;
