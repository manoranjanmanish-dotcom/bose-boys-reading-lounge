/**
 * BOSE BOYS v-NEXT · P0 · Events API
 * Ingests reading-funnel beacons into D1. Append-only. CORS-guarded.
 *
 * Routes:
 *   GET  /api/health          → { ok, ts, schema }
 *   POST /api/events          → batch beacon ingestion
 *
 * Env bindings: DB (D1), ALLOWED_ORIGIN (var, e.g. https://boseboys.example)
 */

const EVENT_TYPES = new Set([
  'page_view',
  'read_progress',   // value = furthest scroll fraction 0..1
  'read_time',       // value = engaged seconds this flush (visibility-aware)
  'read_complete',   // value = 1
  'quiz_start',
  'quiz_complete',   // value = score 0..1  (scored server-side in P2; client value advisory)
  'task_complete',
  'unlock',
  'redeem_verified',
]);

const MAX_BATCH = 25;
const MAX_META_BYTES = 2048;
const CLOCK_SKEW_MS = 48 * 3600 * 1000; // client_ts sanity window

function cors(env, request, extra = {}) {
  // sendBeacon is credentialed: a wildcard ACAO fails the check, so echo the
  // caller's origin when policy is open, pin it when ALLOWED_ORIGIN is set.
  const origin = request.headers.get('Origin');
  const allowed = env.ALLOWED_ORIGIN || '*';
  const acao = allowed === '*' ? origin || '*' : allowed;
  return {
    'Access-Control-Allow-Origin': acao,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    ...extra,
  };
}

function json(env, request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: cors(env, request, { "content-type": "application/json" }),
  });
}

