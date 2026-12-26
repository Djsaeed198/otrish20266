/* کارت پادکست مقاله.
   جای کارت: درست زیر جعبهٔ «خلاصه اجرایی و پاسخ سریع»؛ اگر آن جعبه نبود،
   زیر تیتر مقاله. سرور کارت را در HTML اولیه می‌گذارد، ولی React محتوای
   #root را از نو می‌سازد. این اسکریپت کارت را یک بار و در جای نهایی می‌گذارد
   و دیگر جابه‌جا نمی‌کند، چون هر جابه‌جایی باعث پرش صفحه (CLS) می‌شود. */
(function () {
  var dataEl = document.getElementById('otr-podcast-data');
  if (!dataEl) return;
  var payload = null;
  try { payload = JSON.parse(dataEl.textContent || '{}'); } catch (e) { return; }
  if (!payload || !payload.html) return;

  var card = null;
  var waitDone = false;
  var placing = false;
  /* اگر جعبهٔ خلاصه تا این زمان ساخته نشد، کارت زیر تیتر می‌رود. */
  setTimeout(function () { waitDone = true; }, 8000);

  if (payload.css && !document.getElementById('otr-podcast-style')) {
    var style = document.createElement('style');
    style.id = 'otr-podcast-style';
    style.textContent = payload.css;
    (document.head || document.documentElement).appendChild(style);
  }

  function build() {
    var holder = document.createElement('div');
    holder.innerHTML = payload.html;
    return holder.firstElementChild;
  }

  /* جعبهٔ خلاصه اجرایی (BLUF Box) که React می‌سازد. */
  function blufBox(root) {
    var nodes = root.querySelectorAll('span, div, h2, h3, strong, p');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.childElementCount) continue;
      if ((el.textContent || '').indexOf('خلاصه اجرایی') === -1) continue;
      var box = el.parentElement && el.parentElement.parentElement;
      if (box && box.parentElement) return box;
    }
    return null;
  }

  function insert() {
    if (placing) return true;
    if (document.getElementById('otr-podcast-card')) return true;
    var root = document.getElementById('root');
    if (!root) return false;
    placing = true;
    try {
      var box = blufBox(root);
      if (box && box.parentElement) {
        if (!card) card = build();
        if (!card) return false;
        box.parentElement.insertBefore(card, box.nextSibling);
        return true;
      }
      /* بدون جعبهٔ خلاصه: فقط بعد از پایان زمان انتظار، زیر تیتر. */
      if (!waitDone) return false;
      var article = root.querySelector('article') || root;
      var h1 = article.querySelector('h1');
      if (!h1) return false;
      if (!card) card = build();
      if (!card) return false;
      h1.parentElement.insertBefore(card, h1.nextSibling);
      return true;
    } finally {
      placing = false;
    }
  }

  var tries = 0;
  function tick() {
    if (insert()) return;
    tries += 1;
    if (tries > 50) waitDone = true;
    if (tries < 80) setTimeout(tick, 200);
  }
  tick();

  /* اگر React بعداً کارت را پاک کرد، فقط یک بار دوباره گذاشته می‌شود. */
  var root = document.getElementById('root');
  if (root && window.MutationObserver) {
    var pending = false;
    var checks = 0;
    var observer = new MutationObserver(function () {
      checks += 1;
      if (checks > 400) { observer.disconnect(); return; }
      if (pending || document.getElementById('otr-podcast-card')) return;
      pending = true;
      setTimeout(function () { pending = false; insert(); }, 250);
    });
    observer.observe(root, { childList: true, subtree: true });
  }
})();
