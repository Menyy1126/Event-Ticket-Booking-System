import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { runner } from 'node-pg-migrate';
import { verifyTestDatabaseIdentity } from '../fixtures/test-database';

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const migrationsDirectory = fileURLToPath(
  new URL('../../src/infrastructure/db/migrations/', import.meta.url),
);
let pool: Pool | undefined;

describe('PostgreSQL schema migrations', () => {
  beforeAll(async () => {
    await verifyTestDatabaseIdentity(testDatabaseUrl);
    if (!testDatabaseUrl)
      throw new Error('TEST_DATABASE_URL is required for database integration tests.');

    await runner({
      databaseUrl: testDatabaseUrl,
      dir: migrationsDirectory,
      direction: 'up',
      migrationsTable: 'pgmigrations',
    });
    pool = new Pool({ connectionString: testDatabaseUrl });
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it('records all schema migrations in version order', async () => {
    const result = await databasePool().query<{ name: string }>(
      'SELECT name FROM pgmigrations ORDER BY name',
    );

    expect(result.rows.map((row) => row.name)).toEqual([
      '001_create_users',
      '002_create_events',
      '003_create_bookings',
      '004_create_indexes',
    ]);
  });

  it('creates the documented tables and columns', async () => {
    const result = await databasePool().query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name IN ('users', 'events', 'bookings')
       ORDER BY table_name, ordinal_position`,
    );
    const columnsByTable = new Map<string, string[]>();
    for (const row of result.rows) {
      const columns = columnsByTable.get(row.table_name) ?? [];
      columns.push(row.column_name);
      columnsByTable.set(row.table_name, columns);
    }

    expect(columnsByTable.get('users')).toEqual([
      'id',
      'name',
      'email',
      'password_hash',
      'role',
      'created_at',
      'updated_at',
    ]);
    expect(columnsByTable.get('events')).toEqual([
      'id',
      'event_code',
      'name',
      'venue',
      'category',
      'starts_at_utc',
      'ticket_price_inr',
      'available_seats',
      'created_at',
      'updated_at',
    ]);
    expect(columnsByTable.get('bookings')).toEqual([
      'id',
      'user_id',
      'event_id',
      'ticket_count',
      'unit_price_inr',
      'total_price_inr',
      'status',
      'booked_at',
      'cancelled_at',
    ]);

    const typeResult = await databasePool().query<{
      table_name: string;
      column_name: string;
      column_type: string;
    }>(
      `SELECT class.relname AS table_name, attribute.attname AS column_name,
              format_type(attribute.atttypid, attribute.atttypmod) AS column_type
       FROM pg_attribute AS attribute
       JOIN pg_class AS class ON class.oid = attribute.attrelid
       JOIN pg_namespace AS namespace ON namespace.oid = class.relnamespace
       WHERE namespace.nspname = 'public'
         AND class.relname IN ('users', 'events', 'bookings')
         AND attribute.attnum > 0 AND NOT attribute.attisdropped
       ORDER BY class.relname, attribute.attnum`,
    );
    const typesByTable = new Map<string, string[]>();
    for (const row of typeResult.rows) {
      const columnTypes = typesByTable.get(row.table_name) ?? [];
      columnTypes.push(row.column_type);
      typesByTable.set(row.table_name, columnTypes);
    }

    expect(typesByTable.get('users')).toEqual([
      'uuid',
      'character varying(255)',
      'character varying(320)',
      'character varying(255)',
      'character varying(10)',
      'timestamp with time zone',
      'timestamp with time zone',
    ]);
    expect(typesByTable.get('events')).toEqual([
      'uuid',
      'character varying(100)',
      'character varying(255)',
      'character varying(255)',
      'character varying(100)',
      'timestamp with time zone',
      'numeric(12,2)',
      'integer',
      'timestamp with time zone',
      'timestamp with time zone',
    ]);
    expect(typesByTable.get('bookings')).toEqual([
      'uuid',
      'uuid',
      'uuid',
      'integer',
      'numeric(12,2)',
      'numeric(12,2)',
      'character varying(10)',
      'timestamp with time zone',
      'timestamp with time zone',
    ]);
  });

  it('creates every documented explicit index', async () => {
    const result = await databasePool().query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE schemaname = 'public'
       AND indexname = ANY($1::text[])
       ORDER BY indexname`,
      [
        [
          'idx_events_starts_at_utc',
          'idx_events_category',
          'idx_events_venue',
          'idx_events_ticket_price_inr',
          'idx_bookings_user_id',
          'idx_bookings_event_id',
        ],
      ],
    );

    expect(result.rows.map((row) => row.indexname)).toHaveLength(6);
  });

  it('enforces foreign keys, uniqueness, and check constraints', async () => {
    const client = await databasePool().connect();
    let transactionOpen = false;
    try {
      await client.query('BEGIN');
      transactionOpen = true;
      const user = await client.query<{ id: string }>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ('Schema Test', 'schema-test@example.test', 'hash') RETURNING id`,
      );
      const event = await client.query<{ id: string }>(
        `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
         VALUES ('SCHEMA-TEST', 'Schema Test', 'Test venue', 'concert', now(), 1.00, 1) RETURNING id`,
      );
      const userId = user.rows[0]?.id;
      const eventId = event.rows[0]?.id;
      if (!userId || !eventId) throw new Error('Test fixtures were not inserted.');
      await client.query(
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 1, 1.00, 1.00)`,
        [userId, eventId],
      );
      await expectConstraintViolation(client, 'DELETE FROM users WHERE id = $1', [userId], '23001');
      await expectConstraintViolation(
        client,
        'DELETE FROM events WHERE id = $1',
        [eventId],
        '23001',
      );

      await expectConstraintViolation(
        client,
        `INSERT INTO users (name, email, password_hash)
         VALUES ('Duplicate', 'schema-test@example.test', 'hash')`,
        [],
        '23505',
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
         VALUES ('SCHEMA-TEST', 'Duplicate', 'Test venue', 'concert', now(), 1.00, 1)`,
        [],
        '23505',
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 1, 1.00, 1.00)`,
        ['00000000-0000-0000-0000-000000000001', eventId],
        '23503',
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 1, 1.00, 1.00)`,
        [userId, '00000000-0000-0000-0000-000000000002'],
        '23503',
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('Invalid Role', 'invalid-role@example.test', 'hash', 'owner')`,
        [],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
         VALUES ('NEGATIVE-PRICE', 'Invalid', 'Test venue', 'concert', now(), -1, 1)`,
        [],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
         VALUES ('NEGATIVE-SEATS', 'Invalid', 'Test venue', 'concert', now(), 1, -1)`,
        [],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 0, 1, 1)`,
        [userId, eventId],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 1, -1, 1)`,
        [userId, eventId],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr)
         VALUES ($1, $2, 1, 1, -1)`,
        [userId, eventId],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr, status)
         VALUES ($1, $2, 1, 1, 1, 'pending')`,
        [userId, eventId],
      );
      await expectConstraintViolation(
        client,
        `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_inr, total_price_inr, cancelled_at)
         VALUES ($1, $2, 1, 1, 1, now())`,
        [userId, eventId],
      );
    } finally {
      if (transactionOpen) await client.query('ROLLBACK').catch(() => undefined);
      client.release();
    }
  });
});

function databasePool(): Pool {
  if (!pool) throw new Error('The PostgreSQL test pool has not been initialized.');
  return pool;
}

async function expectConstraintViolation(
  client: import('pg').PoolClient,
  query: string,
  values: unknown[],
  code = '23514',
): Promise<void> {
  await client.query('SAVEPOINT constraint_probe');
  await expect(client.query(query, values)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT constraint_probe');
}
