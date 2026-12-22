import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  AgencyError, EVENT_ORIGINS, EVENT_TYPES, PRIORITIES, PROJECT_MODES, PROJECT_STATUSES, REVIEW_SCOPES, REVIEW_STATUSES,
  TASK_STATUSES, VERDICTS,
} from "./types.ts";

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(",");

const V1_EVENT_TYPES = [
  "project_created", "task_created", "task_assigned", "task_started", "task_completed", "task_failed",
  "task_blocked", "review_requested", "review_completed",
];

// Una migración publicada no se edita: los cambios de esquema se añaden al final.
export const MIGRATIONS: string[] = [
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
    type TEXT NOT NULL CHECK (type IN (${list(V1_EVENT_TYPES)})),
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
  // v2: especificación de tareas, traspasos, correcciones y revisiones generales.
  `
  ALTER TABLE tasks ADD COLUMN stage TEXT;
  ALTER TABLE tasks ADD COLUMN input_files TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE tasks ADD COLUMN output_files TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE tasks ADD COLUMN acceptance_criteria TEXT NOT NULL DEFAULT '[]';

  CREATE TABLE events_v2 (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    project_id TEXT REFERENCES projects(id),
    task_id TEXT,
    agent_id TEXT,
    type TEXT NOT NULL CHECK (type IN (${list(EVENT_TYPES)})),
    origin TEXT NOT NULL CHECK (origin IN (${list(EVENT_ORIGINS)})),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    CHECK (task_id IS NULL OR project_id IS NOT NULL),
    FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
  ) STRICT;
  INSERT INTO events_v2 SELECT * FROM events;
  DROP TABLE events;
  ALTER TABLE events_v2 RENAME TO events;
  CREATE INDEX events_project ON events(project_id, seq);
  CREATE INDEX events_agent ON events(agent_id, seq);

  CREATE TABLE reviews_v2 (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN (${list(REVIEW_SCOPES)})),
    project_id TEXT REFERENCES projects(id),
    reviewer TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (${list(REVIEW_STATUSES)})),
    verdict TEXT CHECK (verdict IN (${list(VERDICTS)})),
    report_path TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    CHECK ((scope = 'client') = (project_id IS NOT NULL)),
    CHECK ((status = 'completed') = (verdict IS NOT NULL AND completed_at IS NOT NULL))
  ) STRICT;
  INSERT INTO reviews_v2 SELECT id, 'client', project_id, reviewer, status, verdict, report_path, created_at,
    completed_at FROM reviews;
  DROP TABLE reviews;
  ALTER TABLE reviews_v2 RENAME TO reviews;

  CREATE TABLE handoffs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    from_agent TEXT NOT NULL,
    to_agent TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
  ) STRICT;

  CREATE TABLE corrections (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    review_id TEXT NOT NULL REFERENCES reviews(id),
    task_id TEXT NOT NULL,
    cycle INTEGER NOT NULL CHECK (cycle > 0),
    owner_authorized INTEGER NOT NULL CHECK (owner_authorized IN (0, 1)),
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
  ) STRICT;
  `,
  // v3: huellas de la evidencia revisada y un informe por revisión. No se borra ningún archivo; lo
  // anterior queda sin huella y por tanto no autoriza entregas.
  `
  ALTER TABLE reviews ADD COLUMN content_hash TEXT;
  ALTER TABLE reviews ADD COLUMN report_hash TEXT;
  ALTER TABLE reviews ADD COLUMN completed_order INTEGER;
  ALTER TABLE reviews ADD COLUMN legacy_report_path TEXT;
  UPDATE reviews SET legacy_report_path = report_path, report_path = 'reviews/' || id || '/report.md'
    WHERE report_path <> 'reviews/' || id || '/report.md';
  UPDATE reviews SET completed_order = rowid WHERE status = 'completed';
  `,
  // v4: clientes y actividad observada. Solo añade tablas y una columna opcional.
  `
  CREATE TABLE clients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sector TEXT,
    created_at TEXT NOT NULL
  ) STRICT;
  ALTER TABLE projects ADD COLUMN client_id TEXT REFERENCES clients(id);
  CREATE TABLE observations (
    id INTEGER PRIMARY KEY,
    session_id TEXT NOT NULL,
    agent_ref TEXT,
    agent_type TEXT,
    agent_id TEXT,
    kind TEXT NOT NULL,
    tool TEXT,
    model TEXT,
    at TEXT NOT NULL,
    dedupe TEXT NOT NULL UNIQUE
  ) STRICT;
  CREATE INDEX observations_at ON observations(at);
  `,
  // v5: huella de partida de cada corrección, para exigir que cambie algo.
  `
  ALTER TABLE corrections ADD COLUMN baseline_hash TEXT;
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
  // Al día: sin transacción, para no tomar el bloqueo de escritura en cada apertura.
  if (Number(db.prepare("PRAGMA user_version").get()?.user_version) === MIGRATIONS.length) return;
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
