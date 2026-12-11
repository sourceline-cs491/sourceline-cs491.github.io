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

  document.querySelectorAll('[data-copy]').forEach(function (button) {
    var label = button.querySelector('span');
    var status = button.parentNode.querySelector('[role="status"]');
    var source = document.getElementById(button.getAttribute('data-copy'));
    var timer = null;

    function say(text) {
      label.textContent = text;
      if (status) status.textContent = text;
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
          function () { selectSource(); say('Selected, press Ctrl+C'); }
        );
      } else {
        selectSource();
        say('Selected, press Ctrl+C');
      }
    });
  });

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
