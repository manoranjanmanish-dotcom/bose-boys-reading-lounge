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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(env, request) });
    }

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
