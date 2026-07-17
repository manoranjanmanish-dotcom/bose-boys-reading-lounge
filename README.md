# Bose Boys — Reading Lounge (v-next)

The reading lounge and its commerce layer. Astro + Sanity + Cloudflare (Pages / Workers / D1).

## Layout
- `workers/events/` — P0 events API (deployed: bose-boys-events, bound to D1 `bose-boys-ledger`)
  - `src/index.js` — beacon ingestion, validation, CORS
  - `migrations/0001_init.sql` — schema v1 (users, devices, events, ledger_postings, quiz_results)
- `site/components/ReadingBeacon.astro` — reading instrumentation island (time, scroll, completion)

## Deploy (workers)
```
cd workers/events && npx wrangler deploy
```
Phases: P0 instrumentation → P1 accounts → P2 quizzes → P3 wallet → P4 challenges → P5 campaign engine.
