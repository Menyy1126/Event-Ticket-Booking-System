import type { PoolClient, QueryResultRow } from 'pg';
import pool from '../../infrastructure/db/pool';
import { withTransaction } from '../../infrastructure/db/transaction';
import {
  AppError,
  BookingAlreadyCancelledError,
  BookingOwnerError,
  DatabaseError,
  EventAlreadyStartedError,
  InsufficientSeatsError,
  NotFoundError,
} from '../../shared/errors/index';
import { mapPgError } from '../../shared/errors/pg-error-map';
import type { Booking, BookingStatus } from './bookings.types';

interface BookingRow extends QueryResultRow {
  id: string;
  user_id: string;
  event_id: string;
  ticket_count: number;
  unit_price_inr: string;
  total_price_inr: string;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  event_name: string;
  event_venue: string;
  event_category?: Booking['event']['category'];
  event_starts_at_utc: Date;
  event_available_seats?: number;
}

interface ReservationRow extends QueryResultRow {
  id: string;
  name: string;
  venue: string;
  category: NonNullable<Booking['event']['category']>;
  starts_at_utc: Date;
  ticket_price_inr: string;
  available_seats: number;
}

interface BookingInsertRow extends QueryResultRow {
  id: string;
  user_id: string;
  event_id: string;
  ticket_count: number;
  unit_price_inr: string;
  total_price_inr: string;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
}

export async function createBooking(
  eventId: string,
  userId: string,
  tickets: number,
): Promise<Booking> {
  try {
    return await withTransaction(pool, async (client) => {
      const reservation = await client.query<ReservationRow>(
        `UPDATE events
         SET available_seats = available_seats - $2, updated_at = now()
         WHERE id = $1 AND starts_at_utc > now() AND available_seats >= $2
         RETURNING id, name, venue, category, starts_at_utc, ticket_price_inr, available_seats`,
        [eventId, tickets],
      );
      const event = reservation.rows[0];
      if (!event) return throwReservationError(client, eventId, tickets);

      const inserted = await client.query<BookingInsertRow>(
        `INSERT INTO bookings
           (user_id, event_id, ticket_count, unit_price_inr, total_price_inr, status)
         VALUES ($1, $2, $3, $4::numeric, ($4::numeric * $3::integer), 'confirmed')
         RETURNING id, user_id, event_id, ticket_count, unit_price_inr,
                   total_price_inr, status, booked_at, cancelled_at`,
        [userId, eventId, tickets, event.ticket_price_inr],
      );
      return toBooking(inserted.rows[0]!, {
        id: event.id,
        name: event.name,
        venue: event.venue,
        startsAtUtc: event.starts_at_utc,
        availableSeats: event.available_seats,
      });
    });
  } catch (error) {
    throwSafeDatabaseError(error);
  }
}

