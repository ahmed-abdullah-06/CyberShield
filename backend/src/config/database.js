// PostgreSQL connection. The pool is created lazily so the app can start
// even before a database is configured; /api/health reports that state.

import pg from 'pg';
import { env } from './env.js';

let pool = null;

export function createPool(connectionString) {
  return new pg.Pool({
    connectionString: connectionString || undefined,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000
  });
}

export function getPool() {
  if (!pool) {
    pool = createPool(env.databaseUrl);
  }
  return pool;
}

export async function checkDatabase(clientPool = getPool()) {
  const result = await clientPool.query('SELECT 1 AS ok');
  return result.rows?.[0]?.ok === 1;
}

export async function closePool() {
  if (!pool) return;
  await pool.end();
  pool = null;
}
