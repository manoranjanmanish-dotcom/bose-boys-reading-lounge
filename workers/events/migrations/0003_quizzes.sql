-- P2/T3 · quiz engine
-- Quiz definitions live here so they are editable without a redeploy.
-- Correct answers are stored server-side and NEVER served to the client.
CREATE TABLE IF NOT EXISTS quizzes (
  quiz_id     TEXT PRIMARY KEY,
  unit_id     TEXT NOT NULL,
  title       TEXT NOT NULL,
  pass_pct    REAL NOT NULL DEFAULT 0.75,
  questions   TEXT NOT NULL,   -- JSON array: [{q, options[], answer, source}]
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quizzes_unit ON quizzes(unit_id);
INSERT INTO schema_meta (version) VALUES (3);
