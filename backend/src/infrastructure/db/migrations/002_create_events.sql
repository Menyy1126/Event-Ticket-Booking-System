-- Up Migration
-- Irreversible by design: dropping this table would invalidate booking history.
-- category stays unconstrained per DATABASE.md §§3.2 and 8.2; the proposed four-value
-- category check in §19.7 is an open question and is not part of the approved table definition.
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  venue VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  starts_at_utc TIMESTAMPTZ NOT NULL,
  ticket_price_inr NUMERIC(12,2) NOT NULL,
  available_seats INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT events_event_code_unique UNIQUE (event_code),
  CONSTRAINT events_ticket_price_non_neg CHECK (ticket_price_inr >= 0),
  CONSTRAINT events_available_seats_non_neg CHECK (available_seats >= 0)
);

-- Down Migration
-- Refuse rollback rather than delete events referenced by booking history.
DO $$ BEGIN RAISE EXCEPTION 'Use a forward migration; events schema rollback is disabled.'; END; $$;
