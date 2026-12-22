import * as clients from "./clients.ts";
import * as observations from "./observations.ts";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listEvents } from "./activity.ts";
import { agentStatus, listAgents } from "./agents.ts";
import type { Context } from "./context.ts";
import * as corrections from "./corrections.ts";
import { openDatabase } from "./db.ts";
import { assertMayWrite, deliverableProblem } from "./deliverables.ts";
import * as handoffs from "./handoffs.ts";
import { readDeliverable, resolveInProject, writeDeliverable } from "./files.ts";
import * as projects from "./projects.ts";
import * as reviews from "./reviews.ts";
import * as tasks from "./tasks.ts";
import * as workflow from "./workflow.ts";
import { EVENT_ORIGINS, type EventOrigin, oneOf } from "./types.ts";

export * from "./types.ts";
export { DELIVERABLES } from "./files.ts";
export type { Agent, AgentState, AgentStatus } from "./agents.ts";
export type { ProjectProgress } from "./projects.ts";
export type { NewTask, TaskFilter } from "./tasks.ts";
export type { ActivityFilter } from "./activity.ts";
export type { NewCorrection } from "./corrections.ts";
export type { PlanOptions, WorkflowStatus } from "./workflow.ts";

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
    ...bind(ctx, {
      createTask: tasks.createTask, getTask: tasks.getTask, listTasks: tasks.listTasks,
      listDependencies: tasks.listDependencies, addDependency: tasks.addDependency,
      removeDependency: tasks.removeDependency, assignTask: tasks.assignTask, startTask: tasks.startTask,
      completeTask: tasks.completeTask, waitTask: tasks.waitTask, reviewTask: tasks.reviewTask,
      blockTask: tasks.blockTask, failTask: tasks.failTask, cancelTask: tasks.cancelTask,
      reopenTask: tasks.reopenTask,
    }),
    ...bind(ctx, {
      planWorkflow: workflow.planWorkflow, workflowStatus: workflow.workflowStatus,
      approveDelivery: workflow.approveDelivery,
    }),
    ...bind(ctx, {
      createHandoff: handoffs.createHandoff, getHandoff: handoffs.getHandoff, listHandoffs: handoffs.listHandoffs,
    }),
    ...bind(ctx, {
      requestReview: reviews.requestReview, getReview: reviews.getReview, listReviews: reviews.listReviews,
      registerReport: reviews.registerReport, completeReview: reviews.completeReview, readReport: reviews.readReport,
    }),
    ...bind(ctx, { requestCorrection: corrections.requestCorrection, listCorrections: corrections.listCorrections }),
    ...bind(ctx, { listEvents, agentStatus }),
    root,
    ...bind(ctx, {
      createClient: clients.createClient, listClients: clients.listClients, assignClient: clients.assignClient,
      recordObservation: observations.recordObservation, listObservations: observations.listObservations,
      liveActivity: observations.liveActivity, reviewIsStale: reviews.reviewIsStale,
    }),
    listAgents,
    checkDeliverables: (taskId: string) => {
      const task = tasks.getTask(ctx, taskId);
      const { mode } = projects.getProject(ctx, task.projectId);
      return task.outputFiles.map((path) => ({ path, problem: deliverableProblem(root, task.projectId, path, mode) }));
    },
    resolveInProject: (projectId: string, path: string) =>
      resolveInProject(root, projects.getProject(ctx, projectId).id, path),
    readDeliverable: (projectId: string, path: string) =>
      readDeliverable(root, projects.getProject(ctx, projectId).id, path),
    writeDeliverable: (
      projectId: string, path: string, content: string, options: { agentId?: string; overwrite?: boolean } = {},
    ) => {
      const { id } = projects.assertOpen(ctx, projectId);
      assertMayWrite(ctx, id, path, options);
      writeDeliverable(root, id, path, content);
    },
    close: () => ctx.db.close(),
  };
}

export type Agency = ReturnType<typeof openAgency>;
