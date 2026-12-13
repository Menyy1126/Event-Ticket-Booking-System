import type { QueryResultRow } from 'pg';
import pool from '../../infrastructure/db/pool';
import { ConflictError, DatabaseError } from '../../shared/errors/index';
import { mapPgError } from '../../shared/errors/pg-error-map';
import type { Event, EventMutationInput, EventSearchQuery } from './events.types';

interface EventRow extends QueryResultRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: Event['category'];
  starts_at_utc: Date;
  ticket_price_inr: string;
  available_seats: number;
  created_at: Date;
  updated_at: Date;
}

interface CountRow extends QueryResultRow {
  total: string;
}

function toEvent(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAtUtc: row.starts_at_utc,
    ticketPriceInr: row.ticket_price_inr,
    availableSeats: row.available_seats,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toEvents(rows: EventRow[]): Event[] {
  return rows.map(toEvent);
}

function offsetFor(page: number, limit: number): number {
  return (page - 1) * limit;
}

export async function listUpcomingEvents(
  page: number,
  limit: number,
): Promise<{ events: Event[]; total: number }> {
  const offset = offsetFor(page, limit);
  const [eventsResult, countResult] = await Promise.all([
    pool.query<EventRow>(
      `SELECT id, event_code, name, venue, category, starts_at_utc,
              ticket_price_inr, available_seats, created_at, updated_at
       FROM events
       WHERE starts_at_utc > NOW()
       ORDER BY starts_at_utc ASC
       LIMIT $1 OFFSET $2`,
      [limit, offset],
    ),
    pool.query<CountRow>('SELECT COUNT(*)::text AS total FROM events WHERE starts_at_utc > NOW()'),
  ]);

  return { events: toEvents(eventsResult.rows), total: Number(countResult.rows[0]?.total ?? '0') };
}

export async function searchUpcomingEvents(
  filters: EventSearchQuery,
): Promise<{ events: Event[]; total: number }> {
  const conditions = ['starts_at_utc > NOW()'];
  const values: (string | number)[] = [];
  addFilter(conditions, values, 'name ILIKE', filters.name, (value) => `%${value}%`);
  addFilter(conditions, values, 'venue ILIKE', filters.venue, (value) => `%${value}%`);
  addFilter(conditions, values, 'category =', filters.category);
  addFilter(conditions, values, 'starts_at_utc >=', filters.dateFrom);
  addFilter(conditions, values, 'starts_at_utc <=', filters.dateTo);
  addFilter(conditions, values, 'ticket_price_inr >=', filters.priceMin);
  addFilter(conditions, values, 'ticket_price_inr <=', filters.priceMax);

  const whereClause = conditions.join(' AND ');
  const listValues = [...values, filters.limit, offsetFor(filters.page, filters.limit)];
  const [eventsResult, countResult] = await Promise.all([
    pool.query<EventRow>(
      `SELECT id, event_code, name, venue, category, starts_at_utc,
              ticket_price_inr, available_seats, created_at, updated_at
       FROM events
       WHERE ${whereClause}
       ORDER BY starts_at_utc ASC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      listValues,
    ),
    pool.query<CountRow>(`SELECT COUNT(*)::text AS total FROM events WHERE ${whereClause}`, values),
  ]);

  return { events: toEvents(eventsResult.rows), total: Number(countResult.rows[0]?.total ?? '0') };
}

function addFilter(
  conditions: string[],
  values: (string | number)[],
  expression: string,
  value: string | undefined,
  transform: (input: string) => string = (input) => input,
): void {
  if (value === undefined) return;
  values.push(transform(value));
  conditions.push(`${expression} $${values.length}`);
}

export async function findEventById(id: string): Promise<Event | null> {
  const result = await pool.query<EventRow>(
    `SELECT id, event_code, name, venue, category, starts_at_utc,
            ticket_price_inr, available_seats, created_at, updated_at
     FROM events
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  const row = result.rows[0];
  return row ? toEvent(row) : null;
}

export async function createEvent(input: EventMutationInput): Promise<Event> {
  try {
    const result = await pool.query<EventRow>(
      `INSERT INTO events (event_code, name, venue, category, starts_at_utc,
                           ticket_price_inr, available_seats)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, event_code, name, venue, category, starts_at_utc,
                 ticket_price_inr, available_seats, created_at, updated_at`,
      [
        input.eventCode,
        input.name,
        input.venue,
        input.category,
        input.startsAtUtc,
        input.ticketPriceInr,
        input.availableSeats,
      ],
    );
    return toEvent(result.rows[0]!);
  } catch (error) {
    throwWriteError(error);
  }
}

export async function updateEvent(id: string, input: EventMutationInput): Promise<Event | null> {
  try {
    const result = await pool.query<EventRow>(
      `UPDATE events
       SET event_code = $1, name = $2, venue = $3, category = $4, starts_at_utc = $5,
           ticket_price_inr = $6, available_seats = $7, updated_at = now()
       WHERE id = $8
       RETURNING id, event_code, name, venue, category, starts_at_utc,
                 ticket_price_inr, available_seats, created_at, updated_at`,
      [
        input.eventCode,
        input.name,
        input.venue,
        input.category,
        input.startsAtUtc,
        input.ticketPriceInr,
        input.availableSeats,
        id,
      ],
    );
    const row = result.rows[0];
    return row ? toEvent(row) : null;
  } catch (error) {
    throwWriteError(error);
  }
}

export async function addSeatsToEvent(id: string, seats: number): Promise<Event | null> {
  try {
    const result = await pool.query<EventRow>(
      `UPDATE events
       SET available_seats = available_seats + $1, updated_at = now()
       WHERE id = $2
       RETURNING id, event_code, name, venue, category, starts_at_utc,
                 ticket_price_inr, available_seats, created_at, updated_at`,
      [seats, id],
    );
    const row = result.rows[0];
    return row ? toEvent(row) : null;
  } catch (error) {
    throwWriteError(error);
  }
}

export async function deleteEvent(id: string): Promise<'deleted' | 'not-found'> {
  try {
    const result = await pool.query<{ id: string } & QueryResultRow>(
      'DELETE FROM events WHERE id = $1 RETURNING id',
      [id],
    );
    return result.rowCount ? 'deleted' : 'not-found';
  } catch (error) {
    throwWriteError(error);
  }
}

function throwWriteError(error: unknown): never {
  const mapped = mapPgError(error);
  if (mapped) throw mapped;
  const pgError = error as { code?: string; constraint?: string };
  if (
    (pgError.code === '23503' || pgError.code === '23001') &&
    pgError.constraint === 'bookings_event_fk'
  ) {
    throw new ConflictError('This event cannot be deleted while bookings reference it.');
  }
  throw new DatabaseError();
}
