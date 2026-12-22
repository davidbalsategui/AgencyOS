import type { Task } from "./types.ts";

/** Columnas de una tarea; la consulta debe usar el alias `t`. */
export const TASK_COLUMNS = `t.id, t.project_id AS projectId, t.title, t.description, t.status, t.priority,
  t.agent_id AS agentId, t.created_at AS createdAt, t.updated_at AS updatedAt, t.started_at AS startedAt,
  t.completed_at AS completedAt, t.stage, t.input_files AS inputFiles, t.output_files AS outputFiles,
  t.acceptance_criteria AS acceptanceCriteria`;

export function toTask(row: Record<string, unknown>): Task {
  return {
    ...row,
    inputFiles: JSON.parse(row.inputFiles as string),
    outputFiles: JSON.parse(row.outputFiles as string),
    acceptanceCriteria: JSON.parse(row.acceptanceCriteria as string),
  } as Task;
}
