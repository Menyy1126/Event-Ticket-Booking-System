import type { QueryResultRow } from 'pg';
import pool from '../../infrastructure/db/pool';
import { throwMappedPgError } from '../../shared/errors/pg-error-map';
import type { CreateUserInput, UserProfile, UserWithPassword } from './auth.types';

interface UserRow extends QueryResultRow {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  created_at: Date;
  password_hash?: string;
}

function toProfile(row: UserRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function createUser(input: CreateUserInput): Promise<UserProfile> {
  try {
    const result = await pool.query<UserRow>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role, created_at`,
      [input.name, input.email, input.passwordHash],
    );
    const row = result.rows[0];
    if (!row) throw new Error('User insert returned no row.');
    return toProfile(row);
  } catch (error) {
    throwMappedPgError(error);
  }
}

export async function findByEmail(email: string): Promise<UserWithPassword | null> {
  const result = await pool.query<UserRow>(
    `SELECT id, name, email, role, created_at, password_hash
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email],
  );
  const row = result.rows[0];
  if (!row || !row.password_hash) return null;
  return { ...toProfile(row), passwordHash: row.password_hash };
}

export async function findById(id: string): Promise<UserProfile | null> {
  const result = await pool.query<UserRow>(
    `SELECT id, name, email, role, created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  const row = result.rows[0];
  return row ? toProfile(row) : null;
}
