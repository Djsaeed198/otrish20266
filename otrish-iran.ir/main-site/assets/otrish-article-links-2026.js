/* ==========================================================================
   اتریش‌نشین — لینک صفحه‌های تخصصی مهاجرت در مقاله‌ها
   روی صفحه‌های مقاله‌ای اقامت/RWR/بلوکارت، یک بلوک «صفحه‌های تخصصی مرتبط» با
   پنج لینک متنی به انتهای ستون مقاله اضافه می‌کند. نسخهٔ سرور-رندرشده هم در
   articles-prerender.json همین بلوک را دارد؛ اگر آن نسخه در صفحه مانده باشد،
   دوباره اضافه نمی‌شود.
   ========================================================================== */
(function () {
  'use strict';

  var KEYWORDS = ['اقامت', 'کارت_قرمز', 'بلوکارت'];

  var HTML =
    '<section class="otrish-related-links" data-otr-al="1" style="margin:34px 0 0;padding:20px 22px;' +
    'border:1px solid #e6dfd2;border-radius:16px;background:#fbf7ef;direction:rtl;text-align:right">' +
    '<h2 style="margin:0 0 8px;font-size:18px;color:#102a2e">صفحه‌های تخصصی مرتبط</h2>' +
    '<p style="margin:0;color:#4d6064;font-size:13.5px;line-height:2">' +
    'اگر می‌خواهید همین مسیر را دقیق‌تر ببینید، این صفحه‌ها را پیشنهاد می‌کنیم: ' +
    '<a href="/immigration-compare" style="color:#9e1b22;font-weight:700">جدول مقایسهٔ ۱۲ مسیر اقامت اتریش</a>، ' +
    '<a href="/immigration-tools" style="color:#9e1b22;font-weight:700">میز ابزار محاسباتی (حقوق، امتیاز RWR، تمکن مالی و MA35)</a>، ' +
    '<a href="/immigration-glossary" style="color:#9e1b22;font-weight:700">واژه‌نامهٔ حقوقی مهاجرت</a>، ' +
    '<a href="/immigration-calendar" style="color:#9e1b22;font-weight:700">تقویم تعطیلات رسمی ۲۰۲۶</a> و ' +
    '<a href="/immigration-cities" style="color:#9e1b22;font-weight:700">شهرها و خدمات فارسی‌زبان</a>.' +
    '</p></section>';

  function slugOf() {
    var m = /^\/article\/([^/?#]+)/.exec(location.pathname || '');
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function target() {
    var slug = slugOf();
    if (!slug) return false;
    for (var i = 0; i < KEYWORDS.length; i++) {
      if (slug.indexOf(KEYWORDS[i]) !== -1) return true;
    }
    return false;
  }

  function column() {
    var art = document.querySelector('article.min-h-screen') || document.querySelector('article[lang="fa"]');
    if (!art) return null;
    return art.querySelector('div.space-y-8') || art.querySelector('div.grid') || art;
  }

  function run() {
    if (!target()) return;
    if (document.querySelector('[data-otr-al="1"]')) return;
    var col = column();
    if (!col) return;
    var holder = document.createElement('div');
    holder.innerHTML = HTML;
    col.appendChild(holder.firstChild);
  }

  var tries = 0;
  var timer = setInterval(function () {
    run();
    if (++tries > 200) clearInterval(timer);
  }, 800);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', run);
  window.addEventListener('popstate', function () { setTimeout(run, 300); });
})();
