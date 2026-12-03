import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getPool, query, withTransaction } from './db.js';
import { runMigrations } from './migrations.js';
import { seedDatabase, seedIfNeeded } from './seed.js';
import { addClient, clientCount, publish, startListener } from './realtime.js';
import {
  activityMessage,
  extraWritable,
  resources,
  TABLE_ORDER,
  validate,
  ValidationError,
  type ResourceDef,
} from './resources.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '15mb' }));

class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

function getDef(name: string): ResourceDef {
  const def = resources[name];
  if (!def) throw new HttpError(404, `Unknown resource "${name}".`);
  return def;
}

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id.');
  return id;
}

const origin = (req: Request) => (req.header('x-client-id') || null) as string | null;

async function logActivity(action: string, resource: string, recordId: number | null, message: string) {
  await query('INSERT INTO activity_logs (action, resource, record_id, message) VALUES ($1,$2,$3,$4)', [
    action,
    resource,
    recordId,
    message,
  ]);
  // Keep the log bounded
  await query(
    'DELETE FROM activity_logs WHERE id < (SELECT id FROM activity_logs ORDER BY id DESC OFFSET 999 LIMIT 1)',
  );
}

// ---------------------------------------------------------------- health
app.get(
  '/api/health',
  wrap(async (_req, res) => {
    try {
      await query('SELECT 1');
      res.json({ ok: true, db: 'up', liveClients: clientCount(), time: new Date().toISOString() });
    } catch (err) {
      res.status(503).json({ ok: false, db: 'down', error: (err as Error).message });
    }
  }),
);

// ---------------------------------------------------------------- live events
app.get('/api/events', (req, res) => {
  addClient(res);
});

// ---------------------------------------------------------------- full state
async function loadState() {
  const out: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(resources)) {
    const { rows } = await query(`SELECT * FROM ${def.table} ORDER BY ${def.orderBy}`);
    out[name] = rows;
  }
  const { rows: activity } = await query('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 150');
  out.activity_logs = activity;
  out.server_time = new Date().toISOString();
  return out;
}

app.get(
  '/api/state',
  wrap(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await loadState());
  }),
);

app.get(
  '/api/activity',
  wrap(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const { rows } = await query('SELECT * FROM activity_logs ORDER BY id DESC LIMIT $1', [limit]);
    res.json(rows);
  }),
);

// ---------------------------------------------------------------- backup / restore
app.get(
  '/api/backup',
  wrap(async (_req, res) => {
    const data: Record<string, unknown[]> = {};
    for (const t of TABLE_ORDER) {
      const { rows } = await query(`SELECT * FROM ${t} ORDER BY id ASC`);
      data[t] = rows;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    res.setHeader('Content-Disposition', `attachment; filename="capstone-tracker-backup-${stamp}.json"`);
    res.json({ app: 'capstone-tracker', format: 1, exported_at: new Date().toISOString(), data });
  }),
);

function writableCols(table: string): string[] {
  if (table === 'activity_logs') return ['action', 'resource', 'record_id', 'message'];
  const def = resources[table];
  return [...Object.keys(def.cols), ...(extraWritable[table] ?? [])];
}

async function replaceAll(
  fill: (client: import('pg').PoolClient) => Promise<void>,
): Promise<void> {
  await withTransaction(async (client) => {
    for (const t of [...TABLE_ORDER].reverse()) await client.query(`DELETE FROM ${t}`);
    await fill(client);
    for (const t of TABLE_ORDER) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${t}', 'id'), COALESCE((SELECT MAX(id) FROM ${t}), 0) + 1, false)`,
      );
    }
    await client.query(
      `INSERT INTO app_meta (key, value) VALUES ('seeded', now()::text) ON CONFLICT (key) DO NOTHING`,
    );
  });
}

