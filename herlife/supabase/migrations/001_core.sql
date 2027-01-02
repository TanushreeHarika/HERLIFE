-- ============================================================
-- HERLIFE — Migration 001: Core tables
-- ============================================================
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── profiles ──────────────────────────────────────────────
CREATE TABLE profiles (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id          UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_name   TEXT NOT NULL DEFAULT '',
  date_of_birth    DATE,
  -- Kept as a nullable compatibility column. Age is date-dependent and must
  -- not be stored as a generated value because AGE(...), with its implicit
  -- current-date dependency, is not immutable.
  age              INT,
  pronouns         TEXT,
  country          TEXT,
  timezone         TEXT NOT NULL DEFAULT 'UTC',
  avatar_url       TEXT,
  is_guest         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── user_modules ──────────────────────────────────────────
CREATE TABLE user_modules (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  module_name TEXT NOT NULL CHECK (module_name IN (
    'period-tracking','pregnancy','postpartum','menopause',
    'personal-safety','wellness','notes')),
  is_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  settings    JSONB DEFAULT '{}',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, module_name)
);

-- ── user_settings ─────────────────────────────────────────
CREATE TABLE user_settings (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  theme              TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark')),
  notification_prefs JSONB DEFAULT '{}',
  reduced_motion     BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── user_consents ─────────────────────────────────────────
CREATE TABLE user_consents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  granted      BOOLEAN NOT NULL,
  granted_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_hash      TEXT  -- store hashed IP for audit only
);

-- ── push_subscriptions ────────────────────────────────────
CREATE TABLE push_subscriptions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

-- ── Indexes ───────────────────────────────────────────────
CREATE INDEX idx_user_modules_user ON user_modules(user_id);
CREATE INDEX idx_push_subs_user    ON push_subscriptions(user_id);

-- ── Updated-at trigger ────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

CREATE TRIGGER trg_profiles_updated   BEFORE UPDATE ON profiles       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_modules_updated    BEFORE UPDATE ON user_modules    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_settings_updated   BEFORE UPDATE ON user_settings   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Calculate age at read time so it cannot become stale. Consumers that need
-- an age should use this view instead of the compatibility column above.
CREATE VIEW profiles_with_age
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.auth_id,
  p.preferred_name,
  p.date_of_birth,
  CASE WHEN p.date_of_birth IS NOT NULL
       THEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INT
       ELSE NULL
  END AS age,
  p.pronouns,
  p.country,
  p.timezone,
  p.avatar_url,
  p.is_guest,
  p.created_at,
  p.updated_at
FROM profiles AS p;

-- ── Row Level Security ────────────────────────────────────
ALTER TABLE profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_modules      ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings     ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents     ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- profiles: users see only their own row
CREATE POLICY "profiles_self" ON profiles
  FOR ALL USING (auth.uid() = auth_id);

-- user_modules: linked via profile
CREATE POLICY "modules_self" ON user_modules
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE auth_id = auth.uid()));

-- user_settings
CREATE POLICY "settings_self" ON user_settings
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE auth_id = auth.uid()));

-- user_consents
CREATE POLICY "consents_self" ON user_consents
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE auth_id = auth.uid()));

-- push_subscriptions
CREATE POLICY "push_subs_self" ON push_subscriptions
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE auth_id = auth.uid()));
