// Loads quizzes/*.json into D1 (idempotent upsert). Usage:
//   node seed-quizzes.mjs            → prints SQL to stdout
// Piped into wrangler d1 execute for local or prod.
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('./quizzes/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const esc = (s) => String(s).replace(/'/g, "''");
const now = 1784300000000;
const lines = [];
for (const f of files) {
  const q = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  const questions = esc(JSON.stringify(q.questions));
  lines.push(
    `INSERT INTO quizzes (quiz_id, unit_id, title, pass_pct, questions, created_at) ` +
    `VALUES ('${esc(q.quiz_id)}','${esc(q.unit_id)}','${esc(q.title)}',${q.pass_pct},'${questions}',${now}) ` +
    `ON CONFLICT(quiz_id) DO UPDATE SET unit_id=excluded.unit_id, title=excluded.title, pass_pct=excluded.pass_pct, questions=excluded.questions;`
  );
}
process.stdout.write(lines.join('\n') + '\n');
