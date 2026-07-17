-- P1 · accounts: sessions + email verification flag
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
INSERT INTO schema_meta (version) VALUES (2);
