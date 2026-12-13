/* Hero stage: plays the example once, from firmware bytes to a reported
   version set, and settles on the final frame the markup already holds.
   Bytes stream in, runs of them become function blocks on the byte grid,
   the blocks sort into library groups, zlib resolves to both versions it
   matches inside a dashed review outline, a CVE that applies only to one of
   them gets its severity meter, and the provenance line types in last.
   Example data only. Reduced motion shows the final frame. */
(function () {
  'use strict';

  var stage = document.querySelector('[data-stage]');
  if (!stage) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var svg = stage.querySelector('.stage__svg');
  var body = stage.querySelector('.stage__body');
  var ctrl = stage.querySelector('.stage__ctrl');
  var marks = toArray(stage.querySelectorAll('.group__marks i'));
  var names = toArray(stage.querySelectorAll('.group__name, .group__flag'));
  var rule = stage.querySelector('.group__rule');
  var key = stage.querySelector('.groups__key');
  var result = stage.querySelector('.result');
  var versionsHead = stage.querySelector('.versions__head');
  var vset = stage.querySelector('.vset');
  var edge = stage.querySelector('.review .edge');
  var reviewTitle = stage.querySelector('.review__title');
  var reviewText = stage.querySelector('.review__text');
  var cve = stage.querySelector('.cve');
  var segments = toArray(stage.querySelectorAll('.cve .meter.h i:nth-child(-n+3)'));
  var prov = stage.querySelector('.result__prov-typed');
  var NS = 'http://www.w3.org/2000/svg';
  // The byte stream is set in id-body: its font and its line height make the grid.
  var idBody = getComputedStyle(root).getPropertyValue('--id-body').trim() || '400 13px / 20px "Atkinson Hyperlegible Mono"';
  var ROW = parseFloat((/\/\s*([\d.]+)px/.exec(idBody) || [0, 20])[1]);
  var BLOCK_H = ROW - 6; // a byte run's block, inside its row
  var timeline = null;
  var chars = [];
  var width = 0;
  var observer = null;
  var seen = false;

  function toArray(list) { return Array.prototype.slice.call(list); }

  function seconds(name, fallback) {
    var raw = getComputedStyle(root).getPropertyValue(name).trim();
    var n = parseFloat(raw);
    if (!isFinite(n)) return fallback;
    return /ms$/.test(raw) ? n / 1000 : n;
  }

  // The marketing layer's cubic-bezier easing, as a function GSAP can use.
  function easeFromToken(name) {
    var raw = getComputedStyle(root).getPropertyValue(name);
    var m = /cubic-bezier\(([^)]+)\)/.exec(raw);
    if (!m) return 'power3.out';
    var p = m[1].split(',').map(parseFloat);
    function axis(t, a, b) { return 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 18; i++) {
        t = (lo + hi) / 2;
        if (axis(t, p[0], p[2]) < x) lo = t; else hi = t;
      }
      return axis(t, p[1], p[3]);
    };
  }

  // Deterministic bytes, so the example looks the same on every visit.
  function random(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    for (var key in attrs) node.setAttribute(key, attrs[key]);
    return node;
  }

  // Wrap the provenance text in one span per character, once.
  function splitProvenance() {
    if (chars.length) return;
    toArray(prov.children).forEach(function (item) {
      var text = item.textContent;
      item.textContent = '';
      for (var i = 0; i < text.length; i++) {
        var ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = text[i];
        item.appendChild(ch);
        chars.push(ch);
      }
    });
  }

  function clearScene() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    [rule, key, result, versionsHead, vset, edge, reviewTitle, reviewText, cve].concat(names, marks).filter(Boolean).forEach(function (node) {
      node.removeAttribute('style');
    });
    segments.concat(chars).forEach(function (node) { node.classList.remove('lit'); });
  }

  function stopWatching() { seen = true; }

  // The final frame shows first, so a failure below can never leave the
  // stage hidden.
  function settle() {
    stage.classList.add('is-done');
    try {
      if (timeline) { timeline.kill(); timeline = null; }
      clearScene();
    } catch (err) {}
  }

  // Draw the byte grid and pick one run of bytes per group mark.
  function buildScene() {
    var w = body.clientWidth;
    var h = body.clientHeight;
    width = w;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

    var probe = el('text', { 'class': 'st-hex', x: 0, y: 0 });
    probe.textContent = '0000000000';
    svg.appendChild(probe);
    var charW = probe.getComputedTextLength() / 10 || 7.8;
    svg.removeChild(probe);

    var cols = Math.max(8, Math.min(32, Math.floor((w + charW) / (charW * 3))));
    // Spread the bytes so the grid runs to the stage's right edge.
    charW = w / (cols * 3 - 1);
    var cell = charW * 3;
    var rows = Math.max(6, Math.floor(h / ROW));
    var rand = random(0x5017CE);
    var magic = ['7f', '45', '4c', '46', '01', '01', '01', '00'];

    var grid = el('g', { 'class': 'st-grid' });
    for (var r = 0; r <= rows; r++) {
      grid.appendChild(el('line', { x1: 0, x2: cols * cell - charW, y1: r * ROW, y2: r * ROW }));
    }
    for (var c = 0; c <= cols; c++) {
      var x = Math.min(c * cell - charW / 2, cols * cell - charW);
      grid.appendChild(el('line', { x1: Math.max(0, x), x2: Math.max(0, x), y1: 0, y2: rows * ROW }));
    }
    svg.appendChild(grid);

    var hex = el('g', {});
    var rowEls = [];
    for (r = 0; r < rows; r++) {
      var bytes = [];
      for (c = 0; c < cols; c++) {
        bytes.push(r === 0 && c < magic.length ? magic[c] : ('0' + Math.floor(rand() * 256).toString(16)).slice(-2));
      }
      var text = el('text', { 'class': 'st-hex', x: 0, y: r * ROW + ROW * 0.7, textLength: cols * cell - charW, lengthAdjust: 'spacing' });
      text.textContent = bytes.join(' ');
      hex.appendChild(text);
      rowEls.push(text);
    }
    svg.appendChild(hex);

    // Candidate runs: 2 to 5 bytes, with gaps, on every row.
    var runs = [];
    for (r = 0; r < rows; r++) {
      c = Math.floor(rand() * 2);
      while (c < cols - 1) {
        var len = 2 + Math.floor(rand() * 4);
        if (c + len > cols) len = cols - c;
        if (len >= 2) runs.push({ row: r, col: c, len: len });
        c += len + 1 + Math.floor(rand() * 3);
      }
    }
    // Spread the chosen runs across the whole grid, in reading order.
    var step = runs.length / marks.length;
    var chosen = [];
    for (var i = 0; i < marks.length && i * step < runs.length; i++) chosen.push(runs[Math.floor(i * step)]);

    // Each run goes to a mark in a shuffled group, so blocks cross while sorting.
    var order = marks.slice();
    for (i = order.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }

    var origin = body.getBoundingClientRect();
    var blocks = el('g', {});
    var list = chosen.map(function (run, k) {
      var mark = order[k];
      var target = mark.getBoundingClientRect();
      var rect = el('rect', {
        'class': 'st-blk' + (mark.closest('.group--none') ? ' st-blk--soft' : ''),
        x: run.col * cell - charW / 2,
        y: run.row * ROW + (ROW - BLOCK_H) / 2,
        width: run.len * cell,
        height: BLOCK_H
      });
      blocks.appendChild(rect);
      return {
        rect: rect,
        y: run.row * ROW + (ROW - BLOCK_H) / 2,
        to: { x: target.left - origin.left, y: target.top - origin.top, width: target.width, height: target.height }
      };
    });
    svg.appendChild(blocks);

    return { grid: grid, rows: rowEls, blocks: blocks, list: list };
  }

  function play() {
    if (reduce.matches) { settle(); return; }
    try {
      build();
    } catch (err) {
      settle();
    }
  }

  function build() {
    if (!rule || !key || !result || !vset || !edge || !cve || !prov || segments.length !== 3) throw new Error('hero markup changed');
    if (timeline) timeline.kill();
    clearScene();
    stage.classList.remove('is-done');
    splitProvenance();

    var scene = buildScene();
    var reveal = seconds('--mk-dur-reveal', 0.32);
    var travel = seconds('--mk-dur-travel', 0.96);
    var stagger = seconds('--mk-stagger', 0.04);
    var ease = easeFromToken('--mk-ease');
    var rects = scene.list.map(function (b) { return b.rect; });

    var tl = gsap.timeline({ defaults: { ease: ease }, onComplete: settle });

    // 1. Bytes stream in, row by row.
    tl.fromTo(scene.rows, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'none', stagger: 1.3 / scene.rows.length }, 0.1);

    // 2. Runs of bytes become function blocks on the byte grid.
    tl.fromTo(scene.grid, { opacity: 0 }, { opacity: 1, duration: reveal }, 1.5);
    tl.fromTo(rects, { opacity: 0 }, { opacity: 1, duration: reveal, stagger: stagger / 6 }, 1.8);
    tl.to(scene.rows, { opacity: 0, duration: 0.5, ease: 'none' }, 2.3);

    // 3. Blocks shrink to marks and sort into library groups.
    tl.to(scene.grid, { opacity: 0, duration: 0.5 }, 2.9);
    scene.list.forEach(function (b) {
      tl.to(b.rect, { attr: { width: b.to.width, height: b.to.height, y: b.y + (BLOCK_H - b.to.height) / 2 }, duration: 0.35 }, 2.9);
    });
    tl.to(names.concat(key), { opacity: 1, duration: reveal }, 3.3);
    scene.list.forEach(function (b, k) {
      tl.to(b.rect, { attr: b.to, duration: travel }, 3.3 + k * stagger * 0.35);
    });
    var landed = 3.3 + scene.list.length * stagger * 0.35 + travel;
    tl.set(marks, { opacity: 1 }, landed);
    tl.set(scene.blocks, { opacity: 0 }, landed);

    // 4. zlib resolves to its version set, inside a dashed review outline.
    // The set appears whole, then the review notice draws its dashed outline.
    tl.fromTo(rule, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 0.5 }, landed + 0.05);
    tl.to(result, { opacity: 1, duration: reveal }, landed + 0.2);
    tl.to([versionsHead, vset], { opacity: 1, duration: reveal }, landed + 0.4);
    tl.fromTo(edge, { opacity: 1, clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6 }, landed + 0.65);
    tl.to([reviewTitle, reviewText], { opacity: 1, duration: reveal }, landed + 0.85);

    // 5. A CVE that applies to only one version; its meter fills segment by segment.
    var cveAt = landed + 1.2;
    tl.to(cve, { opacity: 1, duration: reveal }, cveAt);
    segments.forEach(function (seg, k) {
      tl.call(function () { seg.classList.add('lit'); }, null, cveAt + 0.3 + k * 0.15);
    });

    // 6. The provenance line types in under the result title.
    var typed = { n: 0 };
    tl.to(typed, {
      n: chars.length, duration: 1, ease: 'none',
      onUpdate: function () {
        var n = Math.floor(typed.n);
        for (var i = 0; i < n; i++) chars[i].classList.add('lit');
      }
    }, cveAt + 0.95);

    timeline = tl;
  }

  function start() {
    stage.setAttribute('data-ready', '');
    if (typeof window.gsap === 'undefined') { settle(); return; }

    ctrl.addEventListener('click', function () {
      if (stage.classList.contains('is-done')) { play(); return; }
      stopWatching();
      settle();
    });
    stage.classList.add('can-play');

    if (reduce.matches) { settle(); }
    else {
      // Plays once a third of the stage, or most of the view, is on screen,
      // and holds while less than a fifth of it, or of the view, is, so the
      // sequence never runs unseen and still plays in a short window.
      var steps = [];
      for (var t = 0; t <= 20; t++) steps.push(t / 20);
      observer = new IntersectionObserver(function (entries) {
        var e = entries[0];
        var shown = e.isIntersecting ? e.intersectionRect.height : 0;
        var tall = e.boundingClientRect.height;
        var view = (e.rootBounds && e.rootBounds.height) || window.innerHeight;
        if (!seen) {
          if (shown > 0 && shown >= Math.min(0.35 * tall, 0.6 * view)) { stopWatching(); play(); }
          return;
        }
        if (timeline) {
          if (shown < Math.min(0.2 * tall, 0.3 * view)) timeline.pause();
          else timeline.resume();
        }
      }, { threshold: steps });
      observer.observe(body);
    }

    // Paper gets the final frame.
    window.addEventListener('beforeprint', function () { stopWatching(); settle(); });

    // A new layout would strand the blocks: settle instead.
    window.addEventListener('resize', function () {
      if (timeline && body.clientWidth !== width) settle();
    });

    var onReduce = function () { if (reduce.matches) { stopWatching(); settle(); } };
    if (reduce.addEventListener) reduce.addEventListener('change', onReduce);
    else if (reduce.addListener) reduce.addListener(onReduce);
  }

  if (document.fonts && document.fonts.load) {
    var monoFamily = getComputedStyle(root).getPropertyValue('--font-mono').trim() || '"Atkinson Hyperlegible Mono"';
    var idFont = idBody.replace(/var\(--font-mono\)/, monoFamily).replace(/\s*\/\s*[\d.]+px/, '');
    document.fonts.load(idFont).then(start, start);
  } else {
    start();
  }
})();
