(function () {
  var root = document.documentElement;
  var toggle = document.querySelector('.theme-toggle');
  var COLORS = { light: '#F6F7F9', dark: '#121417' };

  function current() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.setAttribute('content', COLORS[theme]);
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

  var media = window.matchMedia('(prefers-color-scheme: dark)');
  function onSystemChange(e) {
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) apply(e.matches ? 'dark' : 'light');
  }
  if (media.addEventListener) media.addEventListener('change', onSystemChange);
  else if (media.addListener) media.addListener(onSystemChange);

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
})();