export async function listBookingsForUser(
  userId: string,
  page: number,
  limit: number,
): Promise<{ bookings: Booking[]; total: number }> {
  try {
    const offset = (page - 1) * limit;
    const [bookingResult, countResult] = await Promise.all([
      pool.query<BookingRow>(
        `SELECT b.id, b.user_id, b.event_id, b.ticket_count, b.unit_price_inr,
                b.total_price_inr, b.status, b.booked_at, b.cancelled_at,
                e.name AS event_name, e.venue AS event_venue, e.category AS event_category,
                e.starts_at_utc AS event_starts_at_utc
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.user_id = $1
         ORDER BY b.booked_at DESC, b.id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset],
      ),
      pool.query<{ total: string } & QueryResultRow>(
        'SELECT COUNT(*)::text AS total FROM bookings WHERE user_id = $1',
        [userId],
      ),
    ]);
    return {
      bookings: bookingResult.rows.map((row) => toBooking(row)),
      total: Number(countResult.rows[0]?.total ?? '0'),
    };
  } catch (error) {
    throwSafeDatabaseError(error);
  }
}

export async function cancelBooking(bookingId: string, userId: string): Promise<Booking> {
  try {
    return await withTransaction(pool, async (client) => {
      const reference = await client.query<{ event_id: string } & QueryResultRow>(
        'SELECT event_id FROM bookings WHERE id = $1',
        [bookingId],
      );
      const eventId = reference.rows[0]?.event_id;
      if (!eventId) throw new NotFoundError('Booking');

      const eventResult = await client.query<
        {
          id: string;
          name: string;
          venue: string;
          category: NonNullable<Booking['event']['category']>;
          starts_at_utc: Date;
          event_is_upcoming: boolean;
        } & QueryResultRow
      >(
        `SELECT id, name, venue, category, starts_at_utc,
                starts_at_utc > now() AS event_is_upcoming
         FROM events WHERE id = $1 FOR UPDATE`,
        [eventId],
      );
      const event = eventResult.rows[0];
      if (!event) throw new NotFoundError('Event');

      const bookingResult = await client.query<BookingInsertRow>(
        `SELECT id, user_id, event_id, ticket_count, unit_price_inr,
                total_price_inr, status, booked_at, cancelled_at
         FROM bookings WHERE id = $1 FOR UPDATE`,
        [bookingId],
      );
      const booking = bookingResult.rows[0];
      if (!booking) throw new NotFoundError('Booking');
      if (booking.user_id !== userId) throw new BookingOwnerError();
      if (booking.status !== 'confirmed') throw new BookingAlreadyCancelledError();
      if (!event.event_is_upcoming) throw new EventAlreadyStartedError();

      const cancelled = await client.query<BookingInsertRow>(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = now()
         WHERE id = $1 AND status = 'confirmed'
         RETURNING id, user_id, event_id, ticket_count, unit_price_inr,
                   total_price_inr, status, booked_at, cancelled_at`,
        [bookingId],
      );
      const updatedBooking = cancelled.rows[0];
      if (!updatedBooking) throw new BookingAlreadyCancelledError();

      const restored = await client.query<{ available_seats: number } & QueryResultRow>(
        `UPDATE events SET available_seats = available_seats + $2, updated_at = now()
         WHERE id = $1 RETURNING available_seats`,
        [eventId, updatedBooking.ticket_count],
      );
      const availableSeats = restored.rows[0]?.available_seats;
      if (availableSeats === undefined) throw new NotFoundError('Event');

      return toBooking(updatedBooking, {
        id: event.id,
        name: event.name,
        venue: event.venue,
        startsAtUtc: event.starts_at_utc,
        availableSeats,
      });
    });
  } catch (error) {
    throwSafeDatabaseError(error);
  }
}

async function throwReservationError(
  client: PoolClient,
  eventId: string,
  tickets: number,
): Promise<never> {
  const state = await client.query<
    {
      id: string;
      event_is_upcoming: boolean;
      available_seats: number;
    } & QueryResultRow
  >(
    `SELECT id, starts_at_utc > now() AS event_is_upcoming, available_seats
     FROM events WHERE id = $1`,
    [eventId],
  );
  const event = state.rows[0];
  if (!event) throw new NotFoundError('Event');
  if (!event.event_is_upcoming) throw new EventAlreadyStartedError();
  if (event.available_seats < tickets) throw new InsufficientSeatsError();
  throw new DatabaseError();
}

function toBooking(row: BookingInsertRow | BookingRow, event?: Booking['event']): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    ticketCount: row.ticket_count,
    unitPriceInr: row.unit_price_inr,
    totalPriceInr: row.total_price_inr,
    status: row.status,
    bookedAt: row.booked_at,
    cancelledAt: row.cancelled_at,
    event:
      event ??
      ({
        id: row.event_id,
        name: (row as BookingRow).event_name,
        venue: (row as BookingRow).event_venue,
        category: (row as BookingRow).event_category,
        startsAtUtc: (row as BookingRow).event_starts_at_utc,
        ...(typeof (row as BookingRow).event_available_seats === 'number'
          ? { availableSeats: (row as BookingRow).event_available_seats }
          : {}),
      } as Booking['event']),
  };
}

function throwSafeDatabaseError(error: unknown): never {
  if (error instanceof AppError) throw error;
  const mapped = mapPgError(error);
  if (mapped) throw mapped;
  throw new DatabaseError();
}
