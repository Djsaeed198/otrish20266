/* مدیریت نمایش دکمه‌های شناور در نمای هیروی صفحهٔ اصلی.
   تا وقتی پوستهٔ استاتیک یا هیروی React در صفحه دیده می‌شود، کلاس
   otr-hero-inview روی html گذاشته می‌شود تا در موبایل دکمه‌های شناور
   (ارزیابی، جعبه‌ابزار، واتساپ) روی دکمه‌های هیرو نیفتند. */
(function () {
  'use strict';
  var html = document.documentElement;
  var vis = { pre: false, top: false };

  function sync() {
    html.classList.toggle('otr-hero-inview', !!(vis.pre || vis.top));
  }

  function watch(el, key) {
    if (!el || el.__otrHeroWatch) return;
    el.__otrHeroWatch = true;
    var r = el.getBoundingClientRect();
    vis[key] = r.bottom > 0 && r.top < (window.innerHeight || 0);
    sync();
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          vis[key] = entries[i].isIntersecting && el.isConnected;
        }
        sync();
      }, { threshold: 0.02 });
      io.observe(el);
    } else {
      var check = function () {
        var b = el.getBoundingClientRect();
        vis[key] = b.bottom > 0 && b.top < (window.innerHeight || 0);
        sync();
      };
      window.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
    }
  }

  function scan() {
    watch(document.getElementById('otr-prehero'), 'pre');
    watch(document.getElementById('top'), 'top');
  }

  scan();
  document.addEventListener('DOMContentLoaded', scan);
  window.addEventListener('load', scan);
  setTimeout(scan, 600);
  setTimeout(scan, 2000);
  if ('MutationObserver' in window) {
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: false });
    var root = document.getElementById('root');
    if (root) new MutationObserver(scan).observe(root, { childList: true, subtree: false });
  }
})();
