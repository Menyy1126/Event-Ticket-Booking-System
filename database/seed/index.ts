import argon2 from 'argon2';
import pool from '../../backend/src/infrastructure/db/pool';
import { config } from '../../backend/src/config/env';

interface SampleEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre';
  startsAtUtc: string;
  ticketPriceInr: string;
  availableSeats: number;
}

/** Seeds a local non-production administrator and sample events. */
export async function seedDatabase(): Promise<void> {
  assertSafeSeedTarget();
  const email = config.seedAdminEmail.trim().toLowerCase();
  const password = config.seedAdminPassword;
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required.');
  }
  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must contain at least 8 characters.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query('BEGIN');
    transactionOpen = true;
    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ('Event Booking Admin', $1, $2, 'admin')
       ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
           role = 'admin', updated_at = now()`,
      [email, passwordHash],
    );

    for (const event of sampleEvents()) {
      await client.query(
        `INSERT INTO events (event_code, name, venue, category, starts_at_utc,
                             ticket_price_inr, available_seats)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (event_code) DO UPDATE
         SET name = EXCLUDED.name, venue = EXCLUDED.venue, category = EXCLUDED.category,
             starts_at_utc = EXCLUDED.starts_at_utc,
             ticket_price_inr = EXCLUDED.ticket_price_inr,
             available_seats = EXCLUDED.available_seats, updated_at = now()
         WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id)`,
        [
          event.eventCode,
          event.name,
          event.venue,
          event.category,
          event.startsAtUtc,
          event.ticketPriceInr,
          event.availableSeats,
        ],
      );
    }
    await client.query('COMMIT');
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

function assertSafeSeedTarget(): void {
  if (config.nodeEnv === 'production') {
    throw new Error('Development seed cannot run in production.');
  }
  let databaseUrl: URL;
  try {
    databaseUrl = new URL(config.databaseUrl);
  } catch {
    throw new Error('Development seed requires a valid local PostgreSQL URL.');
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)) {
    throw new Error('Development seed is restricted to a local PostgreSQL database.');
  }
}

function sampleEvents(): SampleEvent[] {
  const now = Date.now();
  const makeStart = (daysFromNow: number): string =>
    new Date(now + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      eventCode: 'SAMPLE-MONSOON-JAZZ',
      name: 'Monsoon Jazz Night',
      venue: 'Mumbai Hall',
      category: 'concert',
      startsAtUtc: makeStart(14),
      ticketPriceInr: '1250.00',
      availableSeats: 8,
    },
    {
      eventCode: 'SAMPLE-TECH-SUMMIT',
      name: 'India Technology Summit',
      venue: 'Bengaluru Convention Centre',
      category: 'conference',
      startsAtUtc: makeStart(30),
      ticketPriceInr: '3200.00',
      availableSeats: 0,
    },
    {
      eventCode: 'SAMPLE-CRICKET-FINAL',
      name: 'Champions Cricket Final',
      venue: 'Ahmedabad Stadium',
      category: 'sports',
      startsAtUtc: makeStart(45),
      ticketPriceInr: '1800.00',
      availableSeats: 125,
    },
    {
      eventCode: 'SAMPLE-THEATRE-CLASSIC',
      name: 'A Midsummer Night’s Dream',
      venue: 'Delhi Playhouse',
      category: 'theatre',
      startsAtUtc: makeStart(60),
      ticketPriceInr: '950.00',
      availableSeats: 75,
    },
    {
      eventCode: 'SAMPLE-PAST-CONCERT',
      name: 'Last Season Symphony',
      venue: 'Chennai Arts Centre',
      category: 'concert',
      startsAtUtc: makeStart(-1),
      ticketPriceInr: '1100.00',
      availableSeats: 20,
    },
  ];
}
