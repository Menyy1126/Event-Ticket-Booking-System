-- Up Migration
-- Irreversible by design: dropping this table would destroy booking history.
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  event_id UUID NOT NULL,
  ticket_count INTEGER NOT NULL,
  unit_price_inr NUMERIC(12,2) NOT NULL,
  total_price_inr NUMERIC(12,2) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'confirmed',
  booked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at TIMESTAMPTZ,
  CONSTRAINT bookings_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT bookings_event_fk FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE RESTRICT,
  CONSTRAINT bookings_ticket_count_min CHECK (ticket_count >= 1),
  CONSTRAINT bookings_unit_price_non_neg CHECK (unit_price_inr >= 0),
  CONSTRAINT bookings_total_price_non_neg CHECK (total_price_inr >= 0),
  CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled')),
  CONSTRAINT bookings_cancelled_at_requires_status
    CHECK (cancelled_at IS NULL OR status = 'cancelled')
);

-- Down Migration
-- Refuse rollback rather than delete persistent booking records.
DO $$ BEGIN RAISE EXCEPTION 'Use a forward migration; bookings schema rollback is disabled.'; END; $$;
