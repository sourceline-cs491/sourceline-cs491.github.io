(function () {
  var root = document.documentElement;
  var toggle = document.querySelector('.theme-toggle');

  // Dark is the default; a saved choice wins.
  function current() {
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var canvas = getComputedStyle(root).getPropertyValue('--canvas').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      if (canvas) meta.setAttribute('content', canvas);
    });
    if (toggle) {
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
  }

  apply(current());

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  // Print in the light theme: dark text tokens are unreadable on paper.
  var beforePrint = null;
  window.addEventListener('beforeprint', function () { beforePrint = current(); root.setAttribute('data-theme', 'light'); });
  window.addEventListener('afterprint', function () { if (beforePrint) root.setAttribute('data-theme', beforePrint); });

  // Each code line hangs from its own indent when it wraps.
  [].slice.call(document.querySelectorAll('.lines .ln')).forEach(function (line) {
    var lead = /^ */.exec(line.textContent)[0].length;
    if (lead) line.style.setProperty('--in', lead);
  });

  document.querySelectorAll('[data-copy]').forEach(function (button) {
    var label = button.querySelector('span');
    var status = button.parentNode.querySelector('[role="status"]');
    var source = document.getElementById(button.getAttribute('data-copy'));
    var timer = null;

    // The visible label stays short so the bar keeps its width; the status
    // region says the whole thing.
    function say(shown, spoken) {
      label.textContent = shown;
      if (status) status.textContent = spoken || shown;
      clearTimeout(timer);
      timer = setTimeout(function () {
        label.textContent = 'Copy JSON';
        if (status) status.textContent = '';
      }, 2000);
    }

    function selectSource() {
      var selection = window.getSelection();
      selection.removeAllRanges();
      var range = document.createRange();
      range.selectNodeContents(source);
      selection.addRange(range);
    }

    button.addEventListener('click', function () {
      if (!source) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(source.textContent).then(
          function () { say('Copied'); },
          function () { selectSource(); say('Selected', 'Selected, copy it now'); }
        );
      } else {
        selectSource();
        say('Selected', 'Selected, copy it now');
      }
    });
  });

  // Mark the link of the section on screen: the one whose box crosses a
  // line a quarter of the way down the view, under the header. Sections
  // without a link (Why, What it accepts, Export, References) mark none.
  // Below 860px the header scrolls away with the page, so nothing is marked.
  var header = document.querySelector('.site-header');
  var links = [].slice.call(document.querySelectorAll('.site-nav a[href^="#"]'));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var narrow = window.matchMedia('(max-width: 860px)');
  var queued = false;
  var currentIndex = -1;
  var sections = [].slice.call(document.querySelectorAll('main > section[id]'));
  // The section the reader went to (a link, a shared address, a reload,
  // Back) wins at the end of the page, where several linked sections can
  // land at the same final scroll position.
  var clicked = -1;
  var reachedEnd = false;
  function goneTo(i) { clicked = i; reachedEnd = false; queue(); }
  var hrefs = links.map(function (a) { return a.getAttribute('href'); });
  function fromHash() { goneTo(hrefs.indexOf(window.location.hash)); }
  // Any in-page link counts, the footer's included: clicking the address
  // already in the bar fires no hashchange.
  document.addEventListener('click', function (event) {
    // A click that opens a new tab or window leaves this page where it is.
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var a = event.target.closest && event.target.closest('a[href^="#"]');
    if (a) goneTo(hrefs.indexOf(a.getAttribute('href')));
  });
  function sectionOnScreen() {
    if (narrow.matches) return -1;
    var top = Math.max(0, header ? header.getBoundingClientRect().bottom : 0);
    var line = top + Math.min(window.innerHeight * 0.25, 160);
    var atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    var onScreen = function (el) {
      var r = el.getBoundingClientRect();
      return r.top >= top - 1 && r.top < window.innerHeight;
    };
    if (atEnd) reachedEnd = true;
    else if (reachedEnd) { clicked = -1; reachedEnd = false; }
    if (atEnd && clicked >= 0 && targets[clicked] && onScreen(targets[clicked])) return clicked;
    var crossing = null;
    for (var i = 0; i < sections.length; i++) {
      var box = sections[i].getBoundingClientRect();
      if (box.top <= line && box.bottom > line) { crossing = sections[i]; break; }
    }
    // The last linked section may never reach the line; at the end of the
    // page it counts once its top is on screen.
    var end = targets.length - 1;
    if (atEnd && targets[end] && onScreen(targets[end])) return end;
    return targets.indexOf(crossing);
  }
  function mark() {
    queued = false;
    var next = sectionOnScreen();
    if (next === currentIndex) return;
    if (currentIndex >= 0) links[currentIndex].removeAttribute('aria-current');
    if (next >= 0) links[next].setAttribute('aria-current', 'location');
    currentIndex = next;
  }
  function queue() { if (!queued) { queued = true; window.requestAnimationFrame(mark); } }
  if (links.length) {
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    window.addEventListener('load', queue);
    window.addEventListener('hashchange', fromHash);
    if (narrow.addEventListener) narrow.addEventListener('change', queue);
    else narrow.addListener(queue);
    fromHash();
    mark();
  }

  // 404: show the address that was opened, and if its last part names a
  // section (/reports, /team.html, /how-it-works), point to that section.
  var lookup = document.querySelector('[data-notfound]');
  if (lookup) {
    var path = window.location.pathname;
    try { path = decodeURIComponent(path); } catch (e) {}
    var chars = Array.from ? Array.from(path) : path.split('');
    var shown = document.createElement('code');
    // Long addresses keep both ends, since the last part is what names a
    // section; lines may break after each slash.
    var text = chars.length > 80 ? chars.slice(0, 39).join('') + '\u2026' + chars.slice(-40).join('') : path;
    text.split('/').forEach(function (part, i) {
      if (i > 0) {
        shown.appendChild(document.createTextNode('/'));
        shown.appendChild(document.createElement('wbr'));
      }
      if (part) shown.appendChild(document.createTextNode(part));
    });
    var holder = lookup.querySelector('.lookup__this');
    holder.parentNode.replaceChild(shown, holder);
    var last = path.toLowerCase().replace(/\/+$/, '').split('/').pop().replace(/\.html?$/, '');
    [].slice.call(document.querySelectorAll('.site-nav a[href^="/#"]')).some(function (a) {
      var label = a.getAttribute('data-label');
      var id = a.getAttribute('href').slice(2);
      if (!last || (last !== id && last !== label.toLowerCase().replace(/\s+/g, '-'))) return false;
      lookup.querySelector('.lookup__to').textContent = '/#' + id;
      lookup.querySelector('.lookup__what').textContent = label + ', a section of the home page';
      var go = lookup.querySelector('.lookup__go');
      go.setAttribute('href', '/#' + id);
      go.textContent = 'Go to ' + label;
      return true;
    });
  }

  // On narrow phones the nav row scrolls; a link that gets keyboard focus
  // while partly off the edge is brought fully into view, ring included.
  var nav = document.querySelector('.site-nav');
  if (nav) {
    nav.addEventListener('focusin', function (event) {
      if (nav.scrollWidth <= nav.clientWidth) return;
      var link = event.target.getBoundingClientRect();
      var box = nav.getBoundingClientRect();
      var room = parseFloat(getComputedStyle(nav).paddingLeft) || 4;
      if (link.right + room > box.right) nav.scrollLeft += link.right + room - box.right;
      else if (link.left - room < box.left) nav.scrollLeft -= box.left - (link.left - room);
    });
  }
})();
