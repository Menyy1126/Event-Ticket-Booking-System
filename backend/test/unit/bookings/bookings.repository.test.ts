import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BookingAlreadyCancelledError,
  BookingOwnerError,
  DatabaseError,
  EventAlreadyStartedError,
  InsufficientSeatsError,
  NotFoundError,
} from '../../../src/shared/errors';

const poolMocks = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
}));

vi.mock('../../../src/infrastructure/db/pool', () => ({
  default: { query: poolMocks.query, connect: poolMocks.connect },
}));

import {
  cancelBooking,
  createBooking,
  listBookingsForUser,
} from '../../../src/modules/bookings/bookings.repository';

const eventId = '52ba92ae-ab7f-4e7d-b690-8f17759bd5a7';
const userId = 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e';
const bookingId = '2ab0acee-dace-4b71-bf53-836b681aa4df';
const reservedEvent = {
  id: eventId,
  name: 'Winter Concert',
  venue: 'Delhi Hall',
  category: 'concert',
  starts_at_utc: new Date('2027-01-01T12:00:00.000Z'),
  ticket_price_inr: '1499.99',
  available_seats: 8,
};
const bookingRow = {
  id: bookingId,
  user_id: userId,
  event_id: eventId,
  ticket_count: 2,
  unit_price_inr: '1499.99',
  total_price_inr: '2999.98',
  status: 'confirmed',
  booked_at: new Date('2026-12-01T10:00:00.000Z'),
  cancelled_at: null,
  event_name: 'Winter Concert',
  event_venue: 'Delhi Hall',
  event_category: 'concert',
  event_starts_at_utc: reservedEvent.starts_at_utc,
  event_available_seats: 8,
};

beforeEach(() => {
  vi.resetAllMocks();
  poolMocks.clientQuery.mockResolvedValue({ rows: [] });
  poolMocks.connect.mockResolvedValue({
    query: poolMocks.clientQuery,
    release: poolMocks.release,
  });
});

