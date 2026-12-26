/* ==========================================================================
   اتریش‌نشین — صفحهٔ /immigration
   ۱) استایل تازهٔ صفحه را فعال می‌کند (کلاس html.otr-imm-2026).
   ۲) بخش‌هایی که به صفحهٔ مستقل منتقل شده‌اند را پنهان می‌کند:
      واژه‌نامه، میز ابزار و MA35/نامه‌نگار، شهرها و دایرکتوری، تقویم تعطیلات،
      جدول مقایسه و بخش مقایسهٔ ۲۰۲۶.
   ۳) کارت «بخش‌های منتقل‌شده» با لینک شش صفحهٔ تازه را پایین صفحه می‌گذارد.
   هیچ صفحهٔ دیگری از سایت تغییر نمی‌کند؛ همه‌چیز فقط روی /immigration اجرا می‌شود.
   ========================================================================== */
(function () {
  'use strict';

  var PATH = '/immigration';
  var HUB_ID = 'oim26-hub';
  var ROOT_CLASS = 'otr-imm-2026';
  var HIDE_CLASS = 'oim26-hidden';

  /* هر الگو، یک بخش را که باید از این صفحه برود مشخص می‌کند */
  var MOVED = [
    /واژه‌نامه حقوقی مهاجرت اتریش/,
    /اصطلاحات کلیدی آلمانی/,
    /جدول مقایسه مسیرهای اصلی مهاجرت به اتریش/,
    /ماشین‌حساب‌های تخصصی زندگی و کار در اتریش/,
    /پایشگر شعب MA35 و سازنده نامه رسمی آلمانی/,
    /ابزارها و مراجع جامع مهاجرت اتریش/,
    /مقایسه کلان‌شهرهای اتریش و بانک خدمات ایرانیان/,
    /تعطیلات رسمی اتریش در سال ۲۰۲۶/
  ];

  var PAGES = [
    {
      href: '/immigration-glossary',
      icon: '📘',
      title: 'واژه‌نامهٔ حقوقی مهاجرت اتریش',
      desc: '۳۰ اصطلاح رسمی پرونده (RWR، کارت آبی، MA35، تعهدنامهٔ مالی…) با جستجوی سریع و معنی کاربردی.'
    },
    {
      href: '/immigration-tools',
      icon: '🧮',
      title: 'میز ابزار محاسباتی ۲۰۲۶',
      desc: 'حقوق خالص، امتیاز RWR، تمکن مالی، بیمهٔ SVS، پایشگر شعبهٔ MA35 و نامه‌نگار رسمی آلمانی.'
    },
    {
      href: '/immigration-cities',
      icon: '🗺️',
      title: 'نقشهٔ شهرها و دایرکتوری فارسی‌زبان',
      desc: 'نقشهٔ اتریش، مرجع اقامت ۹ شهر اصلی و مسیر رسیدن به پزشکان، مترجمان و وکلای فارسی‌زبان.'
    },
    {
      href: '/immigration-calendar',
      icon: '📅',
      title: 'تقویم رسمی ۲۰۲۶ (Feiertage)',
      desc: 'تعطیلات سراسری و ایالتی با تاریخ شمسی و فایل تقویم قابل افزودن به گوشی.'
    },
    {
      href: '/immigration-compare',
      icon: '⚖️',
      title: 'مقایسهٔ مسیرهای مهاجرت ۲۰۲۶',
      desc: '۱۲ مسیر قانونی اقامت و کار در کنار هم، با شرط کلیدی، اجازهٔ کار و جدول جمع‌بندی.'
    },
    {
      href: '/article/%D8%A7%D8%AC%D8%A7%D8%B1%D9%87_%D9%86%D8%A7%D9%85%D9%87_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%B3%D9%81%D8%A7%D8%B1%D8%AA_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4_%D9%88%DB%8C%D8%B2%D8%A7_%DB%B2%DB%B0%DB%B2%DB%B6',
      icon: '📄',
      title: 'اجاره‌نامه و مدرک اقامت برای سفارت',
      image: '/assets/news/اجاره-نامه-برای-سفارت-اتریش-۲۰۲۶.webp',
      desc: 'قرارداد امضاشده، رسید ودیعه، سند ملک، پاسپورت و کارت اقامت موجر، Meldezettel و تفاوت ویزای شنگن با اقامت بلندمدت.'
    }
  ];

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function hubHtml() {
    var cards = PAGES.map(function (p) {
      return '<a class="oim26-link" href="' + esc(p.href) + '">' +
        '<span class="oim26-link__thumb" aria-hidden="true">' +
          (p.image
            ? '<img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async">'
            : p.icon) +
        '</span>' +
        '<span class="oim26-link__body">' +
          '<strong>' + esc(p.title) + '</strong>' +
          '<span>' + esc(p.desc) + '</span>' +
        '</span>' +
        '<span class="oim26-link__arrow" aria-hidden="true">←</span>' +
      '</a>';
    }).join('');

    return '' +
      '<section class="oim26 oim26-hub" id="' + HUB_ID + '" aria-labelledby="oim26-hub-title">' +
        '<span class="oim26__eyebrow">بخش‌های تخصصی، هر کدام در یک صفحهٔ مستقل</span>' +
        '<h2 id="oim26-hub-title">واژه‌نامه، ابزارها، شهرها، تقویم، مقایسه و مقالهٔ قرارداد اجاره</h2>' +
        '<p class="oim26__lead">برای اینکه صفحهٔ مهاجرت فقط مسیرهای اقامت و مدارک را نشان بدهد، بخش‌های تخصصی به صفحه‌های جداگانه منتقل شده‌اند. هر بخش حالا فضای کامل خودش را دارد: جستجوی واژه‌نامه، ابزارهای عددی، نقشهٔ شهرها، تقویم تعطیلات و مقایسهٔ کامل مسیرها.</p>' +
        '<div class="oim26-hub__grid">' + cards + '</div>' +
      '</section>';
  }

  function isTarget() {
    return String(location.pathname || '/').replace(/\/+$/, '') === PATH;
  }

  function contentRoot() {
    var main = document.querySelector('#root main');
    if (!main) return null;
    var box = main.querySelector('div.mx-auto.mt-6');
    if (!box) {
      var kids = main.querySelectorAll('div');
      for (var i = 0; i < kids.length; i++) {
        if (kids[i].querySelector('section')) { box = kids[i]; break; }
      }
    }
    return box || main;
  }

  function removeHub() {
    var hub = document.getElementById(HUB_ID);
    if (hub && hub.parentNode) hub.parentNode.removeChild(hub);
  }

  function cleanup() {
    document.documentElement.classList.remove(ROOT_CLASS);
    removeHub();
    var hidden = document.querySelectorAll('#' + HUB_ID);
    if (hidden.length) {
      for (var i = 0; i < hidden.length; i++) hidden[i].remove();
    }
  }

  function tagSections(box) {
    var sections = box.querySelectorAll('section');
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      if (s.id === HUB_ID || s.classList.contains('oim26-hub')) continue;
      if (s.hasAttribute('data-otr-sec')) continue;
      var head = s.querySelector('h1, h2');
      var text = (head ? head.textContent : '') || '';
      if (/انتخاب مسیر و ورود به صفحه اختصاصی/.test(text)) {
        s.setAttribute('data-otr-sec', 'routes');
      } else if (/جدول مقایسه مسیرهای اصلی/.test(text)) {
        s.setAttribute('data-otr-sec', 'compare');
      }
    }
    var first = box.querySelector('section');
    if (first && !first.hasAttribute('data-otr-sec') && !first.classList.contains('oim26-hub')) {
      first.setAttribute('data-otr-sec', 'hero');
    }
  }

  function hideMoved(box) {
    var heads = box.querySelectorAll('h1, h2');
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      var text = h.textContent || '';
      var match = false;
      for (var j = 0; j < MOVED.length; j++) {
        if (MOVED[j].test(text)) { match = true; break; }
      }
      if (!match) continue;
      var sec = h.closest ? h.closest('section') : null;
      if (sec && sec.id !== HUB_ID) {
        sec.classList.add(HIDE_CLASS);
        var par = sec.parentElement;
        if (par && typeof par.className === 'string' && /(^|\s)grid(\s|$)/.test(par.className)) {
          par.classList.add('oim26-grid-solo');
        }
        continue;
      }
      var block = h.parentElement;
      if (block && block !== box && !block.classList.contains('oim26-hub')) {
        block.classList.add(HIDE_CLASS);
      }
    }
  }

  function mount() {
    if (!isTarget()) {
      cleanup();
      return;
    }
    document.documentElement.classList.add(ROOT_CLASS);
    var box = contentRoot();
    if (!box) return;
    if (!document.querySelector('#root h1')) return;
    tagSections(box);
    hideMoved(box);
    if (document.getElementById(HUB_ID)) return;
    var holder = document.createElement('div');
    holder.innerHTML = hubHtml();
    var node = holder.firstChild;
    if (node) box.appendChild(node);
  }

  /* مسیریابی تک‌صفحه‌ای: هنگام رفتن به صفحه‌ای دیگر، استایل و کارت اضافه برداشته شود */
  function wrapHistory() {
    if (window.__oim26Wrapped) return;
    window.__oim26Wrapped = true;
    var push = history.pushState;
    var replace = history.replaceState;
    function after() { setTimeout(mount, 60); }
    history.pushState = function () { var out = push.apply(this, arguments); after(); return out; };
    history.replaceState = function () { var out = replace.apply(this, arguments); after(); return out; };
    window.addEventListener('popstate', after);
  }

  function start() {
    wrapHistory();
    mount();
    var tries = 0;
    var timer = setInterval(function () {
      mount();
      tries++;
      if (tries > 240) clearInterval(timer);
    }, 700);
    window.addEventListener('load', mount);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