app.post(
  '/api/restore',
  wrap(async (req, res) => {
    const backup = req.body;
    if (!backup || backup.app !== 'capstone-tracker' || typeof backup.data !== 'object' || !backup.data) {
      throw new HttpError(400, 'This file is not a Capstone Tracker backup.');
    }
    let count = 0;
    try {
      await replaceAll(async (client) => {
        for (const t of TABLE_ORDER) {
          const rows = backup.data[t];
          if (rows === undefined) continue;
          if (!Array.isArray(rows)) throw new ValidationError(`Backup section "${t}" is not a list.`);
          const cols = writableCols(t);
          for (const raw of rows) {
            const id = Number(raw?.id);
            if (!Number.isInteger(id) || id <= 0) throw new ValidationError(`A row in "${t}" has no valid id.`);
            const values: Record<string, unknown> =
              t === 'activity_logs'
                ? Object.fromEntries(cols.map((c) => [c, raw[c] ?? null]))
                : { ...validate(resources[t], raw, false), ...(t === 'tasks' ? { completed_at: raw.completed_at ?? null } : {}) };
            if (t === 'activity_logs' && (!values.action || !values.resource || !values.message)) continue;
            const names = ['id', ...Object.keys(values)];
            const params = [id, ...Object.values(values)];
            if (raw.created_at) { names.push('created_at'); params.push(raw.created_at); }
            if (raw.updated_at && t !== 'activity_logs') { names.push('updated_at'); params.push(raw.updated_at); }
            await client.query(
              `INSERT INTO ${t} (${names.join(',')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(',')})`,
              params,
            );
            count++;
          }
        }
      });
    } catch (err: any) {
      if (err instanceof ValidationError) throw new HttpError(400, `Restore failed: ${err.message}`);
      if (err?.code === '23503') throw new HttpError(400, 'Restore failed: the backup has records that point to missing items.');
      if (err?.code === '23505') throw new HttpError(400, 'Restore failed: the backup contains duplicate ids.');
      if (err?.code?.startsWith?.('22') || err?.code?.startsWith?.('23')) {
        throw new HttpError(400, `Restore failed: ${err.message}`);
      }
      throw err;
    }
    await logActivity('restore', 'workspace', null, `A group member restored the workspace from a backup (${count} records).`);
    await publish({ resource: '*', action: 'restore', origin: origin(req) });
    res.json({ ok: true, records: count });
  }),
);

