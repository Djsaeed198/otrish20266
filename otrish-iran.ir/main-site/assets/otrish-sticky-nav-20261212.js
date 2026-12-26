/* نوار بالای سایت (تیتر خبری و منوی اصلی) در همهٔ صفحه‌ها هنگام اسکرول ثابت
   می‌ماند، به‌جز صفحهٔ اصلی. صفحهٔ اصلی با کلاس otr-home روی <html> مشخص
   می‌شود. ارتفاع نوار خبری در متغیر --otr-ticker-h نگه داشته می‌شود تا منو
   دقیقاً زیر آن بنشیند. */
(function () {
  'use strict';
  var STYLE_ID = 'otr-sticky-nav-style';
  var CSS = [
    '#otr-ticker{position:sticky;top:0;z-index:60}',
    'html:not(.otr-home) header.sticky.top-0{top:var(--otr-ticker-h,0px)}',
    'html.otr-home header.sticky.top-0{position:static!important;top:auto!important}',
    'html.otr-home #otr-ticker{position:relative!important;top:auto!important}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function isHome() {
    var path = String(location.pathname || '/').replace(/\/+$/, '');
    return path === '';
  }

  function syncTickerHeight(home) {
    if (home === undefined) home = isHome();
    /* در صفحهٔ اصلی نوار بالای سایت ثابت نیست؛ خواندن offsetHeight لازم نیست. */
    if (home) {
      if (document.documentElement.style.getPropertyValue('--otr-ticker-h') !== '0px') {
        document.documentElement.style.setProperty('--otr-ticker-h', '0px');
      }
      return;
    }
    var ticker = document.getElementById('otr-ticker');
    var height = 0;
    if (ticker && getComputedStyle(ticker).display !== 'none') height = ticker.offsetHeight || 0;
    if (document.documentElement.style.getPropertyValue('--otr-ticker-h') !== height + 'px') {
      document.documentElement.style.setProperty('--otr-ticker-h', height + 'px');
    }
  }

  function tick() {
    ensureStyle();
    var home = isHome();
    if (document.documentElement.classList.contains('otr-home') !== home) {
      document.documentElement.classList.toggle('otr-home', home);
    }
    syncTickerHeight(home);
  }

  /* با رفتن از صفحهٔ اصلی به مقاله (بدون بارگذاری دوباره) هم کلاس به‌روز شود. */
  function wrapHistory(name) {
    var original = history[name];
    if (typeof original !== 'function') return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      setTimeout(tick, 0);
      return result;
    };
  }
  wrapHistory('pushState');
  wrapHistory('replaceState');
  window.addEventListener('popstate', function () { setTimeout(tick, 0); });
  window.addEventListener('resize', syncTickerHeight);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();

  /* نوار خبری ممکن است کمی دیرتر ساخته شود؛ ارتفاعش را دنبال می‌کنیم. */
  var stable = 0;
  var ticks = 0;
  var timer = setInterval(function () {
    ticks += 1;
    tick();
    if (document.getElementById('otr-ticker')) stable += 1;
    if ((isHome() && ticks >= 2) || stable >= 4 || ticks > 30) clearInterval(timer);
  }, 600);
})();
