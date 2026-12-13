import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import argon2 from 'argon2';
import app from '../../../src/app';
import { config } from '../../../src/config/env';
import { authenticate } from '../../../src/middleware/authenticate';
import { requireAdmin } from '../../../src/middleware/authorize-admin';
import { errorHandler } from '../../../src/middleware/error-handler';
import cookieParser from 'cookie-parser';
import { DuplicateEmailError } from '../../../src/shared/errors';

const repositoryMocks = vi.hoisted(() => ({
  createUser: vi.fn(),
  findByEmail: vi.fn(),
  findById: vi.fn(),
  pool: { on: vi.fn(), query: vi.fn() },
}));

vi.mock('../../../src/modules/auth/auth.repository', () => repositoryMocks);
vi.mock('../../../src/config/env', () => ({
  config: {
    corsOrigin: 'http://localhost:5173',
    jwtSecret: 'unit-test-secret-that-is-long-enough-for-hmac',
    jwtExpiresIn: '7d',
    cookieSecure: false,
  },
}));
vi.mock('../../../src/infrastructure/db/pool', () => ({
  default: repositoryMocks.pool,
  checkDatabaseConnection: vi.fn(),
}));

import express from 'express';

const authzTestApp = express();
authzTestApp.use(express.json());
authzTestApp.use(cookieParser());
authzTestApp.get('/protected', authenticate, (req, res) => res.json({ data: req.user }));
authzTestApp.get('/admin', authenticate, requireAdmin, (_req, res) => res.json({ data: 'admin' }));
authzTestApp.use(errorHandler);

const validUser = {
  id: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
  name: 'Test User',
  email: 'user@example.test',
  role: 'user' as const,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
};

afterEach(() => vi.clearAllMocks());

describe('authentication routes', () => {
  it('registers a normalized account without exposing its hash or accepting a client role', async () => {
    repositoryMocks.createUser.mockResolvedValueOnce(validUser);

    const response = await request(app).post('/api/auth/register').send({
      name: ' Test User ',
      email: ' User@Example.Test ',
      password: 'fake-test-password',
      role: 'admin',
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: validUser.id,
      name: validUser.name,
      email: validUser.email,
      role: 'user',
      createdAt: validUser.createdAt.toISOString(),
    });
    expect(response.text).not.toContain('password_hash');
    expect(response.text).not.toContain('fake-test-password');
    expect(repositoryMocks.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Test User', email: 'user@example.test' }),
    );
    const savedHash = repositoryMocks.createUser.mock.calls[0]?.[0].passwordHash as string;
    expect(savedHash).not.toBe('fake-test-password');
    expect(await argon2.verify(savedHash, 'fake-test-password')).toBe(true);
  });

  it('rejects invalid registration input', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: ' ',
      email: 'bad-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(repositoryMocks.createUser).not.toHaveBeenCalled();
  });

  it('rejects duplicate email registration', async () => {
    repositoryMocks.createUser.mockRejectedValueOnce(new DuplicateEmailError());

    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'user@example.test',
      password: 'fake-test-password',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  it('logs in successfully with a cookie-only JWT and no credential fields in the body', async () => {
    repositoryMocks.findByEmail.mockResolvedValueOnce({
      ...validUser,
      passwordHash: await import('argon2').then(({ hash }) => hash('fake-test-password')),
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'USER@example.test',
      password: 'fake-test-password',
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id: validUser.id, role: 'user' });
    expect(response.text).not.toContain('passwordHash');
    expect(response.text).not.toContain('fake-test-password');
    const cookie = response.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('token=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api');
    const token = cookie.match(/token=([^;]+)/)?.[1];
    expect(token).toBeTruthy();
    expect(jwt.verify(token ?? '', config.jwtSecret)).toMatchObject({
      sub: validUser.id,
      role: 'user',
    });
  });

  it('uses one invalid-credentials response for a wrong password and an unknown account', async () => {
    repositoryMocks.findByEmail.mockResolvedValueOnce({
      ...validUser,
      passwordHash: await import('argon2').then(({ hash }) => hash('correct-fake-password')),
    });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'incorrect-fake-password' });

    repositoryMocks.findByEmail.mockResolvedValueOnce(null);
    const unknownAccount = await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@example.test', password: 'incorrect-fake-password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownAccount.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownAccount.text).not.toContain('missing@example.test');
  });

  it('expires the HTTP-only token cookie on logout', async () => {
    const response = await request(app).post('/api/auth/logout');

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']?.[0]).toContain('token=;');
    expect(response.headers['set-cookie']?.[0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('returns only the verified current user identity', async () => {
    repositoryMocks.findById.mockResolvedValueOnce(validUser);
    const token = jwt.sign({ role: 'user' }, config.jwtSecret, {
      algorithm: 'HS256',
      subject: validUser.id,
      expiresIn: '1h',
    });

    const response = await request(app).get('/api/auth/me').set('Cookie', `token=${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { id: validUser.id, email: validUser.email, role: validUser.role },
    });
    expect(response.text).not.toContain(validUser.name);
    expect(repositoryMocks.findById).toHaveBeenCalledWith(validUser.id);
  });

  it('requires an authenticated cookie for the current-user route', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
    expect(repositoryMocks.findById).not.toHaveBeenCalled();
  });
});

describe('authentication and role middleware', () => {
  it('rejects a missing authentication token', async () => {
    const response = await request(authzTestApp).get('/protected');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('rejects malformed and expired tokens', async () => {
    const malformed = await request(authzTestApp)
      .get('/protected')
      .set('Cookie', 'token=not-a-jwt');
    const expired = jwt.sign(
      { sub: validUser.id, role: 'user', exp: Math.floor(Date.now() / 1000) - 60 },
      config.jwtSecret,
    );
    const expiredResponse = await request(authzTestApp)
      .get('/protected')
      .set('Cookie', `token=${expired}`);

    expect(malformed.status).toBe(401);
    expect(expiredResponse.status).toBe(401);
  });

  it('rejects a correctly signed token that omits the required identity claims', async () => {
    const token = jwt.sign({ sub: validUser.id }, config.jwtSecret, { expiresIn: '1h' });
    const response = await request(authzTestApp).get('/protected').set('Cookie', `token=${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('rejects bearer tokens because only the documented cookie transport is supported', async () => {
    const bearer = jwt.sign({ sub: validUser.id, role: 'user' }, config.jwtSecret, {
      expiresIn: '1h',
    });
    const response = await request(authzTestApp)
      .get('/protected')
      .set('Authorization', `Bearer ${bearer}`);

    expect(response.status).toBe(401);
  });

  it('allows an authenticated principal to access a protected route', async () => {
    const token = jwt.sign({ sub: validUser.id, role: 'user' }, config.jwtSecret, {
      expiresIn: '1h',
    });
    const response = await request(authzTestApp)
      .get('/protected?userId=attacker-supplied-id')
      .set('Cookie', `token=${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ userId: validUser.id, role: 'user' });
  });

  it('allows admins and denies normal users on admin-only routes', async () => {
    const userToken = jwt.sign({ sub: validUser.id, role: 'user' }, config.jwtSecret, {
      expiresIn: '1h',
    });
    const adminToken = jwt.sign({ sub: validUser.id, role: 'admin' }, config.jwtSecret, {
      expiresIn: '1h',
    });
    const denied = await request(authzTestApp).get('/admin').set('Cookie', `token=${userToken}`);
    const allowed = await request(authzTestApp).get('/admin').set('Cookie', `token=${adminToken}`);

    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    expect(allowed.status).toBe(200);
  });
});
