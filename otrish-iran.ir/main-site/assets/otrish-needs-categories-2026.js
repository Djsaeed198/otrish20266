(function () {
  var roots = document.querySelectorAll('[data-ncat]');
  for (var i = 0; i < roots.length; i++) {
    (function (root) {
      var q = root.querySelector('[data-nc-q]');
      var cat = root.querySelector('[data-nc-cat]');
      var dist = root.querySelector('[data-nc-dist]');
      var cards = root.querySelectorAll('[data-nc-card]');
      var count = root.querySelector('[data-nc-count]');
      var empty = root.querySelector('[data-nc-empty]');
      if (!cards.length) return;
      function apply() {
        var term = (q && q.value ? q.value : '').trim().toLowerCase();
        var c = cat ? cat.value : '';
        var d = dist ? dist.value : '';
        var shown = 0;
        for (var j = 0; j < cards.length; j++) {
          var el = cards[j];
          var text = el.getAttribute('data-text') || '';
          var ok = (!term || text.indexOf(term) > -1) &&
            (!c || el.getAttribute('data-cat') === c) &&
            (!d || el.getAttribute('data-dist') === d);
          el.hidden = !ok;
          if (ok) shown++;
        }
        if (count) count.textContent = shown.toLocaleString('fa-IR');
        if (empty) empty.hidden = shown > 0;
      }
      [q, cat, dist].forEach(function (el) {
        if (!el) return;
        el.addEventListener('input', apply);
        el.addEventListener('change', apply);
      });
      apply();
    })(roots[i]);
  }
})();
