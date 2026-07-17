-- BOSE BOYS v-NEXT · P0 · D1 schema v1
-- Design law: events and ledger are APPEND-ONLY. Auditability is what brands pay for.

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,             -- ulid, minted at signup (P1)
  email       TEXT UNIQUE,
  display_name TEXT,
  created_at  INTEGER NOT NULL,             -- epoch ms
  status      TEXT NOT NULL DEFAULT 'active'
);

-- Anonymous pre-account identity. A device converts to a user at P1 signup.
CREATE TABLE IF NOT EXISTS devices (
  id          TEXT PRIMARY KEY,             -- client-minted uuid v4
  user_id     TEXT REFERENCES users(id),
  first_seen  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  ua_hash     TEXT
);

-- The spine: every funnel stage is a row here. Never UPDATE, never DELETE.
CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id   TEXT NOT NULL,
  user_id     TEXT,
  session_id  TEXT,
  type        TEXT NOT NULL CHECK (length(type) <= 32),
  unit_id     TEXT,                         -- content unit slug (episode, article, card)
  topic       TEXT,                         -- canon course / vertical tag
  value       REAL,                         -- progress fraction, seconds, score
  meta        TEXT,                         -- JSON, bounded by worker
  client_ts   INTEGER NOT NULL,
  server_ts   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_device_ts ON events(device_id, server_ts);
CREATE INDEX IF NOT EXISTS idx_events_type_ts   ON events(type, server_ts);
CREATE INDEX IF NOT EXISTS idx_events_unit      ON events(unit_id);

-- Points wallet (P3 consumes this; table exists from day one so P0 events can be replayed into it).
CREATE TABLE IF NOT EXISTS ledger_postings (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      TEXT NOT NULL,
  amount       INTEGER NOT NULL,            -- signed points
  reason       TEXT NOT NULL,               -- earn_read | earn_quiz | earn_challenge | convert_coupon | adjust
  ref_event_id INTEGER,
  ref          TEXT,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger_postings(user_id, created_at);

CREATE TABLE IF NOT EXISTS quiz_results (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT,
  device_id   TEXT NOT NULL,
  quiz_id     TEXT NOT NULL,
  unit_id     TEXT,
  score       REAL NOT NULL,
  duration_ms INTEGER,
  answers     TEXT,                         -- JSON
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_user ON quiz_results(user_id, created_at);
-- Anti-gaming v0: one scored attempt per device per quiz.
CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_once ON quiz_results(device_id, quiz_id);

CREATE TABLE IF NOT EXISTS schema_meta (version INTEGER NOT NULL);
INSERT INTO schema_meta (version) VALUES (1);
