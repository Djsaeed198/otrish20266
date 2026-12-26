/* ============================================================
   دکمهٔ شناور واتساپ اتریش‌نشین
   مستقل از باندل ری‌اکت؛ پیام آماده بر اساس صفحهٔ فعلی ساخته می‌شود.
   ============================================================ */
(function () {
  'use strict';

  if (window.__otrWhatsAppReady) return;
  window.__otrWhatsAppReady = true;

  var PHONE = '436889763256';

  var ICON = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="#fff" d="M16 3.2C8.9 3.2 3.2 8.9 3.2 16c0 2.3.6 4.4 1.7 6.4L3.2 28.8l6.6-1.7c1.9 1 4 1.6 6.2 1.6 7.1 0 12.8-5.7 12.8-12.8S23.1 3.2 16 3.2Zm0 23.3c-2 0-3.9-.5-5.5-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.4 10.4 0 0 1 5.5 16C5.5 10.2 10.2 5.5 16 5.5S26.5 10.2 26.5 16 21.8 26.5 16 26.5Zm5.8-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.1s-.8 1-1 1.2-.4.2-.7.1a8.5 8.5 0 0 1-2.5-1.5 9.4 9.4 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5s0-.4 0-.5-.7-1.6-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2.1 3.2 5.1 4.5 2.6 1.1 3.1.9 3.7.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.3.2-1.4-.1-.2-.3-.2-.6-.3Z"/></svg>';

  var CSS = [
    '.otr-wa{position:fixed;right:16px;z-index:46;display:inline-flex;align-items:center;gap:8px;height:54px;padding:0 14px;border-radius:999px;background:#25d366;color:#fff;font-family:Vazirmatn,system-ui,-apple-system,sans-serif;font-size:13px;font-weight:800;line-height:1;text-decoration:none;box-shadow:0 12px 28px -10px rgba(0,0,0,.45);direction:rtl;transition:transform .18s ease,box-shadow .18s ease}',
    '.otr-wa:hover,.otr-wa:focus-visible{transform:translateY(-2px);box-shadow:0 16px 32px -12px rgba(0,0,0,.5);color:#fff;outline:none}',
    '.otr-wa svg{width:26px;height:26px;flex:none;display:block}',
    '.otr-wa-label{white-space:nowrap}',
    '@media(max-width:640px){.otr-wa{right:12px;width:52px;height:52px;padding:0;justify-content:center}.otr-wa-label{display:none}}',
    '@media(prefers-reduced-motion:reduce){.otr-wa{transition:none}.otr-wa:hover,.otr-wa:focus-visible{transform:none}}'
  ].join('');

  function tidy(value) {
    return String(value || '').replace(/\u200c/g, '\u200c').replace(/\s+/g, ' ').trim();
  }

  function heading() {
    var h1 = document.querySelector('#root h1, main h1, article h1, h1');
    var text = h1 ? tidy(h1.textContent) : '';
    if (!text) {
      var raw = String(document.title || '').split('|')[0];
      text = tidy(raw);
    }
    return text;
  }

  function message() {
    var path = (location.pathname || '/').replace(/\/+$/, '') || '/';
    var title = heading();

    if (path.indexOf('/article/') === 0) {
      return 'سلام، دربارهٔ مقالهٔ «' + title + '» در اتریش‌نشین سؤال داشتم.\n' + location.origin + location.pathname;
    }
    if (path === '/articles') {
      return 'سلام، از آرشیو مقالات اتریش‌نشین پیام می‌دهم؛ برای انتخاب مسیر مناسب راهنمایی می‌خواهم.';
    }
    if (path.indexOf('/guide/') === 0) {
      return 'سلام، دربارهٔ راهنمای «' + title + '» در اتریش‌نشین سؤال داشتم.';
    }
    if (path === '/') {
      return 'سلام، می‌خواهم دربارهٔ مهاجرت و زندگی در اتریش مشورت بگیرم.';
    }
    if (title) {
      return 'سلام، دربارهٔ «' + title + '» در اتریش‌نشین سؤال داشتم.';
    }
    return 'سلام، از اتریش‌نشین پیام می‌دهم و راهنمایی می‌خواهم.';
  }

  function waHref() {
    return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(message());
  }

  /* دکمهٔ داخل کارت «ابزار کاربردی مرتبط» مقاله هم از همین پیام استفاده می‌کند */
  window.__otrWaHref = waHref;

  /* دکمه بالای قرص «ارزیابی رایگان» می‌نشیند تا روی هم نیفتند */
  var lastBottom = -1;
  function place() {
    var btn = document.getElementById('otr-wa');
    if (!btn || btn.style.display === 'none') return;
    var bottom = 18;
    var pill = document.getElementById('otrish-assess-pill');
    if (pill) {
      var rect = pill.getBoundingClientRect();
      if (rect.height) bottom = Math.max(18, Math.round(window.innerHeight - rect.top + 10));
    }
    if (bottom === lastBottom && btn.style.bottom === bottom + 'px') return;
    lastBottom = bottom;
    btn.style.bottom = bottom + 'px';
  }

  function mount() {
    if (!document.body || document.getElementById('otr-wa')) return;

    var style = document.createElement('style');
    style.id = 'otr-wa-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var link = document.createElement('a');
    link.id = 'otr-wa';
    link.className = 'otr-wa';
    link.href = waHref();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'گفت‌وگو در واتساپ با اتریش‌نشین');
    link.innerHTML = ICON + '<span class="otr-wa-label">واتساپ</span>';
    link.addEventListener('click', function () {
      /* مسیر ممکن است بدون بارگذاری صفحه عوض شده باشد (اپ تک‌صفحه‌ای) */
      link.href = waHref();
    });
    ['focus', 'pointerenter', 'touchstart', 'mousedown', 'contextmenu'].forEach(function (type) {
      link.addEventListener(type, function () { link.href = waHref(); }, { passive: true });
    });

    document.body.appendChild(link);
    refresh();
    place();

    /* اپ تک‌صفحه‌ای محتوای مقاله را بعد از تغییر مسیر می‌سازد؛
       با هر تغییر DOM وضعیت دکمه را دوباره می‌سنجیم. */
    if (window.MutationObserver) {
      var scheduled = false;
      var observer = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        setTimeout(function () { scheduled = false; refresh(); }, 400);
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    setTimeout(place, 600);
    setTimeout(place, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  /* در اپ تک‌صفحه‌ای نشانی بدون بارگذاری عوض می‌شود؛ لینک را هم‌زمان تازه نگه می‌داریم */
  var lastPath = '';
  var lastHide = null;
  var scanCount = 0;
  function refresh() {
    var btn = document.getElementById('otr-wa');
    if (!btn) return;
    var href = waHref();
    if (btn.getAttribute('href') !== href) btn.href = href;
    var path = location.pathname || '';
    if (path !== lastPath) { lastPath = path; scanCount = 0; }
    /* در صفحهٔ مقاله دکمهٔ واتساپ داخل کارت ابزارهاست؛ فقط وقتی آنجا
       واقعاً رندر شده، دکمهٔ شناور را پنهان می‌کنیم. اسکن فقط چند بار
       اول انجام می‌شود تا روی هر تغییر DOM کل لینک‌ها پیمایش نشوند. */
    var hide = lastHide === true;
    if (/^\/article\//.test(path) && !hide && scanCount < 6) {
      scanCount++;
      var links = document.querySelectorAll('#root a, article a');
      for (var i = 0; i < links.length; i++) {
        if (links[i].textContent && links[i].textContent.indexOf('گفت‌وگو در واتساپ') !== -1) { hide = true; break; }
      }
    }
    if (lastHide !== hide) {
      lastHide = hide;
      btn.style.display = hide ? 'none' : '';
      /* همان کارت، دکمهٔ «ارزیابی رایگان» را هم دارد؛ قرص شناور در مقاله لازم نیست */
      var pill = document.getElementById('otrish-assess-pill');
      if (pill) pill.style.display = hide ? 'none' : '';
      place();
    }
  }

  ['pushState', 'replaceState'].forEach(function (method) {
    var original = history[method];
    if (typeof original !== 'function') return;
    history[method] = function () {
      var result = original.apply(this, arguments);
      setTimeout(refresh, 0);
      return result;
    };
  });

  /* روتر خود اپ ممکن است pushState را دوباره بپیچد؛ این مسیر پشتیبان
     لینک را پس از هر جابه‌جایی داخلی تازه نگه می‌دارد. */
  var lastUrl = location.href;
  setInterval(function () {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    refresh();
  }, 1200);

  window.addEventListener('resize', place);
  window.addEventListener('orientationchange', place);
  window.addEventListener('popstate', refresh);
  window.addEventListener('pageshow', refresh);
})();
