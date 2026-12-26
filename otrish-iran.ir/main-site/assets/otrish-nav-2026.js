/* ==========================================================================
   اتریش‌نشین — لینک پنج صفحهٔ تخصصی مهاجرت
   صفحه‌های HTML استاتیک این لینک‌ها را داخل خودشان دارند؛ این اسکریپت همان
   لینک‌ها را به منوی اصلی، منوی موبایل و فوتر صفحه‌های تک‌صفحه‌ای (React) اضافه
   می‌کند. روی هر صفحه فقط یک‌بار اضافه می‌شود.
   ========================================================================== */
(function () {
  'use strict';

  var LINKS = [
    ['/immigration-glossary', 'واژه‌نامهٔ حقوقی مهاجرت'],
    ['/tools', 'جعبه‌ابزار اتریش'],
    ['/immigration-tools', 'میز ابزار محاسباتی ۲۰۲۶'],
    ['/immigration-cities', 'شهرها و خدمات فارسی‌زبان'],
    ['/immigration-calendar', 'تقویم تعطیلات ۲۰۲۶'],
    ['/immigration-compare', 'مقایسهٔ ۱۲ مسیر مهاجرت']
  ];

  var STYLE = 'details.otr-navdd summary::-webkit-details-marker{display:none}' +
    'details.otr-navdd[open] summary{background:#eef5f3}' +
    'details.otr-navdd .otr-navdd__panel a:hover{background:#eef5f3}' +
    '.otr-mmenu__group[data-otr-mm]{border-top:1px dashed rgba(255,255,255,.15);margin-top:8px;padding-top:8px}';

  function addStyle() {
    if (document.getElementById('otr-navdd-style')) return;
    var st = document.createElement('style');
    st.id = 'otr-navdd-style';
    st.textContent = STYLE;
    document.head.appendChild(st);
  }

  function dropdownHtml() {
    var items = LINKS.map(function (l) {
      return '<a href="' + l[0] + '" style="display:block;padding:8px 10px;border-radius:9px;' +
        'font-size:12.5px;font-weight:700;color:#0b2933;text-decoration:none">' + l[1] + '</a>';
    }).join('');
    return '<details class="otr-navdd" data-otr-navdd="1" style="position:relative;display:inline-block">' +
      '<summary style="cursor:pointer;list-style:none;white-space:nowrap;border-radius:0.75rem;' +
      'padding:0.5rem 0.6rem;font-size:13px;font-weight:700;color:rgba(11,41,51,.8)">مهاجرت تخصصی ▾</summary>' +
      '<div class="otr-navdd__panel" style="position:absolute;top:100%;right:0;z-index:70;min-width:17rem;' +
      'margin-top:6px;padding:8px;border-radius:14px;border:1px solid rgba(11,41,51,.12);background:#fff;' +
      'box-shadow:0 24px 48px -24px rgba(6,21,28,.55)">' + items + '</div></details>';
  }

  function addToHeader() {
    if (document.querySelector('header [data-otr-navdd]')) return;
    var nav = document.querySelector('header nav[aria-label="ناوبری اصلی"]') ||
              document.querySelector('header nav.top') ||
              document.querySelector('header nav');
    if (!nav) return;
    var anchor = nav.querySelector('a[href="/immigration"]') || nav.querySelector('a[href="/articles"]');
    var holder = document.createElement('span');
    holder.innerHTML = dropdownHtml();
    var node = holder.firstChild;
    if (anchor && anchor.parentNode === nav) nav.insertBefore(node, anchor.nextSibling);
    else nav.appendChild(node);
  }

  /* لینک «ابزارها» به‌صورت آیتم اصلی منوی بالا (کنار سایر لینک‌ها) */
  function addTopLink() {
    if (document.querySelector('header [data-otr-tools-top]')) return;
    var nav = document.querySelector('header nav[aria-label="ناوبری اصلی"]') ||
              document.querySelector('header nav.top') ||
              document.querySelector('header nav');
    if (!nav) return;
    /* صفحه‌های استاتیک و صفحهٔ اصلی (React) منوی متفاوتی دارند؛ اولین لینک موجود
       مبنا قرار می‌گیرد تا لینک ابزارها در هر دو جا کنار بقیه بنشیند. */
    var ref = nav.querySelector('a[href="/immigration"]') ||
              nav.querySelector('a[href="/austria"]') ||
              nav.querySelector('a[href="/articles"]') ||
              nav.querySelector('a[href="/after-arrival"]') ||
              nav.querySelector('a[href="/news"]');
    if (!ref) return;
    var a = document.createElement('a');
    a.href = '/tools';
    a.setAttribute('data-otr-tools-top', '1');
    a.className = ref.className;
    a.textContent = 'ابزارها';
    var here = location.pathname === '/tools' || location.pathname.indexOf('/tools/') === 0;
    if (here) a.className += ' bg-slate-100 text-[#0b2933]';
    else if (a.className.indexOf('text-[#0b2933]/80') === -1) a.className += ' text-[#0b2933]/80 hover:text-[#0b2933]';
    /* درست پیش از منوی کشویی می‌نشیند تا در همان خوشهٔ لینک‌های دیده‌شدنی
       بماند و در صفحه‌های شلوغ بیرون از کادر نیفتد. */
    var dd = nav.querySelector('[data-otr-navdd]');
    var anchor = dd || ref;
    anchor.parentNode.insertBefore(a, anchor);
  }

  function addToFooter() {
    if (document.querySelector('footer [data-otr-nav]')) return;
    var footer = document.querySelector('footer');
    if (!footer) return;
    var nav = document.createElement('nav');
    nav.setAttribute('data-otr-nav', '1');
    nav.setAttribute('aria-label', 'صفحه‌های تخصصی مهاجرت');
    nav.style.cssText = 'max-width:80rem;margin:26px auto 0;padding:16px 16px 0;' +
      'border-top:1px solid rgba(255,255,255,.12);display:flex;flex-wrap:wrap;gap:8px 18px;' +
      'font-size:12px;font-weight:700;direction:rtl';
    nav.innerHTML = LINKS.map(function (l) {
      return '<a href="' + l[0] + '" style="color:#ffc45c;text-decoration:none">' + l[1] + '</a>';
    }).join('');
    var container = footer.querySelector(':scope > .mx-auto') ||
                    footer.querySelector(':scope > div.relative') ||
                    footer;
    var copy = container.lastElementChild;
    if (copy && container.children.length > 1) container.insertBefore(nav, copy);
    else container.appendChild(nav);
  }

  var ICONS = [
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"></path><path d="M8 7h7"></path>',
    '<rect x="4" y="3" width="16" height="18" rx="2"></rect><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h6"></path>',
    '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"></path><circle cx="12" cy="10" r="2.6"></circle>',
    '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M8 3v4M16 3v4M3 11h18"></path>',
    '<path d="M12 3v18M7 7h7a3 3 0 0 1 0 6H7h8"></path>',
    '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 21l-3-3-4.7-4.7a4 4 0 0 1-5-5l3.4 3.4 2-2-3.4-3.4a4 4 0 0 1 5 5Z"></path>'
  ];
  var ITEMS = [
    ['/tools', 'جعبه‌ابزار اتریش', '۳۸ ماشین‌حساب و ابزار زندگی در اتریش'],
    ['/immigration-glossary', 'واژه‌نامهٔ حقوقی', '۳۰ اصطلاح کلیدی مهاجرت اتریش'],
    ['/immigration-tools', 'میز ابزار محاسباتی', 'حقوق، امتیاز RWR، تمکن و MA35'],
    ['/immigration-cities', 'شهرها و خدمات', '۹ شهر، اداره‌ها و خدمات فارسی‌زبان'],
    ['/immigration-calendar', 'تقویم تعطیلات ۲۰۲۶', '۱۳ تعطیلی رسمی و فایل ICS'],
    ['/immigration-compare', 'مقایسهٔ ۱۲ مسیر', 'شرایط، زمان و هزینهٔ هر مسیر']
  ];

  function addToDrawer() {
    var scroll = document.querySelector('.otr-mmenu__scroll');
    var nav = document.querySelector('.otr-mmenu__nav');
    var host = nav || scroll || document.querySelector('.otr-mmenu__panel');
    if (!host) return;
    var existing = document.querySelector('.otr-mmenu [data-otr-mm]');
    if (existing) {
      if (nav && existing.parentNode !== nav) nav.appendChild(existing);
      return;
    }
    var chev = '<span class="otr-mmenu__chev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m9 6 6 6-6 6"></path></svg></span>';
    var links = ITEMS.map(function (it, i) {
      return '<a class="otr-mmenu__link" href="' + it[0] + '" data-otr-mmenu-link ' +
        'data-otr-mmenu-search="' + it[1] + ' ' + it[2] + '">' +
        '<span class="otr-mmenu__ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        ICONS[i] + '</svg></span>' +
        '<span class="otr-mmenu__txt"><b>' + it[1] + '</b><small>' + it[2] + '</small></span>' +
        chev + '</a>';
    }).join('');
    var sec = document.createElement('details');
    sec.className = 'otr-mmenu__group';
    sec.setAttribute('data-otr-mm', '1');
    sec.setAttribute('data-otr-mmenu-group', '1');
    sec.innerHTML = '<summary class="otr-mmenu__group-head"><h2>مهاجرت تخصصی</h2>' +
      '<span class="otr-mmenu__group-meta"><span class="otr-mmenu__group-count">۶</span>' +
      '<span class="otr-mmenu__group-chev">' + chev + '</span></span></summary>' +
      '<div class="otr-mmenu__links">' + links + '</div>';
    host.appendChild(sec);
  }

  function run() {
    addStyle();
    addToHeader();
    addTopLink();
    addToFooter();
    addToDrawer();
  }

  /* پیش‌تر هر ۷۰۰ میلی‌ثانیه تا ۱۶۸ ثانیه run() اجرا می‌شد و هر بار چندین
     querySelector روی کل صفحه می‌زد. حالا فقط چند بار اولیه و سپس با
     MutationObserver (با تأخیر ۳۰۰ میلی‌ثانیه) اجرا می‌شود. */
  var tries = 0;
  var timer = setInterval(function () {
    run();
    tries++;
    if (tries >= 3) clearInterval(timer);
  }, 900);

  if (window.MutationObserver) {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; run(); }, 300);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', run);
  var push = history.pushState;
  history.pushState = function () { var out = push.apply(this, arguments); setTimeout(run, 120); return out; };
  window.addEventListener('popstate', function () { setTimeout(run, 120); });
})();
