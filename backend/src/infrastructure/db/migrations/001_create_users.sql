-- Up Migration
-- Irreversible by design: dropping this table would destroy account data.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(320) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'))
);

-- Down Migration
-- Refuse rollback rather than delete persisted accounts.
DO $$ BEGIN RAISE EXCEPTION 'Use a forward migration; users schema rollback is disabled.'; END; $$;
