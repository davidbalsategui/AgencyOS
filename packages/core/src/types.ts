export const PROJECT_STATUSES = ["draft", "planning", "in_progress", "review", "completed", "archived"] as const;
export const PROJECT_MODES = ["eco", "standard", "premium"] as const;
export const TASK_STATUSES = [
  "pending", "assigned", "working", "waiting", "reviewing", "completed", "blocked", "failed", "cancelled",
] as const;
export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const EVENT_TYPES = [
  "project_created", "task_created", "task_assigned", "task_started", "task_completed", "task_failed",
  "task_blocked", "review_requested", "review_completed",
] as const;
export const EVENT_ORIGINS = ["manual", "test", "observed"] as const;
export const REVIEW_STATUSES = ["requested", "in_progress", "completed"] as const;
export const VERDICTS = ["APPROVED", "CHANGES_REQUIRED", "BLOCKED"] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type ProjectMode = (typeof PROJECT_MODES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type EventType = (typeof EVENT_TYPES)[number];
export type EventOrigin = (typeof EVENT_ORIGINS)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type Verdict = (typeof VERDICTS)[number];

export interface Project {
  id: string;
  name: string;
  mode: ProjectMode;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  agentId: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface Dependency {
  taskId: string;
  dependsOnId: string;
  required: boolean;
}

export interface AgencyEvent {
  id: string;
  projectId: string;
  taskId: string | null;
  agentId: string | null;
  type: EventType;
  origin: EventOrigin;
  message: string;
  createdAt: string;
}

export interface Review {
  id: string;
  projectId: string;
  reviewer: string;
  status: ReviewStatus;
  verdict: Verdict | null;
  reportPath: string;
  createdAt: string;
  completedAt: string | null;
}

export class AgencyError extends Error {
  override name = "AgencyError";
}

export function oneOf<T extends string>(value: string, allowed: readonly T[], label: string): T {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new AgencyError(`${label} no válido: "${value}" (usa ${allowed.join(", ")})`);
}

const ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
// Nombres que Windows no admite como carpeta.
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/;

export function assertId(id: string, label = "Identificador"): string {
  if (!ID.test(id) || RESERVED.test(id)) {
    throw new AgencyError(`${label} no válido: "${id}" (minúsculas, números y guiones; máx. 63)`);
  }
  return id;
}

export function text(value: string, label: string, max: number): string {
  const clean = value.trim();
  if (!clean) throw new AgencyError(`${label} no puede estar vacío`);
  if (clean.length > max) throw new AgencyError(`${label} supera ${max} caracteres`);
  return clean;
}
