/* برچسب‌های پایان مقاله در صفحهٔ هر مطلب (اتریش‌نشین)
   نسخهٔ سرور-رندرشده برچسب‌ها را دارد؛ این اسکریپت همان بلوک را برای
   بازدیدکننده هم نمایش می‌دهد و اگر ری‌اکت صفحه را دوباره ساخت، دوباره
   تزریق می‌کند. */
(function () {
  'use strict';
  if (window.__otrishArticleEnhance) return;
  window.__otrishArticleEnhance = true;

  var STYLE_ID = 'otrish-article-tags-style';
  var current = { slug: '', tags: null, loading: false };

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#otrish-article-tags{margin:28px 0;border:1px solid #e3ddd3;border-radius:20px;background:#fff;padding:20px 22px}' +
      '#otrish-article-tags h2{margin:0;font-size:17px;font-weight:800;color:#102a2e}' +
      '#otrish-article-tags .ot-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}' +
      '#otrish-article-tags .ot-brand{border-radius:99px;background:#faf1dc;color:#9a3412;padding:4px 12px;font-size:11px;font-weight:800}' +
      '#otrish-article-tags p{margin:6px 0 0;font-size:12.5px;line-height:1.9;color:#5a6c70}' +
      '#otrish-article-tags .ot-list{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px}' +
      '#otrish-article-tags .ot-chip{border:1px solid #e3ddd3;border-radius:99px;background:#fbfaf7;color:#144f62;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none;display:inline-block}' +
      '#otrish-article-tags .ot-chip:hover{background:#f2ece1;border-color:#c9c0af}';
    document.head.appendChild(st);
  }

  function slugFromPath() {
    var m = location.pathname.match(/^\/article\/([^/]+)\/?$/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function build(tags) {
    var sec = document.createElement('section');
    sec.id = 'otrish-article-tags';
    sec.setAttribute('aria-label', 'برچسب‌های موضوعی این مقاله');
    sec.innerHTML =
      '<div class="ot-top"><h2>برچسب‌ها و موضوعات این مطلب</h2><span class="ot-brand">#اتریش‌نشین</span></div>' +
      '<p>با این برچسب‌ها سریع‌تر موضوع را در آرشیو پیدا کنید و برای دیگران هم بفرستید.</p>' +
      '<div class="ot-list">' + tags.map(function (t) {
        return '<a class="ot-chip" href="/tag/' + encodeURIComponent(String(t).trim()) + '">#' + esc(t) + '</a>';
      }).join('') + '</div>';
    return sec;
  }

  function place(tags) {
    if (document.getElementById('otrish-article-tags')) return true;
    var faq = document.getElementById('faq');
    var host = faq && faq.parentElement;
    if (!host) {
      var h1 = document.querySelector('#root h1');
      host = h1 && h1.closest('main');
      if (host && host.querySelector('#article-tags, #otrish-article-tags')) return true;
    }
    if (!host) return false;
    addStyle();
    var sec = build(tags);
    if (faq && faq.parentElement === host) host.insertBefore(sec, faq);
    else host.appendChild(sec);
    return true;
  }

  function load(slug) {
    if (current.loading) return;
    current.slug = slug;
    current.loading = true;
    fetch('/data/articles/' + encodeURIComponent(slug) + '.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        current.loading = false;
        if (!data || !Array.isArray(data.tags) || !data.tags.length) { current.slug = ''; return; }
        current.tags = data.tags;
        place(current.tags);
      })
      .catch(function () { current.loading = false; current.slug = ''; });
  }

  function tick() {
    var slug = slugFromPath();
    if (!slug) return;
    if (slug !== current.slug) {
      current.slug = slug;
      current.tags = null;
      var old = document.getElementById('otrish-article-tags');
      if (old) old.remove();
      load(slug);
      return;
    }
    if (current.tags) place(current.tags);
    else load(slug);
  }

  var observer = new MutationObserver(function () { tick(); });
  function start() {
    tick();
    observer.observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
    setInterval(tick, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
