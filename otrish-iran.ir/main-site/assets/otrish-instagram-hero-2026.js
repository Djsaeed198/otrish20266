/* دکمهٔ بزرگ اینستاگرام در کادر تصویر Hero صفحهٔ اصلی.
 * مقصد: https://www.instagram.com/otrish__iran/
 * دکمه کنار دکمه‌های نوار زیر تصویر می‌نشیند؛ در موبایل یک ردیف کامل می‌گیرد. */
(function () {
  'use strict';

  var HANDLE = 'otrish__iran';
  var URL = 'https://www.instagram.com/' + HANDLE + '/';
  var BTN_ID = 'otr-instagram-hero';
  var STYLE_ID = 'otr-instagram-hero-style';

  if (location.pathname !== '/' && location.pathname !== '/index.html') return;

  var ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>' +
    '<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>' +
    '<line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>' +
    '</svg>';

  var CSS = [
    '#' + BTN_ID + '{display:inline-flex;align-items:center;gap:10px;flex:0 0 auto;',
    'border-radius:18px;padding:11px 22px;color:#fff;text-decoration:none;',
    'background:linear-gradient(45deg,#f9ce34 0%,#ee2a7b 48%,#6228d7 100%);',
    'box-shadow:0 10px 24px -10px rgba(238,42,123,.75);font-family:inherit;line-height:1.35;',
    'transition:transform .15s ease,box-shadow .15s ease}',
    '#' + BTN_ID + ':hover{transform:translateY(-1px) scale(1.02);box-shadow:0 14px 30px -10px rgba(98,40,215,.8)}',
    '#' + BTN_ID + ':focus-visible{outline:3px solid #ffc45c;outline-offset:2px}',
    '#' + BTN_ID + ' .otr-ig-icon{display:grid;place-items:center;width:38px;height:38px;',
    'border-radius:12px;background:rgba(255,255,255,.2);flex:0 0 auto}',
    '#' + BTN_ID + ' .otr-ig-title{display:block;font-size:14px;font-weight:800}',
    '#' + BTN_ID + ' .otr-ig-handle{display:block;font-size:16px;font-weight:900;letter-spacing:.02em}',
    '@media(max-width:767px){#' + BTN_ID + '{flex:1 1 100%;justify-content:center;padding:12px 16px;border-radius:16px}',
    '#' + BTN_ID + ' .otr-ig-title{font-size:12px}',
    '#' + BTN_ID + ' .otr-ig-handle{font-size:15px}}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function build() {
    var a = document.createElement('a');
    a.id = BTN_ID;
    a.href = URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'اینستاگرام اتریش‌نشین — @' + HANDLE);
    a.dataset.otrInstagram = '1';
    a.innerHTML =
      '<span class="otr-ig-icon">' + ICON + '</span>' +
      '<span><span class="otr-ig-title">اینستاگرام اتریش‌نشین</span>' +
      '<span class="otr-ig-handle" dir="ltr">@' + HANDLE + '</span></span>';
    return a;
  }

  function inject() {
    if (document.getElementById(BTN_ID)) return true;

    var img = document.querySelector('img[src*="home-hero-2026-otrish-iran"]');
    if (!img) return false;

    var card = img.closest('div.rounded-3xl');
    if (!card) return false;

    var actions = card.lastElementChild && card.lastElementChild.lastElementChild;
    if (!actions || !actions.querySelector('a,button')) return false;

    ensureStyle();
    actions.appendChild(build());
    return true;
  }

  inject();

  /* صفحهٔ اصلی با React ساخته می‌شود؛ تا ۲۰ ثانیه اگر دکمه پاک شد دوباره درج می‌شود. */
  var observer = new MutationObserver(function () {
    if (document.getElementById(BTN_ID)) return;
    inject();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.setTimeout(function () { observer.disconnect(); }, 20000);
})();
