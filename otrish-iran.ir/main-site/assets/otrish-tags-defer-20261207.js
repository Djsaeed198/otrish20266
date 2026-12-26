/* بارگذاری تگ‌های شخص ثالث بعد از اینکه صفحه آرام شد.
   نسخهٔ ۲۰۲۶-۱۲-۰۷: به‌جای رویداد load، تا اولین تعامل کاربر یا ۳٫۵ ثانیه بعد از
   load صبر می‌کند و Clarity آخر از همه می‌آید. این سه اسکریپت در موبایل سه وظیفهٔ
   طولانی می‌ساختند و بیشتر بار TBT را می‌گذاشتند.
   تنظیم‌ها از data-attribute روی همین اسکریپت خوانده می‌شوند. */
(function () {
  var self = document.currentScript || document.querySelector('script[data-otr-tags]');
  if (!self || !self.dataset) return;
  var d = self.dataset;
  var started = false;
  var armed = false;

  function addScript(src) {
    var el = document.createElement('script');
    el.async = true;
    el.src = src;
    document.head.appendChild(el);
  }

  /* Ahrefs هم مثل GA/Clarity بعد از آرام‌شدن صفحه (تعامل کاربر یا تأخیر data-delay) می‌آید؛
     اسکریپت آن data-key را از خود تگ می‌خواند. */
  function loadAhrefs() {
    var el = document.createElement('script');
    el.async = true;
    el.setAttribute('data-key', d.ahrefs);
    el.src = 'https://analytics.ahrefs.com/analytics.js';
    document.head.appendChild(el);
  }

  function loadClarity() {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', d.clarity);
  }

  function boot() {
    if (started) return;
    started = true;
    /* خود صفحه config را در dataLayer می‌ریزد؛ اینجا فقط اسکریپت اضافه می‌شود
       تا هیت دوگانه ساخته نشود. */
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    if (d.ahrefs) loadAhrefs();
    if (d.ga4) addScript('https://www.googletagmanager.com/gtm.js?id=' + d.ga4);
    if (d.ads) addScript('https://www.googletagmanager.com/gtag/js?id=' + d.ads);
    if (d.clarity) {
      /* Clarity تنها زمانی که گوگل هم بار می‌شود، با فاصله می‌آید تا دو وظیفهٔ
         طولانی روی هم سوار نشوند. */
      if (d.ga4 || d.ads) setTimeout(loadClarity, 900);
      else loadClarity();
    }
  }

  function whenIdle(fn, timeout) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: timeout });
    else setTimeout(fn, Math.min(timeout, 1200));
  }

  var events = ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown'];

  function onInteract() {
    disarm();
    whenIdle(boot, 1500);
  }

  function disarm() {
    if (!armed) return;
    armed = false;
    for (var i = 0; i < events.length; i++) window.removeEventListener(events[i], onInteract);
  }

  function arm() {
    armed = true;
    for (var i = 0; i < events.length; i++) window.addEventListener(events[i], onInteract, { passive: true });
    var delay = parseInt(d.delay || '3500', 10);
    setTimeout(function () { disarm(); whenIdle(boot, 2000); }, delay);
  }

  if (document.readyState === 'complete') arm();
  else window.addEventListener('load', arm, { once: true });
})();
