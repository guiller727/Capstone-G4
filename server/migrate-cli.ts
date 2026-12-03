import 'dotenv/config';
import { getPool } from './db.js';
import { runMigrations } from './migrations.js';
import { seedIfNeeded } from './seed.js';

/** Creates/updates the database tables and seeds an empty database. Safe to run repeatedly. */
async function main() {
  await runMigrations();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const seeded = await seedIfNeeded(client);
    await client.query('COMMIT');
    console.log(seeded ? '[migrate] database ready (starter data added)' : '[migrate] database ready');
  } finally {
    client.release();
    await getPool().end();
  }
}

main().catch((err) => {
  console.error('[migrate] failed:', err.message);
  process.exit(1);
});
