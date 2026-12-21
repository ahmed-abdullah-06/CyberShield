// Safe seed data: roles, categories, and optional development-only accounts.
// Demo accounts require explicit opt-in and a password supplied through .env.

import bcrypt from 'bcrypt';
import { env } from '../backend/src/config/env.js';
import { getPool, closePool } from '../backend/src/config/database.js';

if (!env.databaseUrl) {
  console.error('DATABASE_URL is not set. Configure .env before seeding.');
  process.exit(1);
}

if (env.isProduction) {
  console.error('Seeding is disabled in production.');
  process.exit(1);
}

const categories = [
  ['Phishing', 'Recognise deceptive messages and lookalike websites.'],
  ['Password Security', 'Create and manage strong, unique credentials.'],
  ['Malware', 'Understand malicious software and safe behaviour.'],
  ['Online Privacy', 'Reduce unnecessary sharing of personal information.'],
  ['Social Engineering', 'Spot manipulation and pretexting tactics.'],
  ['Web Security', 'Understand browser and website security basics.']
];

const pool = getPool();
const client = await pool.connect();

try {
  await client.query('BEGIN');

  for (const role of ['visitor', 'user', 'admin']) {
    await client.query('INSERT INTO roles (role_name) VALUES ($1) ON CONFLICT (role_name) DO NOTHING', [role]);
  }
  console.log('roles: ensured visitor, user, admin');

  for (const [name, description] of categories) {
    await client.query(
      'INSERT INTO categories (category_name, description) VALUES ($1, $2) ON CONFLICT (category_name) DO NOTHING',
      [name, description]
    );
  }
  console.log('categories: ensured six learning categories');

  if (env.seedDemoAccounts) {
    if (!env.demoAccountPassword) {
      throw new Error('DEMO_ACCOUNT_PASSWORD is required when SEED_DEMO_ACCOUNTS is true');
    }

    const passwordHash = await bcrypt.hash(env.demoAccountPassword, 12);
    const demoAccounts = [
      ['Demo Admin', 'admin.demo@cybershield.test', 'admin'],
      ['Demo User', 'user.demo@cybershield.test', 'user']
    ];

    for (const [name, email, role] of demoAccounts) {
      const result = await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, is_active)
         VALUES ($1, $2, $3, (SELECT role_id FROM roles WHERE role_name = $4), TRUE)
         ON CONFLICT (lower(email)) DO NOTHING`,
        [name, email, passwordHash, role]
      );
      console.log(`demo account ${role}: ${result.rowCount ? 'created' : 'already present'}`);
    }
    console.log('DEMO ONLY: demo accounts were seeded from DEMO_ACCOUNT_PASSWORD.');
  } else {
    console.log('demo accounts: skipped (set SEED_DEMO_ACCOUNTS=true to opt in)');
  }

  await client.query('COMMIT');
  console.log('Seed complete.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  client.release();
  await closePool();
}
