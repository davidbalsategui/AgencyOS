export type StatusSource = "declarado" | "observado" | "sin señal";

export interface OfficeAgent {
  id: string;
  name: string;
  role: string;
  color: string;
  /** idle | working | waiting | reviewing | completed | blocked | offline */
  status: string;
  statusSource: StatusSource;
  task?: string;
  project?: string;
  skills: string[];
  recent: string[];
  /** Tareas completadas: al aumentar, el personaje celebra. */
  completed: number;
}

export interface OfficeProps {
  agents: OfficeAgent[];
  reducedMotion: boolean;
  showLabels: boolean;
}

export interface LiveState {
  agents: OfficeAgent[];
  counters: { activeProjects: number; openTasks: number; workingAgents: number; pendingReviews: number };
  /** Cambia con cualquier evento u observación nuevos. */
  version: string;
}
