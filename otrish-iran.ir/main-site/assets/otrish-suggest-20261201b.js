/* پیشنهاد مطالعه در صفحهٔ آرشیو مقالات (اتریش‌نشین)
   این بلوک بیرون از درخت React و بعد از شبکهٔ کارت‌ها تزریق می‌شود تا با
   تغییر فیلترها حذف نشود. */
(function () {
  'use strict';
  if (window.__otrishSuggestLoaded) return;
  window.__otrishSuggestLoaded = true;

  var path = location.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/articles') return;

  var STYLE_ID = 'otrish-suggest-style';
  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#otrish-suggest{margin:34px auto 0;max-width:80rem;padding:0 16px}' +
      '@media(min-width:640px){#otrish-suggest{padding:0 24px}}' +
      '@media(min-width:1024px){#otrish-suggest{padding:0 32px}}' +
      '#otrish-suggest .os-box{border:1px solid #e3ddd3;border-radius:24px;background:#fff;padding:22px}' +
      '#otrish-suggest h2{margin:0;font-size:18px;font-weight:800;color:#102a2e}' +
      '#otrish-suggest .os-sub{margin:4px 0 0;font-size:12.5px;color:#5a6c70;line-height:1.9}' +
      '#otrish-suggest .os-grid{margin-top:16px;display:grid;grid-template-columns:1fr;gap:12px}' +
      '@media(min-width:640px){#otrish-suggest .os-grid{grid-template-columns:1fr 1fr}}' +
      '@media(min-width:1024px){#otrish-suggest .os-grid{grid-template-columns:repeat(3,1fr)}}' +
      '#otrish-suggest a.os-card{display:block;text-decoration:none;border:1px solid #ece7df;border-radius:16px;background:#fbfaf7;padding:14px 16px;transition:background .15s,border-color .15s}' +
      '#otrish-suggest a.os-card:hover{background:#fff;border-color:rgba(16,42,46,.35)}' +
      '#otrish-suggest .os-thumb{display:block;margin:-14px -16px 12px;aspect-ratio:16/9;overflow:hidden;border-radius:16px 16px 0 0;background:#f2ede4}' +
      '#otrish-suggest .os-thumb img{display:block;width:100%;height:100%;object-fit:contain}' +
      '#otrish-suggest .os-cat{font-size:11px;font-weight:800;color:#9a3412}' +
      '#otrish-suggest .os-title{margin:6px 0 0;font-size:13.5px;font-weight:800;color:#102a2e;line-height:1.8}' +
      '#otrish-suggest .os-meta{margin:8px 0 0;font-size:11px;color:#5a6c70}' +
      '#otrish-suggest .os-all{display:inline-block;margin-top:14px;font-size:12px;font-weight:800;color:#c8102e;text-decoration:none}';
    document.head.appendChild(st);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(articles) {
    if (document.getElementById('otrish-suggest')) return;
    var seen = {}, picks = [];
    // جامع‌ترین راهنماها از دسته‌های مختلف؛ پیشنهاد شروع برای تازه‌واردها
    articles.slice().sort(function (a, b) { return (b.readingMinutes || 0) - (a.readingMinutes || 0); })
      .forEach(function (a) {
        if (picks.length >= 6) return;
        if (!a || !a.slug || !a.title) return;
        if (a.id && a.id.indexOf('news-') === 0) return;
        var key = a.category || 'other';
        if (seen[key]) return;
        seen[key] = 1;
        picks.push(a);
      });

    var host = document.querySelector('#root main > div') || document.querySelector('#root main');
    if (!host) return;
    // ترجیح: درست بالای شبکهٔ کارت‌ها تا پیشنهادها در دید اول باشند
    var firstCard = document.querySelector('#root main a[href^="/article/"]');
    var grid = firstCard && firstCard.closest('section');

    var box = document.createElement('section');
    box.id = 'otrish-suggest';
    box.setAttribute('aria-labelledby', 'otrish-suggest-title');
    box.innerHTML =
      '<div class="os-box"><div><h2 id="otrish-suggest-title">پیشنهاد اتریش‌نشین برای مطالعهٔ بعدی</h2>' +
      '<p class="os-sub">اگر تازه شروع کرده‌اید، این راهنماهای جامع نقطهٔ شروع خوبی هستند؛ هر کدام به منابع رسمی اتریش و ابزارهای محاسبه متصل است.</p></div>' +
      '<div class="os-grid">' +
      picks.map(function (a) {
        return '<a class="os-card" href="/article/' + encodeURIComponent(a.slug) + '">' +
          (a.heroImage ? '<span class="os-thumb"><img src="' + esc(a.heroImage) + '" alt="' + esc(a.heroImageAlt || a.title) + '" loading="lazy" decoding="async" width="800" height="450"></span>' : '') +
          '<span class="os-cat">' + esc(a.categoryLabel || 'مقالهٔ اتریش') + '</span>' +
          '<div class="os-title">' + esc(a.title) + '</div>' +
          '<div class="os-meta">' + (a.readingMinutes ? esc(a.readingMinutes) + ' دقیقه مطالعه' : 'راهنمای کاربردی') + '</div></a>';
      }).join('') +
      '</div>' +
      '<a class="os-all" href="/guide/">همهٔ راهنماهای جامع ۲۰۲۶ ←</a></div>';
    if (grid && grid.parentElement) grid.parentElement.insertBefore(box, grid);
    else host.appendChild(box);
  }

  function boot() {
    if (document.getElementById('otrish-suggest')) return true;
    var host = document.querySelector('#root main > div');
    if (!host) return false;
    addStyle();
    fetch('/data/articles-index.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { if (data && Array.isArray(data.articles)) render(data.articles); })
      .catch(function () {});
    return true;
  }

  function start() {
    if (boot()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (boot() || tries > 40) clearInterval(timer);
    }, 250);
    window.addEventListener('popstate', function () {
      var t = 0;
      var p = setInterval(function () { if (boot() || ++t > 20) clearInterval(p); }, 250);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