describe('bookings repository', () => {
  it('reserves seats conditionally and snapshots the database event price in one transaction', async () => {
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [reservedEvent] })
      .mockResolvedValueOnce({ rows: [bookingRow] });

    const result = await createBooking(eventId, userId, 2);

    expect(result.unitPriceInr).toBe('1499.99');
    expect(result.totalPriceInr).toBe('2999.98');
    expect(result.event.availableSeats).toBe(8);
    expect(poolMocks.clientQuery.mock.calls[0]?.[0]).toBe('BEGIN');
    const [reserveSql, reserveValues] = poolMocks.clientQuery.mock.calls[1] as [string, unknown[]];
    expect(reserveSql).toContain('available_seats >= $2');
    expect(reserveSql).toContain('starts_at_utc > now()');
    expect(reserveValues).toEqual([eventId, 2]);
    const [insertSql, insertValues] = poolMocks.clientQuery.mock.calls[2] as [string, unknown[]];
    expect(insertSql).toContain('$4::numeric * $3');
    expect(insertValues).toEqual([userId, eventId, 2, '1499.99']);
    expect(poolMocks.clientQuery.mock.calls.at(-1)?.[0]).toBe('COMMIT');
    expect(poolMocks.release).toHaveBeenCalledOnce();
  });

  it.each([
    ['missing event', [], NotFoundError],
    [
      'started event',
      [{ id: eventId, event_is_upcoming: false, available_seats: 8 }],
      EventAlreadyStartedError,
    ],
    [
      'insufficient seats',
      [{ id: eventId, event_is_upcoming: true, available_seats: 1 }],
      InsufficientSeatsError,
    ],
  ])('rolls back and reports a %s when reservation fails', async (_label, state, ErrorType) => {
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: state });
    await expect(createBooking(eventId, userId, 2)).rejects.toBeInstanceOf(ErrorType);
    expect(poolMocks.clientQuery.mock.calls.map(([sql]) => sql)).toContain('ROLLBACK');
    expect(poolMocks.clientQuery.mock.calls.map(([sql]) => sql)).not.toContain('COMMIT');
  });

  it('rolls back the seat reservation and returns a safe error when booking insertion fails', async () => {
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [reservedEvent] })
      .mockRejectedValueOnce(new Error('sensitive constraint detail'));
    await expect(createBooking(eventId, userId, 2)).rejects.toBeInstanceOf(DatabaseError);
    expect(poolMocks.clientQuery.mock.calls.map(([sql]) => sql)).toContain('ROLLBACK');
    expect(poolMocks.clientQuery.mock.calls.map(([sql]) => sql)).not.toContain('COMMIT');
  });

  it('scopes booking history to the authenticated user and returns total count', async () => {
    poolMocks.query
      .mockResolvedValueOnce({ rows: [bookingRow] })
      .mockResolvedValueOnce({ rows: [{ total: '3' }] });
    const result = await listBookingsForUser(userId, 2, 1);
    expect(result.total).toBe(3);
    expect(result.bookings[0]?.totalPriceInr).toBe('2999.98');
    expect(poolMocks.query.mock.calls[0]?.[1]).toEqual([userId, 1, 1]);
    expect(poolMocks.query.mock.calls[0]?.[0]).toContain('WHERE b.user_id = $1');
    expect(poolMocks.query.mock.calls[1]?.[1]).toEqual([userId]);
  });

  it('cancels only a confirmed owned booking after checking the event start time under locks', async () => {
    const cancelledRow = {
      ...bookingRow,
      status: 'cancelled',
      cancelled_at: new Date('2026-12-02T10:00:00.000Z'),
      event_available_seats: 10,
    };
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ event_id: eventId }] })
      .mockResolvedValueOnce({ rows: [{ id: eventId, event_is_upcoming: true }] })
      .mockResolvedValueOnce({ rows: [{ ...bookingRow, event_id: eventId }] })
      .mockResolvedValueOnce({ rows: [cancelledRow] })
      .mockResolvedValueOnce({ rows: [{ available_seats: 10 }] });

    const result = await cancelBooking(bookingId, userId);
    expect(result.status).toBe('cancelled');
    expect(result.event.availableSeats).toBe(10);
    const queries = poolMocks.clientQuery.mock.calls.map(([sql]) => String(sql));
    expect(
      queries.findIndex((sql) => sql.includes('FROM events') && sql.includes('FOR UPDATE')),
    ).toBeLessThan(
      queries.findIndex((sql) => sql.includes('FROM bookings') && sql.includes('FOR UPDATE')),
    );
    expect(queries.some((sql) => sql.includes("WHERE id = $1 AND status = 'confirmed'"))).toBe(
      true,
    );
  });

  it('rejects a booking owned by another user without restoring seats', async () => {
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ event_id: eventId }] })
      .mockResolvedValueOnce({ rows: [{ id: eventId, event_is_upcoming: true }] })
      .mockResolvedValueOnce({
        rows: [{ ...bookingRow, user_id: 'e0e350dd-4103-4319-a37e-01b4cad200ed' }],
      });
    await expect(cancelBooking(bookingId, userId)).rejects.toBeInstanceOf(BookingOwnerError);
    expect(poolMocks.clientQuery.mock.calls.map(([sql]) => sql)).toContain('ROLLBACK');
    expect(
      poolMocks.clientQuery.mock.calls.some(([sql]) =>
        String(sql).includes('SET available_seats = available_seats +'),
      ),
    ).toBe(false);
  });

  it('rejects duplicate cancellation and cancellation after event start', async () => {
    poolMocks.clientQuery.mockReset();
    poolMocks.clientQuery.mockResolvedValue({ rows: [] });
    poolMocks.clientQuery.mockResolvedValueOnce({ rows: [] });
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [{ event_id: eventId }] })
      .mockResolvedValueOnce({ rows: [{ id: eventId, event_is_upcoming: true }] })
      .mockResolvedValueOnce({ rows: [{ ...bookingRow, status: 'cancelled' }] });
    await expect(cancelBooking(bookingId, userId)).rejects.toBeInstanceOf(
      BookingAlreadyCancelledError,
    );

    poolMocks.clientQuery.mockReset();
    poolMocks.clientQuery.mockResolvedValue({ rows: [] });
    poolMocks.clientQuery.mockResolvedValueOnce({ rows: [] });
    poolMocks.clientQuery
      .mockResolvedValueOnce({ rows: [{ event_id: eventId }] })
      .mockResolvedValueOnce({ rows: [{ id: eventId, event_is_upcoming: false }] })
      .mockResolvedValueOnce({ rows: [bookingRow] });
    await expect(cancelBooking(bookingId, userId)).rejects.toBeInstanceOf(EventAlreadyStartedError);
  });
});
