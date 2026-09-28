-- PullUp schema. Requires PostGIS (enabled on Cloud SQL via CREATE EXTENSION).
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            TEXT PRIMARY KEY,               -- Identity Platform UID
  display_name  TEXT NOT NULL,
  campus_domain TEXT,                           -- e.g. "school.edu" once .edu is verified
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hangouts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  description TEXT CHECK (char_length(description) <= 500),
  place_name  TEXT NOT NULL,
  location    GEOGRAPHY(Point, 4326) NOT NULL,
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  max_spots   INT CHECK (max_spots > 0),        -- NULL = unlimited
  visibility  TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'campus')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Near me" queries hit this spatial index; ends_at keeps expired hangouts out cheaply.
CREATE INDEX hangouts_location_idx ON hangouts USING GIST (location);
CREATE INDEX hangouts_ends_at_idx ON hangouts (ends_at);

CREATE TABLE attendees (
  hangout_id UUID NOT NULL REFERENCES hangouts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (hangout_id, user_id)
);

CREATE TABLE blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE reports (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hangout_id  UUID REFERENCES hangouts(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE device_tokens (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token   TEXT PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android'))
);
