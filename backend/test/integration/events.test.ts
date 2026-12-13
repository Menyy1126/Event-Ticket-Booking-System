import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { runner } from 'node-pg-migrate';
import { verifyTestDatabaseIdentity } from '../fixtures/test-database';

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const migrationsDirectory = fileURLToPath(
  new URL('../../src/infrastructure/db/migrations/', import.meta.url),
);
const fixturePrefix = `event-seats-${randomUUID()}`;
let pool: Pool | undefined;
let app: typeof import('../../src/app').default;
let jwtSecret: string;
let adminId = '';
let eventId = '';

describe('event seat additions through the PostgreSQL-backed API', () => {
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
    const config = await import('../../src/config/env');
    jwtSecret = config.config.jwtSecret;
    ({ default: app } = await import('../../src/app'));
  });

  beforeEach(async () => {
    const user = await databasePool().query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ('Seat Test Admin', $1, 'integration-test-hash', 'admin') RETURNING id`,
      [`${fixturePrefix}@example.test`],
    );
    adminId = user.rows[0]!.id;
    const event = await databasePool().query<{ id: string }>(
      `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
       VALUES ($1, 'Seat Addition Event', 'Test Venue', 'concert', now() + interval '30 days', 125.00, 4)
       RETURNING id`,
      [fixturePrefix],
    );
    eventId = event.rows[0]!.id;
  });

  afterEach(async () => {
    if (eventId) {
      await databasePool().query('DELETE FROM events WHERE id = $1', [eventId]);
      eventId = '';
    }
    if (adminId) {
      await databasePool().query('DELETE FROM users WHERE id = $1', [adminId]);
      adminId = '';
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it('adds seats atomically and returns the updated event', async () => {
    const response = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', adminCookie())
      .send({ seats: 8 });

    expect(response.status).toBe(200);
    expect(response.body.data.availableSeats).toBe(12);
    const persisted = await databasePool().query<{ available_seats: number }>(
      'SELECT available_seats FROM events WHERE id = $1',
      [eventId],
    );
    expect(persisted.rows[0]?.available_seats).toBe(12);
  });

  it('returns not found for an event that does not exist', async () => {
    const missingId = randomUUID();
    const response = await request(app)
      .post(`/api/events/${missingId}/add-seats`)
      .set('Cookie', adminCookie())
      .send({ seats: 8 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });
});

function adminCookie(): string {
  return `token=${jwt.sign({ role: 'admin' }, jwtSecret, {
    subject: adminId,
    expiresIn: '5m',
    algorithm: 'HS256',
  })}`;
}

function databasePool(): Pool {
  if (!pool) throw new Error('The verified PostgreSQL test pool has not been initialized.');
  return pool;
}
