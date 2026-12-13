import { beforeEach, describe, expect, it, vi } from 'vitest';

const poolMocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../../../src/infrastructure/db/pool', () => ({
  default: { query: poolMocks.query },
}));

import {
  createEvent,
  deleteEvent,
  addSeatsToEvent,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../../../src/modules/events/events.repository';
import { ConflictError, DatabaseError, DuplicateEventCodeError } from '../../../src/shared/errors';

const eventRow = {
  id: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
  event_code: 'CONCERT-001',
  name: 'Summer Rock Festival',
  venue: 'Mumbai Grounds',
  category: 'concert',
  starts_at_utc: new Date('2027-08-15T14:00:00.000Z'),
  ticket_price_inr: '1500.00',
  available_seats: 48,
  created_at: new Date('2026-07-01T09:00:00.000Z'),
  updated_at: new Date('2026-07-15T12:00:00.000Z'),
};

beforeEach(() => vi.resetAllMocks());

describe('events repository', () => {
  const mutation = {
    eventCode: 'CONCERT-001',
    name: 'Summer Rock Festival',
    venue: 'Mumbai Grounds',
    category: 'concert' as const,
    startsAtUtc: '2027-08-15T14:00:00.000Z',
    ticketPriceInr: '1500.00',
    availableSeats: 48,
  };

  it('creates an event with parameterized values', async () => {
    poolMocks.query.mockResolvedValueOnce({ rows: [eventRow] });
    const created = await createEvent(mutation);
    expect(created.id).toBe(eventRow.id);
    const [sql, values] = poolMocks.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('INSERT INTO events');
    expect(sql).toContain('RETURNING');
    expect(sql).not.toContain(mutation.eventCode);
    expect(values).toEqual([
      mutation.eventCode,
      mutation.name,
      mutation.venue,
      mutation.category,
      mutation.startsAtUtc,
      mutation.ticketPriceInr,
      mutation.availableSeats,
    ]);
  });

  it('maps duplicate event-code violations to a domain conflict', async () => {
    poolMocks.query.mockRejectedValueOnce(
      Object.assign(new Error('sensitive detail'), {
        code: '23505',
        constraint: 'events_event_code_unique',
      }),
    );
    await expect(createEvent(mutation)).rejects.toBeInstanceOf(DuplicateEventCodeError);
  });

  it('updates all documented fields and returns null when no row matches', async () => {
    poolMocks.query.mockResolvedValueOnce({ rows: [eventRow] });
    expect(await updateEvent(eventRow.id, mutation)).toMatchObject({ id: eventRow.id });
    const [sql, values] = poolMocks.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('updated_at = now()');
    expect(sql).not.toContain(mutation.name);
    expect(values).toEqual([
      mutation.eventCode,
      mutation.name,
      mutation.venue,
      mutation.category,
      mutation.startsAtUtc,
      mutation.ticketPriceInr,
      mutation.availableSeats,
      eventRow.id,
    ]);
    poolMocks.query.mockResolvedValueOnce({ rows: [] });
    expect(await updateEvent(eventRow.id, mutation)).toBeNull();
  });

  it('distinguishes deletion from a missing event', async () => {
    poolMocks.query.mockResolvedValueOnce({ rows: [{ id: eventRow.id }], rowCount: 1 });
    expect(await deleteEvent(eventRow.id)).toBe('deleted');
    expect(poolMocks.query.mock.calls[0]?.[1]).toEqual([eventRow.id]);
    poolMocks.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    expect(await deleteEvent(eventRow.id)).toBe('not-found');
  });

  it('adds seats atomically with parameterized values and returns null for a missing event', async () => {
    poolMocks.query.mockResolvedValueOnce({ rows: [{ ...eventRow, available_seats: 58 }] });

    const updated = await addSeatsToEvent(eventRow.id, 10);

    expect(updated?.availableSeats).toBe(58);
    const [sql, values] = poolMocks.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('available_seats = available_seats + $1');
    expect(sql).toContain('updated_at = now()');
    expect(sql).toContain('WHERE id = $2');
    expect(values).toEqual([10, eventRow.id]);
    poolMocks.query.mockResolvedValueOnce({ rows: [] });
    expect(await addSeatsToEvent(eventRow.id, 10)).toBeNull();
  });

  it('maps seat-addition database failures to a safe database error', async () => {
    poolMocks.query.mockRejectedValueOnce(new Error('secret database detail'));
    await expect(addSeatsToEvent(eventRow.id, 10)).rejects.toBeInstanceOf(DatabaseError);
  });

  it('maps booking foreign-key deletion failures to a safe conflict', async () => {
    poolMocks.query.mockRejectedValueOnce(
      Object.assign(new Error('sensitive detail'), {
        code: '23503',
        constraint: 'bookings_event_fk',
      }),
    );
    await expect(deleteEvent(eventRow.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('maps PostgreSQL RESTRICT violations for booking references to a safe conflict', async () => {
    poolMocks.query.mockRejectedValueOnce(
      Object.assign(new Error('sensitive restriction detail'), {
        code: '23001',
        constraint: 'bookings_event_fk',
      }),
    );
    await expect(deleteEvent(eventRow.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('wraps unexpected database failures without exposing driver details', async () => {
    poolMocks.query.mockRejectedValueOnce(new Error('secret database detail'));
    await expect(createEvent(mutation)).rejects.toBeInstanceOf(DatabaseError);
  });

  it('lists only upcoming events in start-time order with bounded pagination', async () => {
    poolMocks.query
      .mockResolvedValueOnce({ rows: [eventRow] })
      .mockResolvedValueOnce({ rows: [{ total: '1' }] });

    const result = await listUpcomingEvents(2, 10);

    expect(result).toEqual({
      events: [
        {
          id: eventRow.id,
          eventCode: eventRow.event_code,
          name: eventRow.name,
          venue: eventRow.venue,
          category: eventRow.category,
          startsAtUtc: eventRow.starts_at_utc,
          ticketPriceInr: eventRow.ticket_price_inr,
          availableSeats: eventRow.available_seats,
          createdAt: eventRow.created_at,
          updatedAt: eventRow.updated_at,
        },
      ],
      total: 1,
    });
    expect(poolMocks.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE starts_at_utc > NOW()'),
      [10, 10],
    );
    expect(poolMocks.query.mock.calls[0]?.[0]).toContain('ORDER BY starts_at_utc ASC');
    expect(poolMocks.query.mock.calls[1]?.[0]).toContain('COUNT(*)');
  });

  it('parameterizes search filters and applies them with upcoming-event pagination', async () => {
    const filters = {
      name: "Rock%' OR TRUE --",
      venue: 'Mumbai',
      category: 'concert' as const,
      dateFrom: '2027-08-01T00:00:00.000Z',
      dateTo: '2027-08-31T00:00:00.000Z',
      priceMin: '0.00',
      priceMax: '2000.00',
      page: 3,
      limit: 5,
    };
    poolMocks.query
      .mockResolvedValueOnce({ rows: [eventRow] })
      .mockResolvedValueOnce({ rows: [{ total: '11' }] });

    const result = await searchUpcomingEvents(filters);

    expect(result.total).toBe(11);
    const [listSql, listValues] = poolMocks.query.mock.calls[0] as [string, unknown[]];
    expect(listSql).toContain('starts_at_utc > NOW()');
    expect(listSql).toContain('name ILIKE $1');
    expect(listSql).toContain('venue ILIKE $2');
    expect(listSql).toContain('category = $3');
    expect(listSql).toContain('starts_at_utc >= $4');
    expect(listSql).toContain('starts_at_utc <= $5');
    expect(listSql).toContain('ticket_price_inr >= $6');
    expect(listSql).toContain('ticket_price_inr <= $7');
    expect(listSql).toContain('LIMIT $8 OFFSET $9');
    expect(listSql).not.toContain(filters.name);
    expect(listValues).toEqual([
      `%${filters.name}%`,
      '%Mumbai%',
      'concert',
      filters.dateFrom,
      filters.dateTo,
      '0.00',
      '2000.00',
      5,
      10,
    ]);
    expect(poolMocks.query.mock.calls[1]?.[1]).toEqual(listValues.slice(0, 7));
  });
});
