import { Client } from 'pg';
import { runner } from 'node-pg-migrate';
import { fileURLToPath } from 'node:url';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is required for E2E startup.');

const parsedUrl = new URL(testDatabaseUrl);
const expectedDatabase = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ''));
const expectedRole = decodeURIComponent(parsedUrl.username);
if (expectedDatabase !== 'event_booking_test' || expectedRole !== 'event_booking_test_user') {
  throw new Error('E2E requires the dedicated event_booking_test database and role.');
}

const client = new Client({ connectionString: testDatabaseUrl, connectionTimeoutMillis: 5_000 });
let connected = false;
try {
  await client.connect();
  connected = true;
  const result = await client.query(`
    SELECT current_database() AS database, current_user AS role,
           has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
           has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create,
           has_schema_privilege(current_user, 'public', 'USAGE') AS schema_usage
  `);
  const identity = result.rows[0];
  if (
    identity?.database !== 'event_booking_test' ||
    identity.role !== 'event_booking_test_user' ||
    identity.database_create !== true ||
    identity.schema_create !== true ||
    identity.schema_usage !== true
  ) {
    throw new Error(
      'E2E PostgreSQL identity or migration permissions do not match the test configuration.',
    );
  }
} finally {
  if (connected) await client.end();
}

process.env.DATABASE_URL = testDatabaseUrl;

await runner({
  databaseUrl: testDatabaseUrl,
  dir: fileURLToPath(new URL('../../src/infrastructure/db/migrations/', import.meta.url)),
  direction: 'up',
  migrationsTable: 'pgmigrations',
});

await import('../../dist/server.js');
