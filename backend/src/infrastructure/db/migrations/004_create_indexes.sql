-- Up Migration
-- Irreversible by design: index removal is deferred to a separate migration
-- so rollback cannot accidentally degrade production query performance.
CREATE INDEX IF NOT EXISTS idx_events_starts_at_utc
  ON events (starts_at_utc);

CREATE INDEX IF NOT EXISTS idx_events_category
  ON events (category);

CREATE INDEX IF NOT EXISTS idx_events_venue
  ON events (venue);

CREATE INDEX IF NOT EXISTS idx_events_ticket_price_inr
  ON events (ticket_price_inr);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id
  ON bookings (user_id);

CREATE INDEX IF NOT EXISTS idx_bookings_event_id
  ON bookings (event_id);

-- Down Migration
-- Refuse rollback so this version is not untracked while its indexes remain installed.
DO $$ BEGIN RAISE EXCEPTION 'Use a forward migration; index migration rollback is disabled.'; END; $$;
