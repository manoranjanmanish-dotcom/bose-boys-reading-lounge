/* THE RELAY — signature interaction. Build once, stamp everywhere.
   window.BBRelay: .mount(el,{mode:'band'|'story',slug}), .glyph()
   Every slot fill below is drawn from the episode's own sourced copy — nothing invented. */
(function () {
  'use strict';
  var CHAIN = ['TEACHER', 'STUDENT', 'INSTITUTION', 'DISCOVERY', 'INDUSTRY', 'MODERN INDIA'];

  /* per-story slot fills (this story's people/institutions in the slots) */
  var STORY = {
    'story': { TEACHER: 'Vidyasagar · Sircar', STUDENT: 'the boy born in 1858' },
    's1e2-heretic-doctor': { TEACHER: 'Mahendralal Sircar', INSTITUTION: 'IACS · 1876' },
    's1e3-ocean-of-knowledge': { TEACHER: 'Vidyasagar', INSTITUTION: 'Sanskrit College' },
    's1e4-embedded-magistrate': { TEACHER: 'Bhagawan Chandra Bose', STUDENT: 'Jagadish, the spearhead' },
    's1e5-temple-at-bowbazar': { TEACHER: 'Sircar', INSTITUTION: 'IACS · Bowbazar' },
    'pilot': { STUDENT: 'J.C. Bose', INSTITUTION: 'Presidency College', DISCOVERY: 'the invisible light · 1896' },
    's2e2-the-chemist': { STUDENT: 'P.C. Ray', INDUSTRY: 'Bengal Chemical · 1892' },
    's2e3-tiger-of-bengal': { TEACHER: 'Asutosh Mukherjee', INSTITUTION: 'the College of Science' },
    's2e4-the-anchor': { TEACHER: 'Abala Bose', INSTITUTION: 'schools for women' },
    's2e5-a-temple-not-a-laboratory': { STUDENT: 'J.C. Bose', INSTITUTION: 'Bose Institute · 1917' },
    's3e1-simon-go-back': { 'MODERN INDIA': 'a country answers as one' },
    's3e2-blue-of-the-sea': { INSTITUTION: 'IACS · Sircar’s rooms', DISCOVERY: 'the Raman effect · 1928' },
    's3e3-death-of-the-lion': { 'MODERN INDIA': 'the movement hardens' },
    's3e4-reading-the-stars': { STUDENT: 'Meghnad Saha', DISCOVERY: 'the Saha equation' },
    's3e5-purna-swaraj': { 'MODERN INDIA': 'Purna Swaraj · 1929' },
    's3e6-stockholm': { INSTITUTION: 'Sircar’s house', DISCOVERY: 'the Nobel · 1930' },
    's4e1-the-salt-march': { 'MODERN INDIA': 'the march to Dandi' },
    's4e2-the-country-in-irons': { 'MODERN INDIA': 'a country in irons' },
    's4e3-the-distress-gold': { 'MODERN INDIA': 'the gold leaves the villages' },
    's4e4-the-truce': { 'MODERN INDIA': 'the truce · 1931' },
    's4e5-twenty-three-march': { 'MODERN INDIA': 'the movement splits' },
    's4e6-on-the-sidelines': { STUDENT: 'the second crop', INDUSTRY: 'the farm crops on' },
    'untold-a-mahatma-from-nowhere': { STUDENT: 'a lawyer off a boat', 'MODERN INDIA': 'the most watched man on earth' }
  };

  /* the full hundred-year relay: node → the stories on its current */
  var BAND = {
    'TEACHER': [['The Heretic Doctor', '/s1e2-heretic-doctor'], ['The Ocean of Knowledge', '/s1e3-ocean-of-knowledge'], ['The Embedded Magistrate', '/s1e4-embedded-magistrate'], ['The Anchor', '/s2e4-the-anchor']],
    'STUDENT': [['Nothing Stops Him', '/pilot'], ['The Chemist Who Built a Factory', '/s2e2-the-chemist'], ['Reading the Stars', '/s3e4-reading-the-stars']],
    'INSTITUTION': [['The Temple at Bowbazar', '/s1e5-temple-at-bowbazar'], ['The Tiger of Bengal', '/s2e3-tiger-of-bengal'], ['A Temple, Not a Laboratory', '/s2e5-a-temple-not-a-laboratory']],
    'DISCOVERY': [['The Blue of the Sea', '/s3e2-blue-of-the-sea'], ['Reading the Stars', '/s3e4-reading-the-stars'], ['Stockholm', '/s3e6-stockholm']],
    'INDUSTRY': [['The Chemist Who Built a Factory', '/s2e2-the-chemist'], ['On the Sidelines', '/s4e6-on-the-sidelines']],
    'MODERN INDIA': [['Purna Swaraj', '/s3e5-purna-swaraj'], ['The Salt March', '/s4e1-the-salt-march'], ['All the Hinge Moments', '/turning-points']]
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function chainSVG(fills, interactive) {
    var W = 1200, H = fills ? 150 : 120, n = CHAIN.length;
    var xs = [], pad = 70;
    for (var i = 0; i < n; i++) xs.push(pad + i * ((W - 2 * pad) / (n - 1)));
    var y = 54;
    var s = '<svg class="chain" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The Relay: teacher to student to institution to discovery to industry to modern India">';
    s += '<defs><linearGradient id="bbrelay-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6d2f"/><stop offset=".5" stop-color="#c9a84c"/><stop offset="1" stop-color="#e9c765"/></linearGradient></defs>';
    s += '<path class="rpath" d="M' + xs[0] + ' ' + y + ' L' + xs[n - 1] + ' ' + y + '"/>';
    s += '<circle class="rspark" r="3.2" cy="' + y + '" cx="' + xs[0] + '"><animate attributeName="cx" values="' + xs[0] + ';' + xs[n - 1] + '" dur="3.2s" repeatCount="indefinite"/></circle>';
    for (i = 0; i < n; i++) {
      var k = CHAIN[i], lit = fills ? !!fills[k] : true;
      s += '<g class="rnodeg" data-node="' + k + '"' + (interactive ? ' style="cursor:pointer"' : '') + '>';
      s += '<circle class="rnode' + (lit ? ' lit' : '') + '" cx="' + xs[i] + '" cy="' + y + '" r="13"/>';
      s += '<circle class="rcore' + (lit ? ' lit' : '') + '" cx="' + xs[i] + '" cy="' + y + '" r="5" data-i="' + i + '"/>';
      s += '<text class="rlbl' + (lit ? ' lit' : '') + '" x="' + xs[i] + '" y="' + (y + 40) + '" text-anchor="middle">' + k + '</text>';
      if (fills && fills[k]) s += '<text class="rfill" x="' + xs[i] + '" y="' + (y + 64) + '" text-anchor="middle">' + esc(fills[k]) + '</text>';
      s += '</g>';
    }
    return s + '</svg>';
  }

  function draw(el) {
    var path = el.querySelector('.rpath'); if (!path) return;
    var len = path.getTotalLength();
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = len;
    var cores = el.querySelectorAll('.rcore');
    var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    function run() {
      if (reduce) { path.style.strokeDashoffset = 0; cores.forEach(function (c) { c.style.opacity = 1; }); el.classList.add('drawn'); return; }
      path.style.transition = 'stroke-dashoffset 3.6s cubic-bezier(.4,0,.2,1)';
      requestAnimationFrame(function () { path.style.strokeDashoffset = 0; });
      cores.forEach(function (c) {
        var i = +c.getAttribute('data-i');
        setTimeout(function () { c.style.transition = 'opacity .5s'; c.style.opacity = 1; }, 400 + i * 640);
      });
      setTimeout(function () { el.classList.add('drawn'); }, 400 + 6 * 640);
    }
    if ('IntersectionObserver' in window) {
      var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { run(); o.disconnect(); } }); }, { threshold: .35 });
      o.observe(el);
    } else run();
  }

  function mount(el, opts) {
    opts = opts || {};
    var mode = opts.mode || el.getAttribute('data-relay-mode') || 'story';
    var slug = opts.slug || el.getAttribute('data-relay-slug') || (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    var h = '';
    if (mode === 'band') {
      el.classList.add('band');
      h += '<div class="rwrap"><div class="rkick"><b>THE RELAY</b> — roles repeat. People don’t.</div>';
      h += '<p class="rsub">Every story here ends the same way — with the next hand it reached. Follow the current from a teacher’s bench to a nation’s spine.</p>';
      h += chainSVG(null, true);
      h += '<div class="rstories" id="bbrelayStories">';
      Object.keys(BAND).forEach(function (k) {
        BAND[k].forEach(function (st) {
          h += '<a class="rchip" data-node="' + k + '" href="' + st[1] + '">' + esc(st[0]) + '</a>';
        });
      });
      h += '</div><div class="rhint">touch any node — the stories on its current light up</div></div>';
      el.innerHTML = h;
      var chips = el.querySelectorAll('.rchip');
      el.querySelectorAll('.rnodeg').forEach(function (g) {
        g.addEventListener('click', function () {
          var k = g.getAttribute('data-node'), on = g.classList.toggle('sel');
          el.querySelectorAll('.rnodeg').forEach(function (x) { if (x !== g) x.classList.remove('sel'); });
          chips.forEach(function (c) { c.classList.toggle('lit', on && c.getAttribute('data-node') === k); });
          if (!on) chips.forEach(function (c) { c.classList.remove('lit'); });
        });
      });
    } else {
      el.classList.add('story');
      var fills = STORY[slug] || {};
      h += '<div class="rwrap"><div class="rkick"><b>THE RELAY</b> — what this story fed</div>';
      h += '<p class="rsub">Roles repeat. People don’t. Here is where this story’s baton entered the hundred-year current.</p>';
      h += chainSVG(fills, false);
      h += '<div class="rhint"><a href="/#relay" style="color:inherit;text-decoration:none">follow the whole relay on the home floor →</a></div></div>';
      el.innerHTML = h;
    }
    draw(el);
  }

  function glyph() {
    return '<svg class="bbrelay-glyph" viewBox="0 0 68 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M4 10 H64" stroke="#c9a84c" stroke-width="1" opacity=".7"/>' +
      '<g fill="#e9c765">' + [4, 16, 28, 40, 52, 64].map(function (x) { return '<circle cx="' + x + '" cy="10" r="2.1"/>'; }).join('') + '</g></svg>';
  }

  window.BBRelay = { mount: mount, glyph: glyph, STORY: STORY };
  function _init() {
    document.querySelectorAll('.bbrelay[data-relay-auto]').forEach(function (el) { mount(el); });
    /* stamp the compressed glyph on main-line cards */
    document.querySelectorAll('.card[data-mainline] .pic').forEach(function (p) {
      var d = document.createElement('span'); d.innerHTML = glyph(); p.appendChild(d.firstChild);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _init); else _init();
})();
