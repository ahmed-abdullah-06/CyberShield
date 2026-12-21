// All user SQL lives here. Every query is parameterised; no string
// concatenation is used with user-supplied values.

import { getPool } from '../config/database.js';

const SAFE_PROFILE = `
  u.user_id, u.name, u.email, u.is_active, u.created_at, u.updated_at,
  r.role_name
`;

function joinRoles() {
  return 'FROM users u JOIN roles r ON r.role_id = u.role_id';
}

export async function findByEmailWithHash(email, pool = getPool()) {
  const { rows } = await pool.query(
    `SELECT u.user_id, u.email, u.password_hash, u.is_active, r.role_name
     ${joinRoles()}
     WHERE lower(u.email) = lower($1)`,
    [email]
  );
  return rows[0] ?? null;
}

export async function findById(userId, pool = getPool()) {
  const { rows } = await pool.query(
    `SELECT ${SAFE_PROFILE} ${joinRoles()} WHERE u.user_id = $1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function create({ name, email, passwordHash, roleName = 'user' }, pool = getPool()) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role_id)
     VALUES ($1, $2, $3, (SELECT role_id FROM roles WHERE role_name = $4))
     RETURNING user_id, name, email, is_active, created_at,
       (SELECT role_name FROM roles WHERE role_id = users.role_id) AS role_name`,
    [name, email, passwordHash, roleName]
  );
  return rows[0] ?? null;
}

export async function updateProfile(userId, { name, email }, pool = getPool()) {
  const fields = [];
  const values = [];

  if (name !== undefined) {
    values.push(name);
    fields.push(`name = $${values.length}`);
  }
  if (email !== undefined) {
    values.push(email);
    fields.push(`email = $${values.length}`);
  }
  if (fields.length === 0) {
    return findById(userId, pool);
  }

  values.push(userId);
  await pool.query(
    `UPDATE users SET ${fields.join(', ')}, updated_at = now() WHERE user_id = $${values.length}`,
    values
  );
  return findById(userId, pool);
}

export async function setActive(userId, isActive, pool = getPool()) {
  const { rows } = await pool.query(
    `UPDATE users SET is_active = $1, updated_at = now()
     WHERE user_id = $2
     RETURNING user_id, name, email, is_active, role_id`,
    [isActive, userId]
  );
  return rows[0] ?? null;
}

export async function list({ limit = 20, offset = 0 } = {}, pool = getPool()) {
  const { rows } = await pool.query(
    `SELECT ${SAFE_PROFILE} ${joinRoles()}
     ORDER BY u.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return rows;
}
