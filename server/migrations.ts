import { getPool } from './db.js';

/**
 * Database migrations. Each entry runs once, in order, inside a transaction.
 * To change the schema later, APPEND a new migration — never edit an applied one.
 */
export const migrations: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: 'initial schema',
    sql: `
CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE members (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  role        TEXT,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chapters (
  id          SERIAL PRIMARY KEY,
  number      TEXT NOT NULL DEFAULT '',
  title       TEXT NOT NULL,
  completed   BOOLEAN NOT NULL DEFAULT false,
  notes       TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chapter_sections (
  id          SERIAL PRIMARY KEY,
  chapter_id  INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  completed   BOOLEAN NOT NULL DEFAULT false,
  notes       TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chapter_sections_chapter_idx ON chapter_sections(chapter_id);

CREATE TABLE tasks (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  description   TEXT,
  category      TEXT NOT NULL DEFAULT 'Administrative / Other',
  priority      TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High','Urgent')),
  due_date      DATE,
  completed     BOOLEAN NOT NULL DEFAULT false,
  completed_at  TIMESTAMPTZ,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reminders (
  id           SERIAL PRIMARY KEY,
  title        TEXT NOT NULL,
  description  TEXT,
  remind_date  DATE NOT NULL,
  remind_time  TEXT,
  priority     TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High','Urgent')),
  completed    BOOLEAN NOT NULL DEFAULT false,
  task_id      INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE components (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  description      TEXT,
  planned_qty      INTEGER CHECK (planned_qty IS NULL OR planned_qty >= 0),
  purchased_qty    INTEGER NOT NULL DEFAULT 0 CHECK (purchased_qty >= 0),
  available_qty    INTEGER NOT NULL DEFAULT 0 CHECK (available_qty >= 0),
  status           TEXT NOT NULL DEFAULT 'Not Purchased'
                   CHECK (status IN ('Not Purchased','Partially Purchased','Purchased','Acquired / Available','Not Needed')),
  estimated_price  NUMERIC(12,2) CHECK (estimated_price IS NULL OR estimated_price >= 0),
  actual_price     NUMERIC(12,2) CHECK (actual_price IS NULL OR actual_price >= 0),
  supplier         TEXT,
  purchase_date    DATE,
  acquired         BOOLEAN NOT NULL DEFAULT false,
  notes            TEXT,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expenses (
  id             SERIAL PRIMARY KEY,
  member_id      INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
  component_id   INTEGER REFERENCES components(id) ON DELETE SET NULL,
  item           TEXT NOT NULL,
  quantity       NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  total          NUMERIC(14,2) GENERATED ALWAYS AS (round(quantity * unit_price, 2)) STORED,
  purchase_date  DATE,
  paid           BOOLEAN NOT NULL DEFAULT false,
  paid_date      DATE,
  remarks        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX expenses_member_idx ON expenses(member_id);

CREATE TABLE software_tasks (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT,
  status       TEXT NOT NULL DEFAULT 'Not Started'
               CHECK (status IN ('Not Started','In Progress','Testing','Blocked','Done')),
  priority     TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High','Urgent')),
  completed    BOOLEAN NOT NULL DEFAULT false,
  notes        TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE test_cases (
  id               SERIAL PRIMARY KEY,
  test_code        TEXT NOT NULL,
  description      TEXT NOT NULL,
  pcb_type         TEXT,
  pcb_side         TEXT NOT NULL DEFAULT 'Front' CHECK (pcb_side IN ('Front','Back')),
  expected_result  TEXT,
  actual_result    TEXT,
  status           TEXT NOT NULL DEFAULT 'Not Tested' CHECK (status IN ('Not Tested','Pass','Fail','Review')),
  date_tested      DATE,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE milestones (
  id              SERIAL PRIMARY KEY,
  title           TEXT NOT NULL,
  description     TEXT,
  target_date     DATE,
  completed       BOOLEAN NOT NULL DEFAULT false,
  completed_date  DATE,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE activity_logs (
  id          SERIAL PRIMARY KEY,
  action      TEXT NOT NULL,
  resource    TEXT NOT NULL,
  record_id   INTEGER,
  message     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_created_idx ON activity_logs(created_at DESC);
`,
  },
];

export async function runMigrations(): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    // Advisory lock so two instances starting together never migrate twice
    await client.query('SELECT pg_advisory_lock(742019)');
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    const { rows } = await client.query<{ version: number }>('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.version));
    for (const m of migrations) {
      if (applied.has(m.version)) continue;
      console.log(`[migrate] applying ${m.version}: ${m.name}`);
      await client.query('BEGIN');
      try {
        await client.query(m.sql);
        await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [m.version, m.name]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(742019)').catch(() => {});
    client.release();
  }
}
