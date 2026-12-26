/* تصویر بخش بررسی اولیه در بطن مقالهٔ Familienbonus Plus در اتریش ۲۰۲۶.
   React تنها یک تصویر میانی (midImage) رسم می‌کند؛ این اسکریپت تصویر ابزار
   بررسی را درون متن مقاله، بعد از بخش «درخواست از طریق حقوق ماهانه یا
   اظهارنامه مالیاتی» اضافه می‌کند و اگر React صفحه را دوباره ساخت، آن را
   برمی‌گرداند. */
(function () {
  'use strict';
  var FIG_ID = 'otr-fb-figure';
  var STYLE_ID = 'otr-fb-figure-style';
  var SUMMARY_LINK_ID = 'otr-fb-summary-link';
  var SUMMARY_PREFIX = 'در سال‌های ۲۰۲۴ تا ۲۰۲۶';
  var TARGET_PATH = '/article/Familienbonus_Plus_در_اتریش_۲۰۲۶';
  var ANCHOR_ID = 'how-to-claim';
  var IMG_SRC = '/assets/articles/familienbonus-plus-check-2026.webp';
  var IMG_ALT = 'بخش بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند در انتهای مقالهٔ Familienbonus Plus در اتریش ۲۰۲۶';
  var CAPTION = 'شکل ۳ — بخش بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus در انتهای این مقاله؛ ایالت، نوع اقامت، اشتغال، درآمد و تعداد فرزندان را انتخاب کنید و نتیجهٔ تقریبی را ببینید.';

  function normPath(value) {
    var out = String(value || '');
    try { out = decodeURIComponent(out); } catch (e) { /* keep raw */ }
    out = out.replace(/\/+$/, '');
    try { if (out.normalize) out = out.normalize('NFC'); } catch (e) { /* ignore */ }
    return out;
  }

  var targetPath = normPath(TARGET_PATH);
  function onTarget() { return normPath(location.pathname) === targetPath; }

  var CSS = ''
    + '#' + FIG_ID + '{margin:0;border:1px solid #e3ddd3;border-radius:1.5rem;background:#fff;padding:.75rem;box-shadow:0 1px 2px rgba(0,0,0,.05);scroll-margin-top:6rem}'
    + '#' + FIG_ID + ' img{display:block;width:100%;max-width:620px;height:auto;margin:0 auto;border-radius:1rem}'
    + '#' + FIG_ID + ' figcaption{margin-top:10px;font-size:12.5px;line-height:1.9;color:#5a6c70;text-align:center}';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function build() {
    var fig = document.createElement('figure');
    fig.id = FIG_ID;
    fig.setAttribute('aria-label', 'تصویر بخش بررسی اولیهٔ Familienbonus Plus');
    fig.innerHTML = '<img src="' + IMG_SRC + '" alt="' + IMG_ALT + '" width="1000" height="1646" loading="lazy" decoding="async">'
      + '<figcaption>' + CAPTION + '</figcaption>';
    return fig;
  }

  function addSummaryLink() {
    if (document.getElementById(SUMMARY_LINK_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    var paragraphs = root.querySelectorAll('p');
    for (var i = 0; i < paragraphs.length; i++) {
      var p = paragraphs[i];
      if ((p.textContent || '').indexOf(SUMMARY_PREFIX) !== 0) continue;
      /* فقط خلاصهٔ اصلی بالای مقاله، نه نسخهٔ پنهان چاپی */
      if (!p.closest || !p.closest('[class*="bg-[#fffaf0]"]')) continue;
      var link = document.createElement('a');
      link.id = SUMMARY_LINK_ID;
      link.href = '#otr-benefits-check';
      link.textContent = 'بررسی اولیهٔ واجد شرایط بودن';
      link.style.cssText = 'color:#9a3412;font-weight:800;text-decoration:underline;text-underline-offset:3px';
      p.appendChild(document.createTextNode(' برای تخمین سریع مبلغ، به بخش «'));
      p.appendChild(link);
      p.appendChild(document.createTextNode('» در انتهای همین مقاله بروید.'));
      return;
    }
  }

  function ensure() {
    if (!onTarget()) return;
    addSummaryLink();
    if (document.getElementById(FIG_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    var anchor = root.querySelector('section#' + ANCHOR_ID);
    if (!anchor || !anchor.parentElement) return;
    injectStyle();
    anchor.parentElement.insertBefore(build(), anchor.nextSibling);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; ensure(); }, 120);
  }

  ensure();
  var root = document.getElementById('root');
  if (root && window.MutationObserver) {
    try {
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    } catch (e) { /* ignore */ }
  }
  setInterval(ensure, 700);
  window.addEventListener('popstate', schedule);
})();
