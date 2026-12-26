/* ============================================================
   منوی موبایل اتریش‌نشین
   جایگزین سبک و مستقل منوی موبایل؛ بدون وابستگی به باندل ری‌اکت.
   ============================================================ */
(function () {
  'use strict';

  if (window.__otrMobileMenuReady) return;
  window.__otrMobileMenuReady = true;

  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v10.2H14v-6h-4v6H3V10Z"/>',
    flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
    book: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H20v17H7.5A3.5 3.5 0 0 0 4 22V5.5Z"/><path d="M4 19a3 3 0 0 1 3-3h13"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    arrival: '<path d="m3 16 18-6-2-4-6 2-5-5-2 1 3 5-4 1.5L3 16Z"/><path d="M3 21h18"/>',
    spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 16v4M21 18h-4"/>',
    users: '<path d="M16 21v-1.8a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V21"/><circle cx="9.5" cy="7" r="3.5"/><path d="M17 4.2a3.5 3.5 0 0 1 0 6.6M21 21v-1.8a4 4 0 0 0-3-3.8"/>',
    check: '<path d="M9 11.5 12 15l7-8"/><path d="M21 12a9 9 0 1 1-5.3-8.2"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h4"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    wallet: '<path d="M4 6h15a2 2 0 0 1 2 2v10H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.1 2.1 4.5-4.6"/>',
    building: '<path d="M4 21V7l8-4v18M12 10h8v11M2 21h20"/><path d="M7 9v.01M7 13v.01M7 17v.01M16 14v.01M16 18v.01"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    news: '<path d="M4 5h13v14H4z"/><path d="M17 9h3v8a2 2 0 0 1-2 2H6"/><path d="M7 9h7M7 12h7M7 15h4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16.2 7.8-2.4 6-6 2.4 2.4-6 6-2.4Z"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 8-8M16 4l4 4M14 6l3 3"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    whatsapp: '<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.4-4.8A8.5 8.5 0 1 1 20.5 11.6Z"/><path d="M8.5 8.2c.3-.6.6-.6 1-.6h.4c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.5l-.5.6c-.1.1-.2.3-.1.5.4.7 1.3 1.6 2.1 2 .2.1.4 0 .5-.1l.6-.7c.1-.2.3-.3.5-.2l1.7.8c.2.1.3.3.3.5v.5c0 .5-.4 1.1-1 1.3-.4.2-1 .3-1.6.1-1-.3-2.3-1-3.4-2.1-1.1-1.1-1.7-2.4-2-3.3-.2-.6-.1-1.2.1-1.6Z"/>',
    telegram: '<path d="m21 4-3 16-5.5-4.5L9 19v-3.8L18.5 6 7.5 14.2 3 11l18-7Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
    menu: '<path d="M4 5h16M4 12h16M4 19h16"/>'
  };

  const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.home}</svg>`;
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const QUICK = [
    { href: '/downloads', icon: 'download', title: 'دانلودها', desc: 'فرم‌های رسمی', tone: 'gold' },
    { href: '/news', icon: 'news', title: 'اخبار', desc: 'به‌روز روزانه', tone: 'red' },
    { href: '/immigration', icon: 'map', title: 'مسیرها', desc: 'انتخاب اقامت', tone: 'teal' },
    { href: '/articles', icon: 'book', title: 'مقالات', desc: 'راهنمای ۲۰۲۶', tone: 'blue' }
  ];

  const GROUPS = [
    {
      title: 'صفحه‌های اصلی',
      items: [
        { href: '/', icon: 'home', title: 'خانه', desc: 'صفحه اصلی اتریش‌نشین' },
        { href: '/about', icon: 'flag', title: 'اتریش‌نشین', desc: 'درباره ما و ارتباط مستقیم' },
        { href: '/immigration', icon: 'map', title: 'مسیرهای اقامت', desc: 'انتخاب مسیر مناسب و مدارک' },
        { href: '/after-arrival', icon: 'arrival', title: 'خدمات پس از ورود', desc: 'از Meldezettel تا اقامت و بیمه', accent: true, badge: 'پیشنهاد' },
        { href: '/articles', icon: 'book', title: 'مقالات تخصصی', desc: 'آرشیو راهنماهای ۲۰۲۶' },
        { href: '/austria', icon: 'flag', title: 'اتریش', desc: 'راهنمای جامع کشور اتریش' },
        { href: '/news', icon: 'news', title: 'اخبار اتریش', desc: 'اخبار روز، خودکار و دسته‌بندی‌شده', badge: 'روزانه' },
        { href: '/downloads', icon: 'download', title: 'دانلودها', desc: 'فرم‌ها و لینک‌های رسمی مهاجرت', badge: 'جدید' },
        { href: '/needs/', icon: 'pin', title: 'نیازمندی‌ها', desc: 'دایرکتوری کسب‌وکارهای فارسی‌زبان اتریش' },
        { href: '/podcasts', icon: 'mic', title: 'پادکست‌ها', desc: 'شنیدن تحلیل‌های صوتی' },
        { href: '/assessment/', icon: 'spark', title: 'ارزیابی رایگان', desc: 'سنجش شانس اقامت در ۱۲ مسیر' }
      ]
    },
    {
      title: 'ایالت‌های اتریش',
      items: [
        { href: '/austria/wien', icon: 'flag', title: 'وین', desc: 'Wien — راهنمای ایالت' },
        { href: '/austria/niederosterreich', icon: 'flag', title: 'اتریش سفلی', desc: 'Niederösterreich — راهنمای ایالت' },
        { href: '/austria/oberosterreich', icon: 'flag', title: 'اتریش علیا', desc: 'Oberösterreich — راهنمای ایالت' },
        { href: '/austria/salzburg', icon: 'flag', title: 'زالتسبورگ', desc: 'Salzburg — راهنمای ایالت' },
        { href: '/austria/tirol', icon: 'flag', title: 'تیرول', desc: 'Tirol — راهنمای ایالت' },
        { href: '/austria/steiermark', icon: 'flag', title: 'اشتایرمارک', desc: 'Steiermark — راهنمای ایالت' },
        { href: '/austria/kaernten', icon: 'flag', title: 'کرنتن', desc: 'Kärnten — راهنمای ایالت' },
        { href: '/austria/vorarlberg', icon: 'flag', title: 'فورآرلبرگ', desc: 'Vorarlberg — راهنمای ایالت' },
        { href: '/austria/burgenland', icon: 'flag', title: 'بورگنلاند', desc: 'Burgenland — راهنمای ایالت' }
      ]
    },
    {
      title: 'قدم‌های پس از ورود',
      items: [
        { href: '/arrival/meldezettel', icon: 'pin', title: 'ثبت آدرس (Meldezettel)', desc: 'فرم و راهنمای سه‌روزه' },
        { href: '/arrival/krankenversicherung-ogk', icon: 'shield', title: 'بیمهٔ ÖGK', desc: 'ثبت بیمه و کارت e-card' },
        { href: '/arrival/bankkonto', icon: 'wallet', title: 'حساب بانکی', desc: 'افتتاح حساب و IBAN اتریشی' },
        { href: '/arrival/aufenthaltstitel', icon: 'key', title: 'کارت اقامت', desc: 'دریافت و تمدید کارت' }
      ]
    },
    {
      title: 'ابزارها و محاسبه‌گرها',
      items: [
        { href: '/feature/brutto-netto', icon: 'calc', title: 'حقوق خالص', desc: 'تبدیل Brutto به Netto' },
        { href: '/feature/rwr-points', icon: 'star', title: 'امتیاز RWR', desc: 'محاسبه امتیاز کارت اقامت' },
        { href: '/feature/financial-means', icon: 'wallet', title: 'تمکن مالی', desc: 'برآورد موجودی بانکی' },
        { href: '/feature/svs-calc', icon: 'shield', title: 'بیمه SVS', desc: 'مالیات و بیمه فریلنسر' },
        { href: '/feature/ma35-branches', icon: 'building', title: 'شعب MA35', desc: 'مسیریاب ۲۳ منطقهٔ وین' },
        { href: '/cost-of-living', icon: 'chart', title: 'هزینهٔ زندگی', desc: 'مقایسهٔ ۶ شهر اتریش' }
      ]
    },
    {
      title: 'همراهی و خدمات',
      items: [
        { href: '/feature/arrival-check', icon: 'check', title: 'چک‌لیست روزهای اول', desc: 'گام‌به‌گام استقرار در اتریش' },
        { href: '/feature/persian-dir', icon: 'users', title: 'پزشکان و خدمات فارسی‌زبان', desc: 'پزشک، مترجم و خدمات' },
        { href: '/service-finder', icon: 'pin', title: 'نقشهٔ خدمات', desc: 'خدمات فارسی‌زبان در اتریش' },
        { href: '/guide/living', icon: 'home', title: 'مسکن و زندگی', desc: 'اجاره، محله و قرارداد' }
      ]
    },
    {
      title: 'راهنمای زندگی در اتریش',
      items: [
        { href: '/guide', icon: 'book', title: 'همهٔ راهنماها', desc: 'پنج راهنمای جامع ۲۰۲۶' },
        { href: '/guide/immigration', icon: 'compass', title: 'راهنمای مهاجرت', desc: 'همهٔ مسیرها و مدارک' },
        { href: '/guide/work', icon: 'briefcase', title: 'کار و RWR', desc: 'کارفرما، حقوق و امتیاز' },
        { href: '/article/%D8%AA%D8%AD%D8%B5%DB%8C%D9%84_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4_%DB%B2%DB%B0%DB%B2%DB%B6', icon: 'cap', title: 'تحصیل در اتریش', desc: 'پذیرش، ویزا و دانشگاه' },
        { href: '/guide/residence', icon: 'key', title: 'اقامت دائم و شهروندی', desc: 'RWR Plus و پاسپورت' }
      ]
    }
  ];

  function linkHtml(item) {
    return `<a class="otr-mmenu__link${item.accent ? ' is-accent' : ''}" href="${esc(item.href)}" data-otr-mmenu-link data-otr-mmenu-search="${esc(item.title + ' ' + item.desc)}">
      <span class="otr-mmenu__ic">${svg(item.icon)}</span>
      <span class="otr-mmenu__txt"><b>${esc(item.title)}</b><small>${esc(item.desc)}</small></span>
      ${item.badge ? `<span class="otr-mmenu__badge">${esc(item.badge)}</span>` : ''}
      <span class="otr-mmenu__chev">${svg('chevron')}</span>
    </a>`;
  }

  function quickHtml(item) {
    return `<a class="otr-mmenu__quick-item is-${esc(item.tone)}" href="${esc(item.href)}" data-otr-mmenu-link>
      <span class="otr-mmenu__quick-ic">${svg(item.icon)}</span>
      <span class="otr-mmenu__quick-txt"><b>${esc(item.title)}</b><small>${esc(item.desc)}</small></span>
    </a>`;
  }

  function menuHtml() {
    return `<div class="otr-mmenu__backdrop" data-otr-mmenu-close></div>
      <section class="otr-mmenu__panel" id="otr-mmenu-panel" role="dialog" aria-modal="true" aria-labelledby="otr-mmenu-title">
        <div class="otr-mmenu__head">
          <a class="otr-mmenu__brand" href="/" data-otr-mmenu-link>
            <span class="otr-mmenu__logo" role="img" aria-label="لوگوی اتریش‌نشین"></span>
            <span><b id="otr-mmenu-title">اتریش‌نشین</b><small>منوی دسترسی · همراه فارسی‌زبانان اتریش</small></span>
          </a>
          <button class="otr-mmenu__close" type="button" data-otr-mmenu-close aria-label="بستن منو">${svg('close')}</button>
        </div>
        <div class="otr-mmenu__scroll">
          <div class="otr-mmenu__search">
            <div class="otr-mmenu__search-box">
              ${svg('search')}
              <input id="otr-mmenu-search" type="search" inputmode="search" placeholder="در منو جست‌وجو کنید…" aria-label="جستجو در منوی موبایل" autocomplete="off">
              <button class="otr-mmenu__clear" type="button" aria-label="پاک کردن جستجو" hidden>${svg('close')}</button>
            </div>
          </div>
          <a class="otr-mmenu__hero" href="/assessment/" data-otr-mmenu-link>
            <span class="otr-mmenu__hero-glow" aria-hidden="true"></span>
            <span class="otr-mmenu__hero-kicker">ارزیابی هوشمند ۲۰۲۶</span>
            <b>شانس اقامت خود را بسنجید</b>
            <small>۱۲ مسیر اقامت، امتیاز RWR و تمکن مالی در یک ارزیابی کوتاه</small>
            <span class="otr-mmenu__hero-stats"><i>۱۲ مسیر</i><i>امتیاز RWR</i><i>رایگان</i></span>
            <span class="otr-mmenu__hero-btn">شروع ارزیابی رایگان ${svg('arrow')}</span>
          </a>
          <div class="otr-mmenu__quick" aria-label="دسترسی سریع">
            ${QUICK.map(quickHtml).join('')}
          </div>
          <nav class="otr-mmenu__nav" aria-label="منوی موبایل">
            ${GROUPS.map((group, idx) => `<details class="otr-mmenu__group" data-otr-mmenu-group${idx === 0 ? ' open' : ''}>
              <summary class="otr-mmenu__group-head"><h2>${esc(group.title)}</h2><span class="otr-mmenu__group-meta"><span class="otr-mmenu__group-count">${esc(String(group.items.length))}</span><span class="otr-mmenu__group-chev">${svg('chevron')}</span></span></summary>
              <div class="otr-mmenu__links">${group.items.map(linkHtml).join('')}</div>
            </details>`).join('')}
          </nav>
          <div class="otr-mmenu__nothing" hidden><b>نتیجه‌ای پیدا نشد</b>عبارت دیگری را جست‌وجو کنید.</div>
          <div class="otr-mmenu__contact" aria-label="راه‌های تماس">
            <a href="https://wa.me/436889763256" target="_blank" rel="noopener" data-otr-mmenu-link>${svg('whatsapp')}<b>واتساپ</b><small>+43 688 9763256</small></a>
            <a href="https://t.me/Otrish_neshin" target="_blank" rel="noopener" data-otr-mmenu-link>${svg('telegram')}<b>تلگرام</b><small>@Otrish_neshin</small></a>
            <a href="mailto:otrish.neshin@gmail.com" data-otr-mmenu-link>${svg('mail')}<b>ایمیل</b><small>otrish.neshin@gmail.com</small></a>
          </div>
          <div class="otr-mmenu__bottom"><span>اتریش‌نشین · ۲۰۲۶</span></div>
        </div>
      </section>`;
  }

  function init() {
    if (document.querySelector('.otr-mmenu')) return;

    const root = document.createElement('div');
    root.className = 'otr-mmenu';
    root.id = 'otr-mmenu';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = menuHtml();
    document.body.appendChild(root);

    document.body.classList.add('otr-mmenu-ready');

    const panel = root.querySelector('.otr-mmenu__panel');
    const closeButton = root.querySelector('.otr-mmenu__close');
    const searchInput = root.querySelector('#otr-mmenu-search');
    const clearButton = root.querySelector('.otr-mmenu__clear');
    const nothing = root.querySelector('.otr-mmenu__nothing');
    const links = [...root.querySelectorAll('[data-otr-mmenu-link]')];
    const menuLinks = [...root.querySelectorAll('.otr-mmenu__link')];
    const groups = [...root.querySelectorAll('[data-otr-mmenu-group]')];
    let isOpen = false;
    let activeTrigger = null;
    let previousFocus = null;

    /* دکمهٔ منوی ری‌اکت را نگه می‌داریم؛ در صفحات استاتیک خودمان دکمه اضافه می‌کنیم. */
    const reactTrigger = document.querySelector('header button[aria-label="باز کردن منو"], header button[aria-label="بستن منو"]');
    const staticHeader = document.querySelector('header');
    const staticNav = staticHeader ? staticHeader.querySelector('nav.top') : null;

    if (!reactTrigger && staticHeader && staticNav) {
      document.body.classList.add('otr-mmenu-static');
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'otr-mmenu-trigger';
      trigger.setAttribute('aria-label', 'باز کردن منو');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.innerHTML = svg('menu');
      (staticHeader.querySelector('.wrap') || staticHeader).appendChild(trigger);
    }

    /* مسیر فعال را مشخص می‌کند. */
    const path = (location.pathname.replace(/\/+$/, '') || '/');
    links.forEach(link => {
      const href = link.getAttribute('href') || '';
      if (!href || /^(https?:|mailto:|tel:|#)/.test(href)) return;
      const clean = (href.split('#')[0].replace(/\/+$/, '') || '/');
      if (clean === path) link.classList.add('is-current');
    });

    function setLocked(locked) {
      document.body.classList.toggle('otr-mmenu-lock', locked);
    }

    function open(trigger) {
      if (isOpen) return;
      isOpen = true;
      activeTrigger = trigger || activeTrigger;
      previousFocus = document.activeElement;
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      setLocked(true);
      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'true');
        activeTrigger.setAttribute('aria-label', 'بستن منو');
      }
      window.setTimeout(() => closeButton.focus({ preventScroll: true }), 70);
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden', 'true');
      setLocked(false);
      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'false');
        activeTrigger.setAttribute('aria-label', 'باز کردن منو');
      }
      if (previousFocus && previousFocus !== document.body && previousFocus.focus) {
        previousFocus.focus({ preventScroll: true });
      }
    }

    /* کلیک روی دکمهٔ منوی هدر (ری‌اکت یا استاتیک) */
    document.addEventListener('click', function (event) {
      const target = event.target && event.target.closest
        ? event.target.closest('button[aria-label="باز کردن منو"], button[aria-label="بستن منو"]')
        : null;
      if (!target || target.closest('.otr-mmenu') || !target.closest('header')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isOpen) close();
      else open(target);
    }, true);

    root.addEventListener('click', function (event) {
      if (event.target.closest('[data-otr-mmenu-close]')) {
        close();
        return;
      }
      if (event.target.closest('[data-otr-mmenu-link]')) {
        close();
      }
    });

    document.addEventListener('keydown', function (event) {
      if (!isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])')]
        .filter(el => !el.hidden && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    function filterMenu() {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;
      menuLinks.forEach(link => {
        const haystack = String(link.dataset.otrMmenuSearch || link.textContent || '').toLowerCase();
        const match = !q || haystack.includes(q);
        link.hidden = !match;
        if (match) visible += 1;
      });
      groups.forEach(group => {
        const hasVisible = !!group.querySelector('.otr-mmenu__link:not([hidden])');
        group.hidden = !hasVisible;
        if (q && hasVisible && group.tagName === 'DETAILS') group.open = true;
      });
      nothing.hidden = visible > 0;
      clearButton.hidden = !q;
    }

    searchInput.addEventListener('input', filterMenu);
    clearButton.addEventListener('click', function () {
      searchInput.value = '';
      filterMenu();
      searchInput.focus();
    });

    const desktop = window.matchMedia('(min-width: 1280px)');
    const handleDesktop = () => { if (desktop.matches) close(); };
    if (desktop.addEventListener) desktop.addEventListener('change', handleDesktop);
    else desktop.addListener(handleDesktop);

    /* در صورت رندر دوبارهٔ هدر توسط ری‌اکت، دکمهٔ استاتیک لازم نیست. */
    window.addEventListener('pageshow', function () {
      if (!root.classList.contains('is-open')) setLocked(false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
