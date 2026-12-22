import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  AgencyError, EVENT_ORIGINS, EVENT_TYPES, PRIORITIES, PROJECT_MODES, PROJECT_STATUSES, REVIEW_STATUSES,
  TASK_STATUSES, VERDICTS,
} from "./types.ts";

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(",");

// Una migración publicada no se edita: los cambios de esquema se añaden al final.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN (${list(PROJECT_MODES)})),
    status TEXT NOT NULL CHECK (status IN (${list(PROJECT_STATUSES)})),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (${list(TASK_STATUSES)})),
    priority TEXT NOT NULL CHECK (priority IN (${list(PRIORITIES)})),
    agent_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    started_at TEXT,
    completed_at TEXT,
    UNIQUE (project_id, id)
  ) STRICT;

  -- Las claves compuestas impiden enlazar tareas de proyectos distintos.
  CREATE TABLE task_dependencies (
    project_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    depends_on_id TEXT NOT NULL,
    required INTEGER NOT NULL CHECK (required IN (0, 1)),
    PRIMARY KEY (task_id, depends_on_id),
    CHECK (task_id <> depends_on_id),
    FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id),
    FOREIGN KEY (project_id, depends_on_id) REFERENCES tasks(project_id, id)
  ) STRICT;

  CREATE TABLE events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    project_id TEXT NOT NULL REFERENCES projects(id),
    task_id TEXT,
    agent_id TEXT,
    type TEXT NOT NULL CHECK (type IN (${list(EVENT_TYPES)})),
    origin TEXT NOT NULL CHECK (origin IN (${list(EVENT_ORIGINS)})),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
  ) STRICT;
  CREATE INDEX events_project ON events(project_id, seq);
  CREATE INDEX events_agent ON events(agent_id, seq);
  CREATE INDEX tasks_agent ON tasks(agent_id);

  CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id),
    reviewer TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (${list(REVIEW_STATUSES)})),
    verdict TEXT CHECK (verdict IN (${list(VERDICTS)})),
    report_path TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    CHECK ((status = 'completed') = (verdict IS NOT NULL AND completed_at IS NOT NULL))
  ) STRICT;
  `,
];

export function openDatabase(file: string): DatabaseSync {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  try {
    migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function migrate(db: DatabaseSync): void {
  transaction(db, () => {
    const version = Number(db.prepare("PRAGMA user_version").get()?.user_version);
    if (version > MIGRATIONS.length) {
      throw new AgencyError(`La base de datos es de una versión más reciente (${version})`);
    }
    for (const sql of MIGRATIONS.slice(version)) db.exec(sql);
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
}

/** IMMEDIATE: la comprobación previa y la escritura ocurren bajo el mismo bloqueo. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
