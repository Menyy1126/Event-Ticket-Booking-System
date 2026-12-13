import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { runner } from 'node-pg-migrate';
import cookieParser from 'cookie-parser';
import express from 'express';
import { verifyTestDatabaseIdentity } from '../fixtures/test-database';
import { config } from '../../src/config/env';

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const migrationsDirectory = fileURLToPath(
  new URL('../../src/infrastructure/db/migrations/', import.meta.url),
);
const emailPrefix = `auth-integration-${randomUUID()}`;
let pool: Pool | undefined;
let app: typeof import('../../src/app').default;
let authenticate: typeof import('../../src/middleware/authenticate').authenticate;
let requireAdmin: typeof import('../../src/middleware/authorize-admin').requireAdmin;
let errorHandler: typeof import('../../src/middleware/error-handler').errorHandler;

describe('Authentication PostgreSQL integration', () => {
  beforeAll(async () => {
    await verifyTestDatabaseIdentity(testDatabaseUrl);
    if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is required.');
    process.env['DATABASE_URL'] = testDatabaseUrl;

    await runner({
      databaseUrl: testDatabaseUrl,
      dir: migrationsDirectory,
      direction: 'up',
      migrationsTable: 'pgmigrations',
    });
    pool = new Pool({ connectionString: testDatabaseUrl });

    ({ default: app } = await import('../../src/app'));
    ({ authenticate } = await import('../../src/middleware/authenticate'));
    ({ requireAdmin } = await import('../../src/middleware/authorize-admin'));
    ({ errorHandler } = await import('../../src/middleware/error-handler'));
  });

  afterAll(async () => {
    if (pool) {
      await pool.query('DELETE FROM users WHERE email LIKE $1', [`${emailPrefix}%`]);
      await pool.end();
    }
  });

  it('registers a user, persists an Argon2id hash, and omits credentials from the response', async () => {
    const email = `${emailPrefix}-register@example.test`;
    const response = await request(app).post('/api/auth/register').send({
      name: 'Integration User',
      email,
      password: 'fake-integration-password',
    });
    const result = await databasePool().query<{ password_hash: string; role: string }>(
      'SELECT password_hash, role FROM users WHERE email = $1',
      [email],
    );

    expect(response.status).toBe(201);
    expect(response.text).not.toContain('password_hash');
    expect(response.text).not.toContain('fake-integration-password');
    expect(result.rows[0]?.password_hash).not.toBe('fake-integration-password');
    expect(result.rows[0]?.role).toBe('user');
  });

  it('rejects duplicate normalized emails through the database constraint', async () => {
    const email = `${emailPrefix}-duplicate@example.test`;
    const registration = {
      name: 'Integration User',
      email,
      password: 'fake-integration-password',
    };
    await request(app).post('/api/auth/register').send(registration).expect(201);
    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({ ...registration, email: email.toUpperCase() });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  it('authenticates a real account and rejects incorrect credentials without account disclosure', async () => {
    const email = `${emailPrefix}-login@example.test`;
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Integration User', email, password: 'fake-integration-password' })
      .expect(201);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'fake-integration-password' });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'incorrect-integration-password' });
    const unknownAccount = await request(app)
      .post('/api/auth/login')
      .send({
        email: `${emailPrefix}-missing@example.test`,
        password: 'incorrect-integration-password',
      });

    expect(login.status).toBe(200);
    expect(login.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(login.body.data).not.toHaveProperty('passwordHash');
    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownAccount.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces cookie authentication and administrator authorization on protected requests', async () => {
    const email = `${emailPrefix}-role@example.test`;
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Integration User', email, password: 'fake-integration-password' })
      .expect(201);
    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'fake-integration-password' });
    const userCookie = userLogin.headers['set-cookie']?.[0];
    if (!userCookie) throw new Error('Login did not set the authentication cookie.');

    const protectedApp = express();
    protectedApp.use(cookieParser());
    protectedApp.get('/protected', authenticate, (_req, res) => res.json({ data: 'ok' }));
    protectedApp.get('/admin', authenticate, requireAdmin, (_req, res) => res.json({ data: 'ok' }));
    protectedApp.use(errorHandler);

    await request(protectedApp).get('/protected').expect(401);
    await request(protectedApp).get('/protected').set('Cookie', userCookie).expect(200);
    const adminDenied = await request(protectedApp).get('/admin').set('Cookie', userCookie);
    expect(adminDenied.status).toBe(403);
    expect(adminDenied.body.error.code).toBe('FORBIDDEN');

    await databasePool().query('UPDATE users SET role = $1 WHERE email = $2', ['admin', email]);
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'fake-integration-password' });
    const adminCookie = adminLogin.headers['set-cookie']?.[0];
    if (!adminCookie) throw new Error('Admin login did not set the authentication cookie.');
    await request(protectedApp).get('/admin').set('Cookie', adminCookie).expect(200);
  });

  it('expires the session cookie through logout', async () => {
    const response = await request(app).post('/api/auth/logout');

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']?.[0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('returns the authenticated database user from the current-user endpoint', async () => {
    const email = `${emailPrefix}-current@example.test`;
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Current User', email, password: 'fake-integration-password' })
      .expect(201);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'fake-integration-password' })
      .expect(200);
    const cookie = login.headers['set-cookie']?.[0];
    if (!cookie) throw new Error('Login did not set the authentication cookie.');

    const current = await request(app)
      .get('/api/auth/me')
      .query({ id: randomUUID(), role: 'admin' })
      .set('Cookie', cookie);
    const stored = await databasePool().query<{ id: string; email: string; role: string }>(
      'SELECT id, email, role FROM users WHERE email = $1',
      [email],
    );

    expect(current.status).toBe(200);
    expect(current.body).toEqual({ data: { id: stored.rows[0]?.id, email, role: 'user' } });
    expect(current.text).not.toContain('password');
  });

  it('rejects missing, malformed, and expired current-user cookies', async () => {
    const missing = await request(app).get('/api/auth/me');
    const malformed = await request(app).get('/api/auth/me').set('Cookie', 'token=not-a-jwt');
    const expiredToken = jwt.sign(
      { sub: randomUUID(), role: 'user', exp: Math.floor(Date.now() / 1000) - 60 },
      config.jwtSecret,
      { algorithm: 'HS256' },
    );
    const expired = await request(app).get('/api/auth/me').set('Cookie', `token=${expiredToken}`);

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(expired.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTHENTICATION_REQUIRED');
    expect(malformed.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });
});

function databasePool(): Pool {
  if (!pool) throw new Error('Test database pool has not been initialized.');
  return pool;
}
