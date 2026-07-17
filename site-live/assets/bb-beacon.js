/* BOSE BOYS · reading beacon · additive, invisible, zero design impact.
   Drop-in: <script src="assets/bb-beacon.js" defer></script>
   Optional override: data-endpoint attribute on the script tag.
   Tracks engaged time (visibility-aware), scroll depth, completion.
   Respects Do-Not-Track. Device-scoped anonymous id; no account required. */
(() => {
  if (navigator.doNotTrack === '1') return;

  const script = document.currentScript;
  const endpoint =
    (script && script.dataset.endpoint) ||
    'https://bose-boys-events.manoranjan-manish.workers.dev/api/events';

  const KEY = 'bb_device_id';
  let deviceId;
  try {
    deviceId = localStorage.getItem(KEY);
    if (!deviceId) {
      deviceId = crypto.randomUUID();
      localStorage.setItem(KEY, deviceId);
    }
  } catch (_) {
    return; // storage unavailable (privacy mode): stay silent
  }
  const sessionId = crypto.randomUUID();
  const unitId = (location.pathname === '/' ? 'home' : location.pathname.replace(/^\/|\/$/g, '')) || 'home';

  let queue = [{ type: 'page_view', unit_id: unitId, ts: Date.now() }];
  let engagedMs = 0;
  let lastTick = document.visibilityState === 'visible' ? performance.now() : null;
  let maxScroll = 0;
  let completed = false;

  function onScroll() {
    const doc = document.documentElement;
    const f = (window.scrollY + window.innerHeight) / doc.scrollHeight;
    if (f > maxScroll) maxScroll = Math.min(1, f);
    if (!completed && maxScroll >= 0.92) {
      completed = true;
      queue.push({ type: 'read_complete', unit_id: unitId, value: 1, ts: Date.now() });
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') {
      lastTick = performance.now();
    } else {
      if (lastTick != null) engagedMs += performance.now() - lastTick;
      lastTick = null;
      flush(true);
    }
  }

  function snapshot() {
    if (lastTick != null) {
      engagedMs += performance.now() - lastTick;
      lastTick = performance.now();
    }
    if (engagedMs >= 1000) {
      queue.push({ type: 'read_time', unit_id: unitId, value: Math.round(engagedMs / 1000), ts: Date.now() });
      engagedMs = 0;
    }
    if (maxScroll > 0) {
      queue.push({ type: 'read_progress', unit_id: unitId, value: Number(maxScroll.toFixed(3)), ts: Date.now() });
    }
  }

  function flush(useBeacon = false) {
    snapshot();
    if (queue.length === 0) return;
    const batch = queue.splice(0, 25);
    // Plain string rides as text/plain: CORS-safelisted, no preflight; the API parses JSON regardless.
    const payload = JSON.stringify({ device_id: deviceId, session_id: sessionId, events: batch });
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, payload);
    } else {
      fetch(endpoint, { method: 'POST', body: payload, keepalive: true }).catch(() => {
        queue.unshift(...batch);
      });
    }
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('visibilitychange', onVisibility);
  addEventListener('pagehide', () => flush(true));
  setInterval(() => flush(false), 30000);
})();
