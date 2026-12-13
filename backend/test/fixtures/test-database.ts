import { Client } from 'pg';

/** Returns the database name only when TEST_DATABASE_URL clearly targets a test database. */
export function getIsolatedTestDatabaseName(value: string | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') return null;

    const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
    return databaseName.endsWith('_test') ? databaseName : null;
  } catch {
    return null;
  }
}

/** Verifies the connected database identity before any migration or fixture mutation. */
export async function verifyTestDatabaseIdentity(value: string | undefined): Promise<void> {
  const expectedName = getIsolatedTestDatabaseName(value);
  if (!expectedName || !value) {
    throw new Error('TEST_DATABASE_URL must name a dedicated database ending in _test.');
  }

  const client = new Client({ connectionString: value, connectionTimeoutMillis: 5_000 });
  let connected = false;
  try {
    await client.connect();
    connected = true;
    const result = await client.query<{
      database_name: string;
      role_name: string;
      database_create: boolean;
      schema_create: boolean;
      schema_usage: boolean;
    }>(
      `SELECT current_database() AS database_name, current_user AS role_name,
              has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
              has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create,
              has_schema_privilege(current_user, 'public', 'USAGE') AS schema_usage`,
    );
    const identity = result.rows[0];
    const expectedRole = decodeURIComponent(new URL(value).username);
    if (
      identity?.database_name !== expectedName ||
      identity.role_name !== expectedRole ||
      identity.database_name !== 'event_booking_test' ||
      identity.role_name !== 'event_booking_test_user' ||
      identity.database_create !== true ||
      identity.schema_create !== true ||
      identity.schema_usage !== true
    ) {
      throw new Error(
        'Connected PostgreSQL identity or migration permissions do not match the dedicated test configuration.',
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Connected PostgreSQL identity')) {
      throw error;
    }
    const errorCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : 'connection error';
    throw new Error(`TEST_DATABASE_URL preflight failed (${errorCode}); no migrations were run.`);
  } finally {
    if (connected) await client.end();
  }
}
