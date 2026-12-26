/* پنل مدیریت درخواست‌ها، داخل صفحهٔ /workspace.
   این بخش فقط در همان آدرس ساخته می‌شود و بقیهٔ صفحه‌ها دست‌نخورده می‌مانند. */
(function () {
  'use strict';

  var PATH = location.pathname.replace(/\/+$/, '') || '/';
  if (PATH !== '/workspace') return;

  var SECTION_ID = 'otrish-admin-section';
  var FRAME_ID = 'otrish-admin-frame';
  var STYLE_ID = 'otrish-admin-style';

  var CSS = [
    '#otrish-admin-section{margin:34px auto 10px;width:min(1160px,calc(100% - 24px));direction:rtl;font-family:Vazirmatn,system-ui,-apple-system,"Segoe UI",sans-serif}',
    '#otrish-admin-section .otrish-admin__head{display:flex;flex-direction:column;gap:6px;margin:0 4px 14px}',
    '#otrish-admin-section .otrish-admin__kicker{display:inline-flex;align-items:center;gap:7px;align-self:flex-start;padding:5px 12px;border-radius:999px;background:#eef4f7;color:#144f62;font-size:12px;font-weight:700;letter-spacing:.2px}',
    '#otrish-admin-section .otrish-admin__kicker::before{content:"";width:7px;height:7px;border-radius:50%;background:#f5a623}',
    '#otrish-admin-section h2{margin:0;font-size:clamp(19px,2.4vw,25px);font-weight:800;color:#0b2933;line-height:1.5}',
    '#otrish-admin-section p{margin:0;font-size:13.5px;line-height:1.9;color:#5d737c}',
    '#otrish-admin-section .otrish-admin__box{border:1px solid #e1eaf0;border-radius:20px;background:#fff;box-shadow:0 24px 50px -40px rgba(11,41,51,.5);overflow:hidden}',
    '#otrish-admin-section iframe{display:block;width:100%;min-height:340px;border:0;background:transparent}',
    '#otrish-admin-section .otrish-admin__loading{padding:26px 18px;text-align:center;color:#718891;font-size:13px}',
    '@media(max-width:640px){#otrish-admin-section{margin-top:26px;width:calc(100% - 12px)}#otrish-admin-section .otrish-admin__box{border-radius:16px}}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function build() {
    var section = document.createElement('section');
    section.id = SECTION_ID;
    section.setAttribute('aria-label', 'پنل مدیریت درخواست‌ها');
    section.innerHTML =
      '<div class="otrish-admin__head">' +
        '<span class="otrish-admin__kicker">مدیریت سایت</span>' +
        '<h2>پنل مدیریت درخواست‌ها</h2>' +
        '<p>درخواست‌های ارزیابی و خدمات پس از ورود، با همان ورود مدیر همین‌جا در دسترس است. اگر حساب مدیر ندارید، بخش اتصال گوگل بالای همین صفحه برای پرونده‌های خودتان کار می‌کند.</p>' +
      '</div>' +
      '<div class="otrish-admin__box">' +
        '<div class="otrish-admin__loading" id="otrish-admin-loading">در حال بارگذاری پنل مدیریت…</div>' +
        '<iframe id="' + FRAME_ID + '" title="پنل مدیریت درخواست‌ها" src="/workspace-admin.html" loading="eager" style="display:none"></iframe>' +
      '</div>';
    return section;
  }

  function place() {
    if (document.getElementById(SECTION_ID)) return;
    ensureStyle();
    var section = build();
    var main = document.querySelector('main');
    if (main) {
      main.appendChild(section);
    } else {
      var footer = document.querySelector('footer');
      if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
      else document.body.appendChild(section);
    }
    window.addEventListener('message', function (event) {
      if (event.origin !== location.origin) return;
      var data = event.data;
      if (!data || data.type !== 'otrish-admin-height') return;
      var frame = document.getElementById(FRAME_ID);
      if (!frame) return;
      var height = Math.max(340, Math.min(Number(data.height) || 0, 6000));
      frame.style.height = height + 'px';
      frame.style.display = 'block';
      var loading = document.getElementById('otrish-admin-loading');
      if (loading) loading.style.display = 'none';
    });
  }

  /* صفحهٔ اتریش‌نشین یک اپ React است؛ اگر محتوای صفحه بازسازی شد، بخش پنل دوباره ساخته می‌شود. */
  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; place(); }, 250);
  }

  function boot() {
    place();
    var observer = new MutationObserver(function () {
      if (!document.getElementById(SECTION_ID)) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 400); });
  } else {
    setTimeout(boot, 400);
  }
})();
