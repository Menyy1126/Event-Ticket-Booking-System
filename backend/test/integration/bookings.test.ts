import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { runner } from 'node-pg-migrate';
import { verifyTestDatabaseIdentity } from '../fixtures/test-database';
import {
  BookingAlreadyCancelledError,
  DatabaseError,
  InsufficientSeatsError,
} from '../../src/shared/errors';
type BookingsRepository = typeof import('../../src/modules/bookings/bookings.repository');

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const migrationsDirectory = fileURLToPath(
  new URL('../../src/infrastructure/db/migrations/', import.meta.url),
);
let pool: Pool | undefined;
let bookingsRepository!: Pick<
  BookingsRepository,
  'cancelBooking' | 'createBooking' | 'listBookingsForUser'
>;
const fixtureUserIds = new Set<string>();
const fixtureEventIds = new Set<string>();

describe('PostgreSQL booking transactions', () => {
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
    bookingsRepository = await import('../../src/modules/bookings/bookings.repository');
  });

  afterEach(async () => {
    const database = testPool();
    const userIds = [...fixtureUserIds];
    const eventIds = [...fixtureEventIds];
    if (userIds.length || eventIds.length) {
      await database.query(
        'DELETE FROM bookings WHERE user_id = ANY($1::uuid[]) OR event_id = ANY($2::uuid[])',
        [userIds, eventIds],
      );
    }
    if (eventIds.length)
      await database.query('DELETE FROM events WHERE id = ANY($1::uuid[])', [eventIds]);
    if (userIds.length)
      await database.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
    fixtureUserIds.clear();
    fixtureEventIds.clear();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it('reserves no more than the last seat under simultaneous booking requests', async () => {
    const fixtures = await createFixtures(1);
    const attempts = await Promise.allSettled([
      bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 1),
      bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 1),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(attempts.filter((attempt) => attempt.status === 'rejected')).toHaveLength(1);
    const state = await testPool().query<{ available_seats: number; booking_count: string }>(
      `SELECT e.available_seats,
              (SELECT COUNT(*)::text FROM bookings b WHERE b.event_id = e.id) AS booking_count
       FROM events e WHERE e.id = $1`,
      [fixtures.eventId],
    );
    expect(state.rows[0]).toEqual({ available_seats: 0, booking_count: '1' });
  });

  it('prevents combined concurrent quantities from overselling capacity', async () => {
    const fixtures = await createFixtures(3);
    const attempts = await Promise.allSettled([
      bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 2),
      bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 2),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(attempts.find((attempt) => attempt.status === 'rejected')).toMatchObject({
      reason: expect.any(InsufficientSeatsError),
    });
    const event = await testPool().query<{ available_seats: number }>(
      'SELECT available_seats FROM events WHERE id = $1',
      [fixtures.eventId],
    );
    expect(event.rows[0]?.available_seats).toBe(1);
  });

  it('rolls seat reservation back if inserting the booking fails', async () => {
    const fixtures = await createFixtures(5);
    await expect(
      bookingsRepository.createBooking(fixtures.eventId, '00000000-0000-0000-0000-000000000001', 2),
    ).rejects.toBeInstanceOf(DatabaseError);
    const state = await testPool().query<{ available_seats: number; booking_count: string }>(
      `SELECT e.available_seats,
              (SELECT COUNT(*)::text FROM bookings b WHERE b.event_id = e.id) AS booking_count
       FROM events e WHERE e.id = $1`,
      [fixtures.eventId],
    );
    expect(state.rows[0]).toEqual({ available_seats: 5, booking_count: '0' });
  });

  it('isolates history by owner and preserves the booking price snapshot', async () => {
    const fixtures = await createFixtures(5);
    const otherUserId = await createUser();
    const first = await bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 1);
    await bookingsRepository.createBooking(fixtures.eventId, otherUserId, 1);
    await testPool().query('UPDATE events SET ticket_price_inr = 999.00 WHERE id = $1', [
      fixtures.eventId,
    ]);

    const history = await bookingsRepository.listBookingsForUser(fixtures.userId, 1, 20);
    expect(history.total).toBe(1);
    expect(history.bookings).toHaveLength(1);
    expect(history.bookings[0]?.id).toBe(first.id);
    expect(history.bookings[0]?.unitPriceInr).toBe('125.50');
    expect(history.bookings[0]?.totalPriceInr).toBe('125.50');
  });

  it('restores seats once when concurrent cancellation requests race', async () => {
    const fixtures = await createFixtures(5);
    const created = await bookingsRepository.createBooking(fixtures.eventId, fixtures.userId, 2);
    const attempts = await Promise.allSettled([
      bookingsRepository.cancelBooking(created.id, fixtures.userId),
      bookingsRepository.cancelBooking(created.id, fixtures.userId),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(attempts.find((attempt) => attempt.status === 'rejected')).toMatchObject({
      reason: expect.any(BookingAlreadyCancelledError),
    });
    const state = await testPool().query<{ available_seats: number; status: string }>(
      `SELECT e.available_seats, b.status
       FROM events e JOIN bookings b ON b.event_id = e.id WHERE e.id = $1`,
      [fixtures.eventId],
    );
    expect(state.rows[0]).toEqual({ available_seats: 5, status: 'cancelled' });
  });
});

async function createFixtures(
  availableSeats: number,
): Promise<{ userId: string; eventId: string }> {
  const userId = await createUser();
  const eventResult = await testPool().query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
     VALUES ($1, 'Booking Integration Event', 'Test Venue', 'concert', '2099-01-01T00:00:00Z', 125.50, $2)
     RETURNING id`,
    [`BOOKING-${randomUUID()}`, availableSeats],
  );
  const eventId = eventResult.rows[0]!.id;
  fixtureEventIds.add(eventId);
  return { userId, eventId };
}

async function createUser(): Promise<string> {
  const result = await testPool().query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ('Booking Test User', $1, 'test-only-hash') RETURNING id`,
    [`${randomUUID()}@booking.test`],
  );
  const id = result.rows[0]!.id;
  fixtureUserIds.add(id);
  return id;
}

function testPool(): Pool {
  if (!pool) throw new Error('The verified PostgreSQL test pool has not been initialized.');
  return pool;
}