function bad(env, request, msg) {
  return json(env, request, { ok: false, error: msg }, 400);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateBeacon(body, now) {
  if (!body || typeof body !== 'object') return 'body must be a JSON object';
  if (typeof body.device_id !== 'string' || !UUID_RE.test(body.device_id)) return 'device_id must be a uuid';
  if (body.session_id != null && typeof body.session_id !== 'string') return 'session_id must be a string';
  if (!Array.isArray(body.events) || body.events.length === 0) return 'events must be a non-empty array';
  if (body.events.length > MAX_BATCH) return `max ${MAX_BATCH} events per batch`;
  for (const [i, e] of body.events.entries()) {
    if (!e || typeof e !== 'object') return `events[${i}] must be an object`;
    if (!EVENT_TYPES.has(e.type)) return `events[${i}].type unknown`;
    if (typeof e.ts !== 'number' || Math.abs(now - e.ts) > CLOCK_SKEW_MS) return `events[${i}].ts outside sanity window`;
    if (e.value != null && (typeof e.value !== 'number' || !isFinite(e.value))) return `events[${i}].value must be a finite number`;
    if (e.unit_id != null && (typeof e.unit_id !== 'string' || e.unit_id.length > 128)) return `events[${i}].unit_id invalid`;
    if (e.topic != null && (typeof e.topic !== 'string' || e.topic.length > 64)) return `events[${i}].topic invalid`;
    if (e.meta != null) {
      const s = JSON.stringify(e.meta);
      if (s.length > MAX_META_BYTES) return `events[${i}].meta too large`;
    }
  }
  return null;
}

async function ingest(env, body, now) {
  const stmts = [];
  const dev = env.DB.prepare(
    `INSERT INTO devices (id, first_seen, last_seen) VALUES (?1, ?2, ?2)
     ON CONFLICT(id) DO UPDATE SET last_seen = ?2`
  ).bind(body.device_id, now);
  stmts.push(dev);

  const ins = env.DB.prepare(
    `INSERT INTO events (device_id, user_id, session_id, type, unit_id, topic, value, meta, client_ts, server_ts)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
  );
  for (const e of body.events) {
    stmts.push(
      ins.bind(
        body.device_id,
        body.user_id ?? null,
        body.session_id ?? null,
        e.type,
        e.unit_id ?? null,
        e.topic ?? null,
        e.value ?? null,
        e.meta != null ? JSON.stringify(e.meta) : null,
        Math.round(e.ts),
        now
      )
    );
  }
  await env.DB.batch(stmts);
  return body.events.length;
}

// ——— P1 · accounts ———

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SESSION_TTL_MS = 90 * 24 * 3600 * 1000;

function mintToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function sessionUser(env, request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token || token.length !== 64) return null;
  const row = await env.DB.prepare(
    `SELECT s.token, s.expires_at, u.id, u.display_name, u.email, u.email_verified, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?1 AND s.expires_at > ?2`
  ).bind(token, Date.now()).first();
  return row || null;
}

async function register(env, request) {
  let body;
  try { body = await request.json(); } catch (_) { return bad(env, request, 'invalid JSON'); }
  const { device_id, display_name, email } = body || {};
  if (typeof device_id !== 'string' || !UUID_RE.test(device_id)) return bad(env, request, 'device_id must be a uuid');
  if (typeof display_name !== 'string' || display_name.trim().length < 2 || display_name.trim().length > 40)
    return bad(env, request, 'display_name must be 2-40 characters');
  if (email != null && (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254))
    return bad(env, request, 'email invalid');
  const now = Date.now();
  const name = display_name.trim();

  // device already claimed → log back into that account
  const dev = await env.DB.prepare('SELECT user_id FROM devices WHERE id = ?1').bind(device_id).first();
  let userId = dev && dev.user_id;

  if (!userId) {
    if (email) {
      const dupe = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
      if (dupe) {
        // same email, new device → attach device to the existing account
        userId = dupe.id;
      }
    }
    if (!userId) {
      userId = crypto.randomUUID();
      await env.DB.prepare(
        'INSERT INTO users (id, email, display_name, created_at) VALUES (?1, ?2, ?3, ?4)'
      ).bind(userId, email || null, name, now).run();
    }
    await env.DB.prepare(
      `INSERT INTO devices (id, user_id, first_seen, last_seen) VALUES (?1, ?2, ?3, ?3)
       ON CONFLICT(id) DO UPDATE SET user_id = ?2, last_seen = ?3`
    ).bind(device_id, userId, now).run();
  }

  const token = mintToken();
  await env.DB.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)'
  ).bind(token, userId, now, now + SESSION_TTL_MS).run();

  const user = await env.DB.prepare(
    'SELECT id, display_name, email, email_verified, created_at FROM users WHERE id = ?1'
  ).bind(userId).first();
  return json(env, request, { ok: true, token, user });
}

async function me(env, request) {
  const s = await sessionUser(env, request);
  if (!s) return json(env, request, { ok: false, error: 'unauthorized' }, 401);
  const stats = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN type='read_time' THEN value END), 0) AS reading_seconds,
       COUNT(DISTINCT CASE WHEN type='read_complete' THEN unit_id END) AS units_completed,
       COUNT(DISTINCT date(server_ts/1000, 'unixepoch')) AS active_days
     FROM events
     WHERE device_id IN (SELECT id FROM devices WHERE user_id = ?1) OR user_id = ?1`
  ).bind(s.id).first();
  return json(env, request, {
    ok: true,
    user: { id: s.id, display_name: s.display_name, email: s.email, email_verified: s.email_verified, created_at: s.created_at },
    stats,
  });
}

async function logout(env, request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(token).run();
  return json(env, request, { ok: true });
}

// ——— P2/T3 · quizzes ———

// Serve a quiz WITHOUT the correct answers or the source notes.
async function serveQuiz(env, request, quizId) {
  const row = await env.DB.prepare(
    'SELECT quiz_id, unit_id, title, pass_pct, questions FROM quizzes WHERE quiz_id = ?1'
  ).bind(quizId).first();
  if (!row) return json(env, request, { ok: false, error: 'quiz_not_found' }, 404);
  let questions;
  try { questions = JSON.parse(row.questions); } catch (_) { return json(env, request, { ok: false, error: 'quiz_corrupt' }, 500); }
  const safe = questions.map((q, i) => ({ i, q: q.q, options: q.options }));
  return json(env, request, {
    ok: true,
    quiz: { quiz_id: row.quiz_id, unit_id: row.unit_id, title: row.title, pass_pct: row.pass_pct, questions: safe },
  });
}

async function submitQuiz(env, request) {
  let body;
  try { body = await request.json(); } catch (_) { return bad(env, request, 'invalid JSON'); }
  const { device_id, quiz_id, answers } = body || {};
  if (typeof device_id !== 'string' || !UUID_RE.test(device_id)) return bad(env, request, 'device_id must be a uuid');
  if (typeof quiz_id !== 'string' || quiz_id.length > 64) return bad(env, request, 'quiz_id invalid');
  if (!Array.isArray(answers) || answers.length > 50) return bad(env, request, 'answers must be an array');

  const row = await env.DB.prepare(
    'SELECT quiz_id, unit_id, title, pass_pct, questions FROM quizzes WHERE quiz_id = ?1'
  ).bind(quiz_id).first();
  if (!row) return json(env, request, { ok: false, error: 'quiz_not_found' }, 404);
  const questions = JSON.parse(row.questions);

  // One scored attempt per device. If already attempted, return the stored result.
  const prior = await env.DB.prepare(
    'SELECT score, answers, created_at FROM quiz_results WHERE device_id = ?1 AND quiz_id = ?2'
  ).bind(device_id, quiz_id).first();
  if (prior) {
    return json(env, request, {
      ok: true, already_attempted: true,
      score: prior.score, passed: prior.score >= row.pass_pct,
      review: questions.map((q, i) => ({ i, correct: q.answer, source: q.source })),
    });
  }

  // Server-side scoring — the client never held the answer key.
  let correct = 0;
  const perQ = questions.map((q, i) => {
    const picked = answers[i];
    const ok = picked === q.answer;
    if (ok) correct++;
    return { i, picked: picked ?? null, correct: q.answer, right: ok, source: q.source };
  });
  const score = questions.length ? correct / questions.length : 0;
  const passed = score >= row.pass_pct;
  const now = Date.now();

  // resolve user (if the device is signed in) so quiz stats attach to the account
  const dev = await env.DB.prepare('SELECT user_id FROM devices WHERE id = ?1').bind(device_id).first();
  const userId = (dev && dev.user_id) || null;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO quiz_results (user_id, device_id, quiz_id, unit_id, score, duration_ms, answers, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
    ).bind(userId, device_id, quiz_id, row.unit_id, score, null, JSON.stringify(answers), now),
    // funnel event so quiz completion feeds the Intent Score
    env.DB.prepare(
      `INSERT INTO events (device_id, user_id, session_id, type, unit_id, topic, value, meta, client_ts, server_ts)
       VALUES (?1, ?2, NULL, 'quiz_complete', ?3, NULL, ?4, ?5, ?6, ?6)`
    ).bind(device_id, userId, row.unit_id, score, JSON.stringify({ quiz_id }), now),
  ]);

  return json(env, request, {
    ok: true, already_attempted: false,
    score, correct_count: correct, total: questions.length, passed,
    review: perQ,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(env, request) });
    }

    if (request.method === 'POST' && url.pathname === '/api/auth/register') return register(env, request);
    if (request.method === 'GET' && url.pathname === '/api/me') return me(env, request);
    if (request.method === 'POST' && url.pathname === '/api/auth/logout') return logout(env, request);

    if (request.method === 'GET' && url.pathname.startsWith('/api/quiz/')) {
      const quizId = decodeURIComponent(url.pathname.slice('/api/quiz/'.length));
      if (quizId && quizId !== 'submit') return serveQuiz(env, request, quizId);
    }
    if (request.method === 'POST' && url.pathname === '/api/quiz/submit') return submitQuiz(env, request);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      let schema = null;
      try {
        const r = await env.DB.prepare('SELECT MAX(version) AS v FROM schema_meta').first();
        schema = r ? r.v : null;
      } catch (_) { /* schema not applied yet */ }
      return json(env, request, { ok: true, ts: Date.now(), schema });
    }

    if (request.method === 'POST' && url.pathname === '/api/events') {
      let body;
      try {
        body = await request.json();
      } catch (_) {
        return bad(env, request, 'invalid JSON');
      }
      const now = Date.now();
      const err = validateBeacon(body, now);
      if (err) return bad(env, request, err);
      try {
        const n = await ingest(env, body, now);
        return json(env, request, { ok: true, ingested: n });
      } catch (e) {
        return json(env, request, { ok: false, error: 'ingest_failed' }, 500);
      }
    }

    return json(env, request, { ok: false, error: 'not_found' }, 404);
  },
};
