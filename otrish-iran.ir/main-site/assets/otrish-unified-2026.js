/* ============================================================
   اتریش‌نشین — پوستهٔ یکپارچهٔ مقاله‌ای (۲۰۲۶-۱۲-۱۸)
   این اسکریپت روی صفحه‌های ثابت سایت اجرا می‌شود و:
   ۱) نوار مسیر/اشتراک‌گذاری مثل صفحهٔ مقاله اضافه می‌کند
   ۲) هیروهای رنگی قدیمی را به کارت سفید عنوان مقاله تبدیل می‌کند
   ۳) ستون «فهرست مطالب» را کنار محتوا می‌سازد
   ۴) لینک صفحهٔ جاری را در هدر فعال می‌کند
   ============================================================ */
(function () {
  'use strict';
  if (window.__otrUnifiedReady) return;
  window.__otrUnifiedReady = true;

  function ready(fn) {
    if (document.readyState === 'loading') {
      /* اسکریپت در انتهای body است؛ اگر هدر و محتوا از قبل در DOM باشند
         همان لحظه اجرا می‌شود تا نوار مسیر و کارت سفید پیش از اولین رسم
         ساخته شوند (جلوگیری از جابه‌جایی چیدمان). */
      if (document.body && document.querySelector('body > header') && document.querySelector('main')) { fn(); return; }
      document.addEventListener('DOMContentLoaded', fn);
    } else fn();
  }

  var COLOR_CLASS = /^(?:text|bg|border|from|via|to|ring|shadow|opacity|mix-blend|backdrop-blur|divide|outline|decoration|placeholder)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?(?:\/\d+)?$/;
  var ARB_COLOR = /^(?:text|bg|border|from|via|to|ring|shadow|divide|outline)-(?:\[#[0-9a-fA-F]{3,8}\])(?:\/\d+)?$/;

  function stripColors(el) {
    if (!el || !el.classList) return;
    var remove = [];
    for (var i = 0; i < el.classList.length; i++) {
      var c = el.classList[i];
      if (COLOR_CLASS.test(c) || ARB_COLOR.test(c)) remove.push(c);
    }
    if (remove.length) el.classList.remove.apply(el.classList, remove);
  }

  function clearInlineColors(el) {
    if (!el || !el.style) return;
    try {
      el.style.color = '';
      el.style.background = '';
      el.style.backgroundColor = '';
      el.style.backgroundImage = '';
      el.style.boxShadow = '';
      el.style.backdropFilter = '';
    } catch (e) { /* ignore */ }
  }

  var PATH = location.pathname.replace(/\/+$/, '') || '/';

  /* ---------- ۱) نوار مسیر و اشتراک‌گذاری ---------- */
  var SECTIONS = [
    [/^\/service\//, 'خدمات و پرونده‌ها', '/service'],
    [/^\/service$/, 'خدمات و پرونده‌ها', '/service'],
    [/^\/guide/, 'راهنماها', '/guide'],
    [/^\/arrival/, 'پس از ورود به اتریش', '/arrival'],
    [/^\/after-arrival/, 'خدمات پس از ورود', '/after-arrival'],
    [/^\/needs/, 'نیازمندی‌ها', '/needs'],
    [/^\/austria/, 'اتریش', '/austria'],
    [/^\/immigration/, 'مسیرهای اقامت', '/immigration'],
    [/^\/news/, 'اخبار اتریش', '/news'],
    [/^\/podcasts/, 'پادکست‌ها', '/podcasts'],
    [/^\/downloads/, 'دانلودها', '/downloads'],
    [/^\/faq/, 'پرسش‌های متداول', '/faq'],
    [/^\/about/, 'دربارهٔ ما', '/about'],
    [/^\/cost-of-living/, 'هزینهٔ زندگی', '/cost-of-living'],
    [/^\/lawyer/, 'وکیل و مشاور', '/lawyer'],
    [/^\/doctors/, 'پزشکان', '/doctors'],
    [/^\/settlement/, 'استقرار در اتریش', '/settlement'],
    [/^\/turkey/, 'ترکیه', '/turkey']
  ];

  function sectionCrumb() {
    for (var i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i][0].test(PATH)) return { label: SECTIONS[i][1], href: SECTIONS[i][2] };
    }
    return null;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { legacyCopy(text); });
    }
    legacyCopy(text);
    return Promise.resolve();
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { /* ignore */ }
  }

  function bindShare(btn) {
    if (!btn || btn.getAttribute('data-otr-share') === '1') return;
    btn.setAttribute('data-otr-share', '1');
    btn.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: document.title, url: location.href }).catch(function () {});
        return;
      }
      var label = btn.querySelector('span');
      copyText(location.href).then(function () {
        if (!label) return;
        var old = label.textContent;
        label.textContent = 'لینک کپی شد ✓';
        setTimeout(function () { label.textContent = old; }, 1800);
      });
    });
  }

  function shareButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'otr-uni-chip otr-uni-share';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" x2="15.4" y1="13.5" y2="17.5"/><line x1="15.4" x2="8.6" y1="6.5" y2="10.5"/></svg><span>اشتراک‌گذاری</span>';
    bindShare(btn);
    return btn;
  }

  function hasLegacyBar(main) {
    if (!main) return false;
    var btns = main.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || '').trim();
      if (t.indexOf('کپی پیوند') !== -1 || t.indexOf('اشتراک‌گذاری') !== -1) return true;
    }
    /* نوار مسیر چسبان خود صفحه (مثل صفحه‌های "پس از ورود") هم کافی است */
    var stickies = main.querySelectorAll('[class*="sticky"][class*="top-"]');
    for (var j = 0; j < stickies.length; j++) {
      var st = (stickies[j].textContent || '').trim();
      if (st.indexOf('صفحه اصلی') !== -1 && st.indexOf('/') !== -1) return true;
    }
    return false;
  }

  function hideOldCrumbs(main) {
    if (!main) return;
    var nodes = main.querySelectorAll('nav[aria-label*="مسیر"], .at-crumbs');
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].closest('.otr-uni-hero')) nodes[i].classList.add('otr-uni-oldcrumb');
    }
    var rows = main.querySelectorAll('.mb-5');
    for (var j = 0; j < rows.length; j++) {
      if (/بازگشت به فهرست|بازگشت به خدمات/.test(rows[j].textContent || '')) rows[j].classList.add('otr-uni-oldcrumb');
    }
  }

  function addBar() {
    var header = document.querySelector('body > header');
    var main = document.querySelector('main');
    /* نوار مسیر از پیش در HTML باشد: فقط دکمهٔ اشتراک‌گذاری و پنهان‌کردن
       مسیر قدیمی انجام می‌شود (بدون افزودن یا جابه‌جایی چیدمان). */
    var existing = document.querySelector('.otr-uni-bar');
    if (existing) {
      var actions = existing.querySelector('.otr-uni-bar__actions');
      if (actions) {
        var exShare = actions.querySelector('.otr-uni-share');
        if (exShare) bindShare(exShare);
        else actions.appendChild(shareButton());
      }
      hideOldCrumbs(main);
      return false;
    }
    if (!header) return false;
    if (hasLegacyBar(main)) return false;
    var bar = document.createElement('div');
    bar.className = 'otr-uni-bar';
    bar.setAttribute('dir', 'rtl');
    var sec = sectionCrumb();
    var crumbs = '<a class="otr-uni-chip" href="/">صفحه اصلی</a>';
    if (sec) crumbs += '<a class="otr-uni-chip" href="' + sec.href + '">' + sec.label + '</a>';
    bar.innerHTML = '<div class="otr-uni-bar__in"><div class="otr-uni-bar__crumbs">' + crumbs + '</div><div class="otr-uni-bar__actions"></div></div>';
    bar.querySelector('.otr-uni-bar__actions').appendChild(shareButton());
    header.insertAdjacentElement('afterend', bar);
    hideOldCrumbs(main);
    return true;
  }

  /* ---------- ۲) هدر: فعال کردن لینک صفحهٔ جاری ---------- */
  function markActiveNav() {
    var links = document.querySelectorAll('body > header a[href]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      if (!href || href.charAt(0) !== '/') continue;
      var p = href.replace(/\/+$/, '') || '/';
      if (p === PATH) {
        links[i].setAttribute('aria-current', 'page');
        links[i].style.background = '#f1f5f9';
        links[i].style.color = '#0b2933';
      }
    }
  }

  /* ---------- ۳) هیرو رنگی → کارت سفید عنوان مقاله ---------- */
  function findHero(h1, main) {
    if (!h1) return null;
    var el = h1.parentElement;
    while (el && el !== main && el !== document.body) {
      var cls = (typeof el.className === 'string') ? el.className : '';
      if (/\brounded-\[28px\]/.test(cls)) return el;
      if (/(^|\s)(hero|hub-hero|dl-hero|at-hero|dt-hero|page-hero|home-hero)(\s|$)/.test(cls)) return el;
      if (el.tagName === 'SECTION' && /hero/.test(cls)) return el;
      if (el.tagName === 'HEADER') return el;
      el = el.parentElement;
    }
    return null;
  }

  function normalizeHero(hero, h1) {
    if (!hero || hero.classList.contains('otr-uni-hero')) return;
    hero.classList.add('otr-uni-hero');

    /* رسانه‌ها و لایه‌های پس‌زمینه را پنهان کن */
    var kids = [].slice.call(hero.querySelectorAll('*'));
    kids.forEach(function (el) {
      if (el.closest('.otr-uni-hero') !== hero) return;
      var tag = el.tagName;
      if (tag === 'IMG' || tag === 'PICTURE' || tag === 'VIDEO' || tag === 'CANVAS') {
        el.classList.add('otr-uni-hide');
        return;
      }
      var cs = null;
      try { cs = getComputedStyle(el); } catch (e) {}
      if (cs && cs.position === 'absolute' && !el.querySelector('h1') && !(el.textContent || '').trim()) {
        el.classList.add('otr-uni-hide');
      }
    });

    /* نشان‌ها را پیش از پاک‌کردن کلاس‌ها علامت بزن */
    var badge = null;
    var candidates = hero.querySelectorAll('span.rounded-full, [class*="rounded-full"], span[class*="rounded-xl"], .badge');
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c.closest('a, button')) continue;
      if ((c.textContent || '').trim().length > 60) continue;
      badge = c;
      break;
    }
    if (badge) badge.classList.add('otr-uni-badge');

    var ctas = hero.querySelectorAll('a[href*="/assessment"]');
    for (var k = 0; k < ctas.length; k++) ctas[k].classList.add('otr-uni-cta');

    var stats = hero.querySelectorAll('[class*="backdrop-blur"], [class*="bg-white/10"], [class*="bg-white/5"]');
    for (var s = 0; s < stats.length; s++) {
      if (stats[s].closest('a')) continue;
      stats[s].classList.add('otr-uni-stat');
    }

    var icons = hero.querySelectorAll('.h-14.w-14, .h-12.w-12, .h-16.w-16');
    for (var q = 0; q < icons.length; q++) {
      if (icons[q].querySelector('svg')) icons[q].classList.add('otr-uni-icon');
    }
    var detailIcon = hero.querySelector('[class*="rounded-2xl"] > svg');
    if (detailIcon && detailIcon.parentElement && !detailIcon.parentElement.closest('a')) {
      detailIcon.parentElement.classList.add('otr-uni-icon');
    }

    /* ردیف بالای هیرو (نشان + دکمه) وسط‌چین شود */
    if (badge) {
      var top = badge.parentElement;
      var topRow = null;
      while (top && top !== hero) {
        if (top.querySelector('a[href*="/assessment"]')) topRow = top;
        top = top.parentElement;
      }
      if (topRow && topRow !== hero) topRow.classList.add('otr-uni-hero-top');
    }

    /* عنصر داخلی هیرو */
    var inEl = h1;
    while (inEl && inEl.parentElement !== hero) inEl = inEl.parentElement;
    if (inEl && inEl !== hero) inEl.classList.add('otr-uni-hero-in');

    /* کلاس‌های رنگ قدیمی و استایل‌های درون‌خطی رنگ را پاک کن */
    stripColors(hero);
    clearInlineColors(hero);
    hero.style.background = '#fff';
    kids.forEach(function (el) {
      stripColors(el);
      clearInlineColors(el);
    });
    /* لایه‌های مخفی دوباره بررسی شوند تا ایمن بمانند */
    hero.querySelectorAll('.otr-uni-hide').forEach(function (el) { el.style.display = 'none'; });
  }

  /* ---------- ۴) فهرست مطالب ---------- */
  function findSidebar(main) {
    if (!main) return null;
    var grid = main.querySelector('[class*="lg:col-span-8"]');
    if (!grid) return null;
    var p = grid.parentElement;
    if (!p) return null;
    var kids = [].slice.call(p.children);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k === grid || k.contains(grid)) continue;
      var cls = (typeof k.className === 'string') ? k.className : '';
      if (k.tagName === 'ASIDE' || /col-span-4|col-span-5|col-span-3/.test(cls)) return k;
    }
    return null;
  }

  function buildToc(main, hero) {
    if (!main || document.querySelector('.otr-uni-toc')) return;
    if (main.querySelector('.toc')) return; /* کادر فهرست داخلی خود صفحه را داراست */
    if (/^\/(service|arrival|guide|needs|downloads|podcasts|news|after-arrival|faq|austria|immigration|about|contact|privacy|tools|settlement|lawyer|doctors|turkey|admission-deadlines|cost-of-living)(\/?$|-)/.test(PATH)) return;
    var h2s = [].slice.call(main.querySelectorAll('h2')).filter(function (h) {
      if (h.closest('.otr-uni-hero, footer, [aria-hidden="true"], .otr-uni-toc')) return false;
      if (!h.offsetParent) return false;
      var t = (h.textContent || '').trim();
      return t.length > 2;
    });
    if (h2s.length < 3 || h2s.length > 14) return;
    if (main.querySelectorAll('article').length >= 8) return;

    var items = '';
    h2s.forEach(function (h, idx) {
      if (!h.id) h.id = 'otr-sec-' + (idx + 1);
      var t = (h.textContent || '').trim().replace(/\s+/g, ' ');
      if (t.length > 70) t = t.slice(0, 68) + '…';
      items += '<li><a href="#' + h.id + '">' + t.replace(/[&<>"]/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
      }) + '</a></li>';
    });

    var card = document.createElement('nav');
    card.className = 'otr-uni-toc';
    card.setAttribute('aria-label', 'فهرست مطالب صفحه');
    card.innerHTML = '<div class="otr-uni-toc__title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg><span>فهرست مطالب</span></div><ol>' + items + '</ol>';

    var side = findSidebar(main);
    if (side) {
      side.insertBefore(card, side.firstChild);
      return;
    }
    if (hero) {
      card.classList.add('otr-uni-toc--inline');
      hero.insertAdjacentElement('afterend', card);
    }
  }

  /* فعال‌کردن مورد جاری فهرست هنگام اسکرول */
  function trackToc(card) {
    var links = [].slice.call(card.querySelectorAll('a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var el = document.getElementById(id);
      if (el) map[id] = a;
    });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('is-active'); });
        var a = map[en.target.id];
        if (a) a.classList.add('is-active');
      });
    }, { rootMargin: '-90px 0px -70% 0px', threshold: 0 });
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) obs.observe(el);
    });
  }

  /* بعضی صفحه‌های قدیمی یک قاعدهٔ سراسری «.grid» دارند که چیدمان دکمه‌های
     هدر/فوتر را خراب می‌کند؛ کلاس grid را در بخش‌های تزریقی به کلاس امن
     خودمان تبدیل می‌کنیم. */
  function sanitizeInjected() {
    var scopes = document.querySelectorAll('body > header, body > footer, .otr-uni-bar');
    for (var i = 0; i < scopes.length; i++) {
      var grids = scopes[i].querySelectorAll('.grid');
      for (var j = 0; j < grids.length; j++) {
        grids[j].classList.remove('grid');
        grids[j].classList.add('otr-uni-tw-grid');
      }
    }
  }

  ready(function () {
    try {
      var body = document.body;
      if (!body || !body.classList.contains('otr-unified')) return;
      var main = document.querySelector('main') || body;
      sanitizeInjected();
      markActiveNav();
      addBar();

      var h1 = main.querySelector('h1') || document.querySelector('h1');
      var hero = findHero(h1, main);
      if (hero) normalizeHero(hero, h1);

      buildToc(main, hero);
      var toc = document.querySelector('.otr-uni-toc');
      if (toc) trackToc(toc);
    } catch (e) {
      /* خطای این لایه نباید صفحه را از کار بیندازد */
      if (window.console && console.warn) console.warn('[otr-unified]', e && e.message);
    }
  });
})();
