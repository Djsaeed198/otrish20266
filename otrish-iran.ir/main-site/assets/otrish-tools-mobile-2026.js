/* در موبایل، دکمه‌های بالای هیرو (محاسبه‌گر حقوق و تمکن، پایشگر MA35 و نامه‌نگار،
 * شروع ارزیابی هوشمند) و کارت‌های ابزار زیر آن در یک شبکهٔ دوستونهٔ پیوسته و بدون
 * فاصله قرار می‌گیرند. صفحه‌های تکراری از کارت‌های زیر حذف شده‌اند و در نتیجه
 * ۱۰ دکمه در ۵ ردیف بدون فاصله نمایش داده می‌شود. استایل شبکه در خود HTML
 * صفحهٔ اصلی (index.html) تعریف شده و این اسکریپت فقط کلاس‌های لازم را به
 * بخش‌های ساخته‌شده توسط React اضافه یا در دسکتاپ حذف می‌کند.
 *
 * نکتهٔ سرعت: تبدیل باید پیش از نخستین رنگ‌آمیزی همان بخش انجام شود، وگرنه
 * کاربر یک جهش چیدمان (CLS) می‌بیند؛ برای همین از MutationObserver استفاده
 * می‌شود که پیش از نقاشی همان فریم اجرا می‌شود. */
(function () {
  'use strict';

  if (location.pathname !== '/' && location.pathname !== '/index.html') return;

  var MOBILE = '(max-width: 767px)';
  var FULL_LABEL = '۱۲ ابزار هوشمند — به چپ و راست بکشید';
  var SHORT_LABEL = '۱۲ ابزار هوشمند';
  var CLASS = 'otr-tools-stack';
  var COLS_CLASS = 'otr-hero-cols';
  var ACT_CLASS = 'otr-hero-actions';
  var LABEL_CLASS = 'otr-hero-label';

  function findParts() {
    var span = null;
    var spans = document.querySelectorAll('span');
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      if (s.children.length) continue;
      var t = (s.textContent || '').trim();
      if (t === FULL_LABEL || t === SHORT_LABEL) { span = s; break; }
    }
    if (!span) return null;
    var row = span.parentElement;
    var col = row && row.parentElement;
    var slider = col && col.querySelector(':scope > .mobile-swipe-slider');
    if (!slider || slider.children.length < 7) return null;
    var cols = col.parentElement;
    var left = cols && cols.children[0];
    var act = left && (left.querySelector(':scope > div.mt-6') || left.lastElementChild);
    if (!act || act.tagName !== 'DIV') return null;
    return { span: span, row: row, slider: slider, cols: cols, act: act };
  }

  function hideArrows(row) {
    var buttons = row.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].style.display !== 'none') buttons[i].style.display = 'none';
    }
  }

  function showArrows(row) {
    var buttons = row.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].style.display === 'none') buttons[i].style.removeProperty('display');
    }
  }

  var cached = null;

  function apply() {
    var parts = cached && cached.slider.isConnected ? cached : findParts();
    if (!parts) { cached = null; return false; }
    cached = parts;
    var mobile = window.matchMedia(MOBILE).matches;

    if (mobile) {
      parts.cols.classList.add(COLS_CLASS);
      parts.act.classList.add(ACT_CLASS);
      parts.row.classList.add(LABEL_CLASS);
      parts.slider.classList.add(CLASS);
      if (parts.span.textContent !== SHORT_LABEL) parts.span.textContent = SHORT_LABEL;
      hideArrows(parts.row);
    } else {
      parts.cols.classList.remove(COLS_CLASS);
      parts.act.classList.remove(ACT_CLASS);
      parts.row.classList.remove(LABEL_CLASS);
      parts.slider.classList.remove(CLASS);
      if (parts.span.textContent !== FULL_LABEL) parts.span.textContent = FULL_LABEL;
      showArrows(parts.row);
    }
    return true;
  }

  apply();

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      queued = false;
      apply();
    });
  }

  if ('MutationObserver' in window) {
    var mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 15000);
  }

  var tries = 0;
  var timer = window.setInterval(function () {
    if (apply() || ++tries >= 12) window.clearInterval(timer);
  }, 1000);

  var mq = window.matchMedia(MOBILE);
  var onChange = function () { apply(); };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
  else if (mq.addListener) mq.addListener(onChange);
})();