app.post(
  '/api/reset',
  wrap(async (req, res) => {
    const mode = req.body?.mode;
    if (mode !== 'empty' && mode !== 'starter' && mode !== 'sample') {
      throw new HttpError(400, 'mode must be "empty", "starter" or "sample".');
    }
    await replaceAll(async (client) => {
      if (mode !== 'empty') await seedDatabase(client, mode === 'sample');
    });
    const msg =
      mode === 'empty'
        ? 'A group member cleared all records from the workspace.'
        : mode === 'starter'
          ? 'A group member reset the workspace to the starter chapters and component list.'
          : 'A group member reset the workspace to the sample data.';
    await logActivity('reset', 'workspace', null, msg);
    await publish({ resource: '*', action: 'reset', origin: origin(req) });
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------- generic CRUD
app.get(
  '/api/:resource',
  wrap(async (req, res) => {
    const def = getDef(req.params.resource);
    const { rows } = await query(`SELECT * FROM ${def.table} ORDER BY ${def.orderBy}`);
    res.json(rows);
  }),
);

async function nextSortOrder(def: ResourceDef, data: Record<string, any>) {
  if (!('sort_order' in def.cols) || data.sort_order != null) return;
  const scoped = def.table === 'chapter_sections';
  const { rows } = await query(
    `SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM ${def.table}${scoped ? ' WHERE chapter_id = $1' : ''}`,
    scoped ? [data.chapter_id] : [],
  );
  data.sort_order = rows[0].n;
}

function dbError(err: any, def: ResourceDef): never {
  if (err?.code === '23503') {
    if (def.table === 'members') {
      throw new HttpError(409, 'This member still has expense records. Reassign or delete those expenses first.');
    }
    throw new HttpError(400, 'A linked record no longer exists. Refresh and try again.');
  }
  if (err?.code === '23514') throw new HttpError(400, 'One of the values is not allowed. Check the form and try again.');
  if (err?.code?.startsWith?.('22')) throw new HttpError(400, 'One of the values has the wrong format.');
  throw err;
}

app.post(
  '/api/:resource',
  wrap(async (req, res) => {
    const def = getDef(req.params.resource);
    const data = validate(def, req.body, false);
    def.normalize?.(data, null);
    await nextSortOrder(def, data);
    const cols = Object.keys(data);
    let row: any;
    try {
      const sql = cols.length
        ? `INSERT INTO ${def.table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`
        : `INSERT INTO ${def.table} DEFAULT VALUES RETURNING *`;
      ({ rows: [row] } = await query(sql, Object.values(data)));
    } catch (err) {
      dbError(err, def);
    }
    await logActivity('create', req.params.resource, row.id, activityMessage(def, 'create', row, null, cols));
    await publish({ resource: req.params.resource, action: 'create', id: row.id, origin: origin(req) });
    res.status(201).json(row);
  }),
);

app.patch(
  '/api/:resource/:id',
  wrap(async (req, res) => {
    const def = getDef(req.params.resource);
    const id = parseId(req.params.id);
    const data = validate(def, req.body, true);
    const expected = req.body?._expected_updated_at as string | undefined;

    const { rows: prevRows } = await query(`SELECT * FROM ${def.table} WHERE id = $1`, [id]);
    const prev = prevRows[0];
    if (!prev) throw new HttpError(404, `This ${def.label} was deleted by another group member.`);

    // Stale-edit protection: an edit form tells us which version it started from
    if (expected && !req.body?._force) {
      const prevMs = new Date(prev.updated_at).getTime();
      const expMs = new Date(expected).getTime();
      if (Number.isFinite(expMs) && Math.abs(prevMs - expMs) > 1) {
        throw new HttpError(409, `Another group member changed this ${def.label} while you were editing.`, {
          conflict: true,
          current: prev,
        });
      }
    }

    def.normalize?.(data, prev);
    const changed = Object.keys(data).filter((k) => JSON.stringify(data[k]) !== JSON.stringify(prev[k]));
    if (!changed.length) return res.json(prev);

    const sets = changed.map((c, i) => `${c} = $${i + 2}`);
    let row: any;
    try {
      ({ rows: [row] } = await query(
        `UPDATE ${def.table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`,
        [id, ...changed.map((c) => data[c])],
      ));
    } catch (err) {
      dbError(err, def);
    }
    if (!row) throw new HttpError(404, `This ${def.label} was deleted by another group member.`);
    await logActivity('update', req.params.resource, id, activityMessage(def, 'update', row, prev, changed));
    await publish({ resource: req.params.resource, action: 'update', id, origin: origin(req) });
    res.json(row);
  }),
);

app.delete(
  '/api/:resource/:id',
  wrap(async (req, res) => {
    const def = getDef(req.params.resource);
    const id = parseId(req.params.id);
    let row: any;
    try {
      ({ rows: [row] } = await query(`DELETE FROM ${def.table} WHERE id = $1 RETURNING *`, [id]));
    } catch (err) {
      dbError(err, def);
    }
    if (!row) return res.status(204).end(); // already gone — fine
    await logActivity('delete', req.params.resource, id, activityMessage(def, 'delete', row, null, []));
    await publish({ resource: req.params.resource, action: 'delete', id, origin: origin(req) });
    res.status(204).end();
  }),
);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// ---------------------------------------------------------------- frontend
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDir = [path.resolve(here, '../client'), path.resolve(here, '../dist/client')].find((p) =>
  fs.existsSync(path.join(p, 'index.html')),
);
if (clientDir) {
  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders: (res, file) => {
        if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) =>
    res.type('text').send('API is running. Run "npm run build" to build the website, or use "npm run dev" during development.'),
  );
}

// ---------------------------------------------------------------- errors
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'The upload is too large.' });
  if (err instanceof SyntaxError) return res.status(400).json({ error: 'The request was not valid JSON.' });
  console.error('[error]', err);
  res.status(500).json({ error: 'Something went wrong on the server. Try again in a moment.' });
});

// ---------------------------------------------------------------- start
async function main() {
  await runMigrations();
  const client = await getPool().connect();
  try {
    await client.query('SELECT pg_advisory_lock(742020)');
    await client.query('BEGIN');
    const seeded = await seedIfNeeded(client);
    await client.query('COMMIT');
    if (seeded) console.log('[seed] empty database filled with starter data');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.query('SELECT pg_advisory_unlock(742020)').catch(() => {});
    client.release();
  }
  await startListener();
  const port = Number(process.env.PORT) || 3001;
  app.listen(port, '0.0.0.0', () => console.log(`[server] Capstone Tracker listening on port ${port}`));
}

main().catch((err) => {
  console.error('[server] failed to start:', err.message);
  process.exit(1);
});
