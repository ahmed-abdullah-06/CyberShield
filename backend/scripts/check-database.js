// Prints only connection status, never the connection string or credentials.

import { env } from '../src/config/env.js';
import { checkDatabase, closePool } from '../src/config/database.js';

if (!env.databaseUrl) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and configure it.');
  process.exit(1);
}

try {
  const ok = await checkDatabase();
  if (ok) {
    console.log('Database connection: OK');
  } else {
    console.error('Database connection: FAILED');
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Database connection: FAILED');
  console.error(`PostgreSQL code: ${error.code || 'UNKNOWN'}`);
  process.exitCode = 1;
} finally {
  await closePool();
}
