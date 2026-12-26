/* دکمهٔ «پنل مدیریت» در نوار بالای سایت.
   در همهٔ اندازه‌ها (موبایل، تبلت، دسکتاپ) دیده می‌شود؛ روی صفحه‌های SPA و
   صفحه‌های ثابت کار می‌کند و اگر ری‌اکت نوار را دوباره بسازد، بازگردانده می‌شود. */
(function () {
  'use strict';

  var FLAG = 'data-otr-admin-btn';
  var STYLE_ID = 'otr-admin-btn-style';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '.otr-adm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;' +
      'height:40px;width:40px;padding:0;border-radius:12px;border:1px solid #0b2933;' +
      'background:#fff;color:#0b2933;font-size:12.5px;font-weight:800;line-height:1;' +
      'text-decoration:none;white-space:nowrap;transition:background .18s,color .18s;' +
      'box-sizing:border-box;flex:none}' +
      '.otr-adm-btn:hover,.otr-adm-btn:focus-visible{background:#0b2933;color:#fff}' +
      '.otr-adm-btn svg{width:18px;height:18px;flex:none}' +
      '.otr-adm-btn span{display:none}' +
      '.otr-adm-btn{background:#0b2933;color:#fff;border-color:#0b2933}' +
      '.otr-adm-btn:hover,.otr-adm-btn:focus-visible{background:#144f62;color:#fff}' +
      '@media (min-width:640px){.otr-adm-btn{width:auto;padding:0 12px;gap:7px;background:#fff;color:#0b2933;border-color:#0b2933}' +
      '.otr-adm-btn:hover,.otr-adm-btn:focus-visible{background:#0b2933;color:#fff}' +
      '.otr-adm-btn span{display:inline}}';
    document.head.appendChild(style);
  }

  function actionsBox() {
    var header = document.querySelector('header');
    if (!header) return null;
    var search = header.querySelector('button[aria-label="جستجوی سراسری"]');
    if (search && search.parentElement) return search.parentElement;
    var auto = header.querySelector('div[class*="ms-auto"]');
    if (auto) return auto;
    var btns = header.querySelectorAll('button');
    if (btns.length) {
      var last = btns[btns.length - 1];
      return last.parentElement || null;
    }
    return null;
  }

  function build() {
    var a = document.createElement('a');
    a.href = '/workspace';
    a.className = 'otr-adm-btn';
    a.setAttribute(FLAG, '1');
    a.setAttribute('aria-label', 'پنل مدیریت');
    a.setAttribute('title', 'پنل مدیریت');
    a.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>' +
      '<span>پنل مدیریت</span>';
    return a;
  }

  function add() {
    var box = actionsBox();
    if (!box) return;
    if (document.querySelector('[' + FLAG + ']')) {
      if (box.contains(document.querySelector('[' + FLAG + ']'))) return;
      var stale = document.querySelector('[' + FLAG + ']');
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    }
    injectStyle();
    box.insertBefore(build(), box.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', add);
  } else {
    add();
  }

  try {
    new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  } catch (error) {
    /* مرورگر قدیمی: همان اجرای اولیه کافی است */
  }
})();
