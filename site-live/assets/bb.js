/* The Bose Boys — interaction engine (local edition).
   Champion, flag, comments, points. Backend swaps in at the accounts build. */
(function () {
  'use strict';
  var KEY = ((location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index');

  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }

  /* ---------- points ledger ---------- */
  var BBX = window.BBX = {
    points: function () { return load('bbx_pts', { t: 0, log: {} }); },
    award: function (tag, pts, oncePerDay) {
      var p = BBX.points(), day = new Date().toISOString().slice(0, 10), id = tag + (oncePerDay ? ':' + day : '');
      if (oncePerDay && p.log[id]) return p.t;
      p.log[id] = pts; p.t += pts; store('bbx_pts', p);
      var chip = document.getElementById('bbxChip'); if (chip) chip.textContent = p.t;
      return p.t;
    }
  };

  /* ---------- per-title reactions ---------- */
  function rx() { return load('bbx_rx', {}); }
  function getR(key) { var r = rx(); return r[key] || { c: 0, f: 0, me: {} }; }
  function setR(key, v) { var r = rx(); r[key] = v; store('bbx_rx', r); }
  function toggle(key, kind) {
    var v = getR(key), on = !v.me[kind];
    v.me[kind] = on;
    v[kind === 'champion' ? 'c' : 'f'] += on ? 1 : -1;
    setR(key, v);
    if (on && kind === 'champion') BBX.award('champ:' + key, 2, true);
    return { on: on, v: v };
  }

  var I = {
    champion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 21h8M12 17v4M5 4h14l-1 7a6 6 0 0 1-12 0zM5 5H3a3 3 0 0 0 3 5M19 5h2a3 3 0 0 1-3 5"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 21V4a1 1 0 0 1 1-1h11l-2.5 4L17 11H6"/></svg>',
    talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12z"/></svg>',
    rooms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="10.5" r="2.4"/><path d="M2.8 19a5.2 5.2 0 0 1 10.4 0M13.5 18.6a4.4 4.4 0 0 1 7.7.4"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.3 10.8l7-4M8.3 13.2l7 4"/></svg>'
  };

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }

  /* ---------- shared styles ---------- */
  var css = '.bbxbar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:180;display:flex;align-items:center;gap:4px;background:rgba(8,7,11,.88);border:1px solid rgba(201,168,76,.3);border-radius:999px;padding:7px 12px;backdrop-filter:blur(10px);font-family:"DM Mono",monospace}' +
    '.bbxbar button{display:flex;align-items:center;gap:7px;background:none;border:0;color:#cfc7b6;cursor:pointer;font:500 11.5px/1 "DM Mono",monospace;letter-spacing:.06em;padding:8px 11px;border-radius:999px;transition:color .2s,background .2s}' +
    '.bbxbar button:hover{color:#e9c765;background:rgba(201,168,76,.1)}.bbxbar button.onx{color:#e9c765}' +
    '.bbxbar svg{width:16px;height:16px}.bbxbar .ct{min-width:10px;text-align:left}' +
    '.bbxpts{display:flex;align-items:center;gap:6px;color:#e9c765;font:600 11.5px/1 "DM Mono",monospace;padding:8px 12px;border-left:1px solid rgba(201,168,76,.25);margin-left:4px}' +
    '.bbxdrw{position:fixed;right:0;top:0;bottom:0;width:min(420px,92vw);z-index:190;background:#0d0b12;border-left:1px solid rgba(201,168,76,.25);transform:translateX(102%);transition:transform .3s ease;display:flex;flex-direction:column;font-family:"DM Mono",monospace}' +
    '.bbxdrw.on{transform:none}.bbxdrw header{display:flex;justify-content:space-between;align-items:center;padding:18px 20px;border-bottom:1px solid rgba(239,231,214,.12);color:#e9c765;font:600 12px/1 "DM Mono",monospace;letter-spacing:.18em}' +
    '.bbxdrw header button{background:none;border:0;color:#cfc7b6;cursor:pointer;font-size:16px}' +
    '.bbxlist{flex:1;overflow-y:auto;padding:16px 20px;display:flex;flex-direction:column;gap:14px}' +
    '.bbxc{background:rgba(18,16,23,.85);border:1px solid rgba(239,231,214,.1);border-radius:10px;padding:12px 14px;color:#efe7d6;font:400 16px/1.5 "Cormorant Garamond",Georgia,serif}' +
    '.bbxc .who{font:500 10.5px/1 "DM Mono",monospace;letter-spacing:.1em;color:rgba(239,231,214,.5);margin-bottom:7px}' +
    '.bbxform{padding:14px 20px 20px;border-top:1px solid rgba(239,231,214,.12);display:flex;gap:9px}' +
    '.bbxform textarea{flex:1;background:rgba(18,16,23,.9);border:1px solid rgba(239,231,214,.2);border-radius:9px;color:#efe7d6;font:400 15px/1.4 "Cormorant Garamond",Georgia,serif;padding:10px 12px;resize:none;height:58px}' +
    '.bbxform button{background:#c9a84c;border:0;border-radius:9px;color:#120f08;font:700 11px/1 "DM Mono",monospace;letter-spacing:.1em;padding:0 16px;cursor:pointer}' +
    '.bbxnone{color:rgba(239,231,214,.45);font:400 15px/1.5 "Cormorant Garamond",Georgia,serif;font-style:italic}' +
    '@media(max-width:640px){.bbxbar{bottom:10px;padding:6px 8px}.bbxbar .lbl{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function comments() { return load('bbx_cm', {}); }
  function addComment(key, txt) {
    var c = comments(); (c[key] = c[key] || []).push({ t: txt, w: (load('bb_join', {}).n || 'A reader'), d: Date.now() });
    store('bbx_cm', c); BBX.award('cm:' + key, 2, false);
  }

  function drawer(key) {
    var d = document.querySelector('.bbxdrw');
    if (!d) {
      d = el('<aside class="bbxdrw"><header><span>THE DISCUSSION</span><button type="button" aria-label="Close">&#10005;</button></header><div class="bbxlist"></div><form class="bbxform"><textarea placeholder="Say your piece — it stays on this device."></textarea><button type="submit">POST</button></form></aside>');
      document.body.appendChild(d);
      d.querySelector('header button').onclick = function () { d.classList.remove('on'); };
      d.querySelector('form').onsubmit = function (e) {
        e.preventDefault();
        var ta = d.querySelector('textarea');
        if (ta.value.trim()) { addComment(key, ta.value.trim()); ta.value = ''; render(); refresh(); }
      };
    }
    function render() {
      var list = d.querySelector('.bbxlist'), cs = comments()[key] || [];
      list.innerHTML = cs.length ? '' : '<div class="bbxnone">No voices on this title yet. Yours opens the floor.</div>';
      cs.slice().reverse().forEach(function (c) {
        list.appendChild(el('<div class="bbxc"><div class="who">' + (c.w || 'A reader').toUpperCase() + ' · ' + new Date(c.d).toLocaleDateString() + '</div>' + c.t.replace(/[<>]/g, '') + '</div>'));
      });
    }
    render(); d.classList.add('on');
  }

  function share() {
    var data = { title: document.title, url: location.href };
    if (navigator.share) { navigator.share(data).catch(function () {}); }
    else {
      try { navigator.clipboard.writeText(location.href); } catch (e) {}
      window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(document.title) + '&url=' + encodeURIComponent(location.href), '_blank');
    }
    BBX.award('share:' + KEY, 1, true);
  }

  var bar;
  function refresh() {
    if (!bar) return;
    var v = getR(KEY), cs = (comments()[KEY] || []).length;
    bar.querySelector('[data-k="champion"] .ct').textContent = v.c > 0 ? v.c : '';
    bar.querySelector('[data-k="flag"] .ct').textContent = v.f > 0 ? v.f : '';
    bar.querySelector('[data-k="talk"] .ct').textContent = cs > 0 ? cs : '';
    bar.querySelector('[data-k="champion"]').classList.toggle('onx', !!v.me.champion);
    bar.querySelector('[data-k="flag"]').classList.toggle('onx', !!v.me.flag);
    document.getElementById('bbxChip').textContent = BBX.points().t;
  }

  function buildBar() {
    bar = el('<div class="bbxbar" role="toolbar" aria-label="Reader actions">' +
      '<button type="button" data-k="champion" title="Champion this story">' + I.champion + '<span class="lbl">CHAMPION</span><span class="ct"></span></button>' +
      '<button type="button" data-k="flag" title="Red-flag this story">' + I.flag + '<span class="lbl">FLAG</span><span class="ct"></span></button>' +
      '<button type="button" data-k="talk" title="Join the discussion">' + I.talk + '<span class="lbl">DISCUSS</span><span class="ct"></span></button>' +
      '<button type="button" data-k="rooms" title="Rooms — live and group sessions">' + I.rooms + '<span class="lbl">ROOMS</span></button>' +
      '<button type="button" data-k="share" title="Share">' + I.share + '<span class="lbl">SHARE</span></button>' +
      '<span class="bbxpts" title="Your coins — see the Rewards Hub"><span id="bbxChip">0</span> ✦</span></div>');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var k = b.getAttribute('data-k');
      if (k === 'champion' || k === 'flag') { toggle(KEY, k); refresh(); }
      else if (k === 'talk') drawer(KEY);
      else if (k === 'rooms') location.href = '/#join';
      else if (k === 'share') share();
    });
    document.body.appendChild(bar);
    /* docked to viewport bottom, never over prose — the page clears it */
    document.body.style.paddingBottom = '96px';
    refresh();
  }

  /* index cards: hover actions */
  function cardActs() {
    document.querySelectorAll('.card').forEach(function (card) {
      var pic = card.querySelector('.pic'); if (!pic || pic.querySelector('.acts')) return;
      var key = (card.getAttribute('href') || '').split('#')[0].replace(/^\//, '').replace(/\.html$/, ''); if (!key) return; if (key === '') key = 'index';
      var acts = el('<span class="acts">' +
        '<button class="ab" type="button" data-k="champion" title="Champion">' + I.champion + '</button>' +
        '<button class="ab" type="button" data-k="flag" title="Red-flag">' + I.flag + '</button></span>');
      acts.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var b = e.target.closest('.ab'); if (!b) return;
        var r = toggle(key, b.getAttribute('data-k'));
        b.classList.toggle('onx', r.on);
      });
      var mine = getR(key).me;
      if (mine.champion) acts.children[0].classList.add('onx');
      if (mine.flag) acts.children[1].classList.add('onx');
      pic.appendChild(acts);
    });
  }

  function init() {
    var mode = document.body.getAttribute('data-bb') || (KEY === 'index' ? 'cards' : 'title');
    if (mode !== 'none') {
      if (mode === 'cards' || mode === 'both') cardActs();
      if (mode === 'title' || mode === 'both') {
        buildBar(); BBX.award('read:' + KEY, 5, true);
        /* resume memory */
        try {
          if (location.hash === '#resume') {
            var r0 = load('bb_resume', null);
            if (r0 && r0.u === location.pathname && r0.y) setTimeout(function () { scrollTo(0, r0.y); }, 60);
          }
          var _rt;
          addEventListener('scroll', function () {
            clearTimeout(_rt);
            _rt = setTimeout(function () {
              store('bb_resume', { u: location.pathname, y: scrollY, t: document.title });
            }, 300);
          }, { passive: true });
        } catch (e) {}
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
