/* بارگذاری تگ‌های شخص ثالث بعد از نمایش محتوای اصلی.
   هدف: تگ‌های بازاریابی نباید در مسیر رندر اولیه (FCP/LCP) باشند.
   تنظیم‌ها از data-attribute روی همین اسکریپت خوانده می‌شوند. */
(function () {
  var self = document.currentScript || document.querySelector('script[data-otr-tags]');
  if (!self || !self.dataset) return;
  var d = self.dataset;
  var started = false;

  function addScript(src) {
    var el = document.createElement('script');
    el.async = true;
    el.src = src;
    document.head.appendChild(el);
  }

  function boot() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    /* خود صفحه config را در dataLayer می‌ریزد؛ اینجا فقط اسکریپت اضافه می‌شود
       تا هیت دوگانه ساخته نشود. */
    if (d.ga4) addScript('https://www.googletagmanager.com/gtm.js?id=' + d.ga4);
    if (d.ads) addScript('https://www.googletagmanager.com/gtag/js?id=' + d.ads);
    if (d.clarity) {
      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, 'clarity', 'script', d.clarity);
    }
  }

  function schedule() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(boot, { timeout: 2500 });
    } else {
      setTimeout(boot, 1800);
    }
  }

  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
})();
