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

const starterLessons = [
  ['Phishing', 'Check the sender and the link', 'Check the exact sender address, not only the display name. Before opening a link, inspect its destination and look for unexpected spelling or requests for credentials.\n\nIf a message creates urgency or asks for sensitive information, verify it through a known, separate contact channel.', 'beginner', 4],
  ['Password Security', 'Use unique passphrases', 'Use a different, long password or passphrase for each account. A password manager can create and remember unique credentials so one exposed password does not unlock other services.\n\nTurn on multi-factor authentication where available, and never share one-time codes with someone who contacts you unexpectedly.', 'beginner', 4],
  ['Malware', 'Pause before opening attachments', 'Unexpected attachments can contain harmful files or links. Confirm that the message was expected and that the sender is genuine before opening anything.\n\nKeep your operating system and applications updated, and use your organisation’s approved security tools when a file seems suspicious.', 'beginner', 3],
  ['Online Privacy', 'Review what a link shares', 'A URL can contain private information in its path or query string, such as an invitation code or account identifier. Avoid posting private links publicly, and remove unnecessary tracking or access parameters before sharing.\n\nUse privacy settings intentionally and provide personal information only when it is needed and the service is trustworthy.', 'intermediate', 4],
  ['Social Engineering', 'Verify urgent requests independently', 'Social engineering uses pressure, authority, or familiarity to influence a person. Treat unexpected requests for money, access, passwords, or verification codes with care, even when the message appears to come from someone you know.\n\nPause and confirm the request using a phone number or contact method you already trust, rather than details supplied in the message.', 'beginner', 4],
  ['Web Security', 'Use browser security signals carefully', 'A secure connection helps protect data in transit, but a lock icon does not prove that a site is legitimate. Check the domain name carefully and avoid entering credentials after following an unexpected link.\n\nKeep your browser updated and close pages that imitate a sign-in screen or request unrelated permissions.', 'intermediate', 4]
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

  for (const [categoryName, title, content, difficulty, estimatedMinutes] of starterLessons) {
    await client.query(
      `INSERT INTO lessons (
         category_id, title, description, content, difficulty, estimated_minutes, is_published
       )
       SELECT c.category_id, $2, $3, $4, $5, $6, TRUE
       FROM categories c
       WHERE c.category_name = $1
         AND NOT EXISTS (
           SELECT 1 FROM lessons l
           WHERE l.category_id = c.category_id AND l.title = $2
         )`,
      [
        categoryName,
        title,
        `A short introduction to ${title.toLowerCase()}.`,
        content,
        difficulty,
        estimatedMinutes
      ]
    );
  }
  console.log('starter lessons: ensured six published lessons');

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
