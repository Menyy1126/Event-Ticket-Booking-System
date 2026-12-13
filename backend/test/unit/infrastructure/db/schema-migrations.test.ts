import { describe, expect, it } from 'vitest';
import { readFile, readdir } from 'node:fs/promises';

const migrationsDirectory = new URL(
  '../../../../src/infrastructure/db/migrations/',
  import.meta.url,
);

describe('versioned database migrations', () => {
  it('contains the documented migrations in application order', async () => {
    const files = (await readdir(migrationsDirectory))
      .filter((file) => file.endsWith('.sql'))
      .sort();

    expect(files).toEqual([
      '001_create_users.sql',
      '002_create_events.sql',
      '003_create_bookings.sql',
      '004_create_indexes.sql',
    ]);
  });

  it('defines only the documented tables and constraints', async () => {
    const migrationNames = [
      '001_create_users.sql',
      '002_create_events.sql',
      '003_create_bookings.sql',
    ];
    const contents = await Promise.all(
      migrationNames.map((name) => readFile(new URL(name, migrationsDirectory), 'utf8')),
    );
    const schema = contents.join('\n');

    expect(schema.match(/CREATE TABLE IF NOT EXISTS/g)).toHaveLength(3);
    expect(schema).toContain('users_email_unique');
    expect(schema).toContain('users_role_check');
    expect(schema).toContain('events_event_code_unique');
    expect(schema).toContain('events_ticket_price_non_neg');
    expect(schema).toContain('events_available_seats_non_neg');
    expect(schema).toContain('bookings_user_fk');
    expect(schema).toContain('bookings_event_fk');
    expect(schema).toContain('bookings_ticket_count_min');
    expect(schema).toContain('bookings_unit_price_non_neg');
    expect(schema).toContain('bookings_total_price_non_neg');
    expect(schema).toContain('bookings_status_check');
    expect(schema).toContain('bookings_cancelled_at_requires_status');
    expect(schema).not.toContain('ON DELETE CASCADE');
  });

  it('creates each documented explicit index idempotently', async () => {
    const indexMigration = await readFile(
      new URL('004_create_indexes.sql', migrationsDirectory),
      'utf8',
    );
    const indexNames = [
      'idx_events_starts_at_utc',
      'idx_events_category',
      'idx_events_venue',
      'idx_events_ticket_price_inr',
      'idx_bookings_user_id',
      'idx_bookings_event_id',
    ];

    expect(indexMigration.match(/CREATE INDEX IF NOT EXISTS/g)).toHaveLength(indexNames.length);
    for (const indexName of indexNames) expect(indexMigration).toContain(indexName);
  });

  it('refuses rollback instead of deleting persisted schema data', async () => {
    const migrationNames = [
      '001_create_users.sql',
      '002_create_events.sql',
      '003_create_bookings.sql',
      '004_create_indexes.sql',
    ];
    const contents = await Promise.all(
      migrationNames.map((name) => readFile(new URL(name, migrationsDirectory), 'utf8')),
    );

    for (const migration of contents) {
      expect(migration).toContain('-- Down Migration');
      expect(migration).toContain('RAISE EXCEPTION');
    }
  });
});
