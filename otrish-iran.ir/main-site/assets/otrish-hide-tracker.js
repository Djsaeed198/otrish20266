/* حذف بخش «داشبورد ابری محرمانه اتریش‌نشین» (صفحهٔ پایشگر پرونده) از همهٔ صفحه‌ها */
(function () {
  'use strict';
  var BADGE = 'داشبورد ابری محرمانه اتریش‌نشین';

  function strip() {
    var all = document.querySelectorAll('span, p, div, h1, h2, h3');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.childElementCount !== 0) continue;
      if ((el.textContent || '').trim() !== BADGE) continue;
      var card = el.closest('div[class*="rounded-3xl"]') || el.closest('section');
      if (!card) {
        var node = el;
        for (var up = 0; up < 4 && node.parentElement; up++) node = node.parentElement;
        card = node;
      }
      if (card && card.parentNode) card.parentNode.removeChild(card);
    }
  }

  function start() {
    strip();
    if (!window.MutationObserver) return;
    var timer = null;
    new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; strip(); }, 250);
    }).observe(document.body, { childList: true, subtree: true });
    var ticks = 0;
    var tick = setInterval(function () { strip(); if (++ticks > 20) clearInterval(tick); }, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  window.addEventListener('load', strip);
})();
