/* Section reveals: quieter than the hero. Each section plays once when it
   comes into view, using only opacity, one hairline drawing across and the
   dashed edges drawing in, then settles on the markup's own final state.
   Reduced motion, print and a missing GSAP all show that final state. */
(function () {
  'use strict';

  var sections = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (!sections.length) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var observer = null;
  var running = [];

  function seconds(name, fallback) {
    var raw = getComputedStyle(root).getPropertyValue(name).trim();
    var n = parseFloat(raw);
    if (!isFinite(n)) return fallback;
    return /ms$/.test(raw) ? n / 1000 : n;
  }

  function easeFromToken(name) {
    var m = /cubic-bezier\(([^)]+)\)/.exec(getComputedStyle(root).getPropertyValue(name));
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

  function all(section, selector) { return Array.prototype.slice.call(section.querySelectorAll(selector)); }

  function settle(section) {
    section.classList.add('is-done');
    all(section, '[style]').forEach(function (node) {
      if (node.matches('.r, .flow__line, .edge, .pending')) node.removeAttribute('style');
    });
  }

  function settleAll() {
    if (observer) { observer.disconnect(); observer = null; }
    running.forEach(function (tl) { tl.kill(); });
    running = [];
    sections.forEach(settle);
  }

  // One quiet sequence per section kind.
  function timelineFor(section) {
    var reveal = seconds('--mk-dur-reveal', 0.32);
    var stagger = seconds('--mk-stagger', 0.04);
    var ease = easeFromToken('--mk-ease');
    var tl = gsap.timeline({ defaults: { ease: ease, duration: reveal }, onComplete: function () { settle(section); } });
    var items = all(section, '.r');
    var edges = all(section, '.edge');
    var line = section.querySelector('.flow__line');
    var pending = all(section, '.pending');
    var draw = { clipPath: 'inset(0% 100% 0% 0%)' };
    var drawn = { clipPath: 'inset(0% 0% 0% 0%)' };

    switch (section.getAttribute('data-reveal')) {
      case 'flow':
        // The hairline runs across the stages; each stage appears as it passes,
        // then the limits draw their dashed edges.
        tl.fromTo(line, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: reveal * 4 }, 0);
        tl.fromTo(items, { opacity: 0 }, { opacity: 1, stagger: stagger * 4 }, 0.1);
        tl.fromTo(edges, { opacity: 1, clipPath: draw.clipPath }, { clipPath: drawn.clipPath, stagger: stagger * 2 }, reveal * 3);
        break;
      case 'ways':
        // The three ways appear side by side, then their limits draw in.
        tl.fromTo(items, { opacity: 0 }, { opacity: 1, stagger: stagger * 2 }, 0);
        tl.fromTo(edges, { opacity: 1, clipPath: draw.clipPath }, { clipPath: drawn.clipPath, stagger: stagger * 2 }, reveal * 2);
        break;
      case 'bench':
        tl.fromTo(items, { opacity: 0 }, { opacity: 1, stagger: stagger }, 0);
        tl.fromTo(pending, { opacity: 0 }, { opacity: 1, stagger: stagger / 4 }, reveal * 2);
        break;
      default:
        // What it accepts, Evidence, Export, Reports, Team and References: rows
        // appear in reading order, nothing else.
        tl.fromTo(items, { opacity: 0 }, { opacity: 1, stagger: stagger * 1.5 }, 0);
    }
    return tl;
  }

  function play(section) {
    if (reduce.matches) { settle(section); return; }
    try {
      running.push(timelineFor(section));
    } catch (err) {
      settle(section);
    }
  }

  function start() {
    sections.forEach(function (s) { s.setAttribute('data-ready', ''); });
    if (typeof window.gsap === 'undefined' || reduce.matches || !('IntersectionObserver' in window)) { settleAll(); return; }

    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        play(entry.target);
      });
    // Start once the section's top is 15% into the viewport. A ratio
    // threshold never fires for a section taller than the viewport allows.
    }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
    sections.forEach(function (s) { observer.observe(s); });

    window.addEventListener('beforeprint', settleAll);
    var onReduce = function () { if (reduce.matches) settleAll(); };
    if (reduce.addEventListener) reduce.addEventListener('change', onReduce);
    else if (reduce.addListener) reduce.addListener(onReduce);
  }

  start();
})();
