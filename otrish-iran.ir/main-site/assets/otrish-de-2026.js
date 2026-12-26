/* Otrish-neshin – German section (/de/): mobile menu + share chip.
   Uses the same CSS classes as the Persian mobile menu (.otr-mmenu*)
   and the unified chip bar (.otr-uni-chip).

   Change log:
     2026-12-21  German mobile menu drawer (LTR) and share chip for the
                 unified chip bar, built with the Persian CSS classes.
     2026-12-21  SEO/speed pass (theme.py): Latin font preload, inlined de.css,
                 clickable Persian version link (chip bar + footer, fa_path),
                 service hero photos; see build.py HERO_IMAGES. */
(function () {
  'use strict';

  var ICONS = {
    home: '<path d="m3 10 9-7 9 7v10.2H14v-6h-4v6H3V10Z"/>',
   flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
    book: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H20v17H7.5A3.5 3.5 0 0 0 4 22V5.5Z"/><path d="M4 19a3 3 0 0 1 3-3h13"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    check: '<path d="M9 11.5 12 15l7-8"/><path d="M21 12a9 9 0 1 1-5.3-8.2"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h4"/>',
    wallet: '<path d="M4 6h15a2 2 0 0 1 2 2v10H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.1 2.1 4.5-4.6"/>',
    building: '<path d="M4 21V7l8-4v18M12 10h8v11M2 21h20"/><path d="M7 9v.01M7 13v.01M7 17v.01M16 14v.01M16 18v.01"/>',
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
    users: '<path d="M16 21v-1.8a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V21"/><circle cx="9.5" cy="7" r="3.5"/><path d="M17 4.2a3.5 3.5 0 0 1 0 6.6M21 21v-1.8a4 4 0 0 0-3-3.8"/>',
    flag2: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>'
  };

  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.home) + '</svg>';
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var QUICK = [
    { href: '/de/leistungen/', icon: 'book', title: 'Leistungen', desc: '18 Themen', tone: 'gold' },
    { href: '/de/tools/', icon: 'calc', title: 'Rechner', desc: '38 Rechner', tone: 'red' },
    { href: '/de/faq/', icon: 'check', title: 'FAQ', desc: 'Kurze Antworten', tone: 'teal' },
    { href: '/de/kontakt/', icon: 'mail', title: 'Kontakt', desc: 'Wir antworten', tone: 'blue' }
  ];

  var GROUPS = [
    {
      title: 'Leistungen',
      items: [
        { href: '/de/leistungen/', icon: 'compass', title: 'Alle Leistungen', desc: 'Aufenthalt, Arbeit, Wohnen, Steuern' },
        { href: '/de/leistungen/rwr-karte/', icon: 'key', title: 'Rot-Weiß-Rote Karte', desc: 'Punkte, Voraussetzungen, Ablauf', accent: true, badge: 'Top' },
        { href: '/de/leistungen/blue-card/', icon: 'briefcase', title: 'Blaue Karte EU', desc: 'Für Fachkräfte und Absolventen' },
        { href: '/de/leistungen/study-residence/', icon: 'cap', title: 'Studium in Österreich', desc: 'Zulassung, Visum, Sperrkonto' },
        { href: '/de/leistungen/family-reunification/', icon: 'users', title: 'Familiennachzug', desc: 'Ehepartner, Kinder, Eltern' },
        { href: '/de/leistungen/housing-rent/', icon: 'home', title: 'Wohnen & Miete', desc: 'Mietvertrag, Kaution, Richtwert' },
        { href: '/de/leistungen/health-insurance/', icon: 'shield', title: 'Krankenversicherung', desc: 'ÖGK, Selbstversicherung, Kosten' }
      ]
    },
    {
      title: 'Rechner',
      items: [
        { href: '/de/tools/brutto-netto-rechner/', icon: 'calc', title: 'Brutto-Netto-Rechner', desc: 'Nettogehalt 2026 berechnen' },
        { href: '/de/tools/rwr-punkte/', icon: 'star', title: 'RWR-Punkte', desc: 'Punkte für die RWR-Karte' },
        { href: '/de/tools/lebenshaltungskosten-vergleich/', icon: 'wallet', title: 'Lebenshaltungskosten', desc: 'Wien, Graz, Linz im Vergleich' },
        { href: '/de/tools/', icon: 'calc', title: 'Alle 38 Rechner', desc: 'Kostenlos, ohne Anmeldung' }
      ]
    },
    {
      title: 'Seiten',
      items: [
        { href: '/de/', icon: 'home', title: 'Startseite', desc: 'Otrish-neshin auf Deutsch' },
        { href: '/de/ueber-uns/', icon: 'flag', title: 'Über uns', desc: 'Redaktion und Arbeitsweise' },
        { href: '/de/faq/', icon: 'check', title: 'Häufige Fragen', desc: 'Antworten auf einen Blick' },
        { href: '/de/kontakt/', icon: 'mail', title: 'Kontakt', desc: 'WhatsApp, Telegram, E-Mail' }
      ]
    }
  ];
  ICONS.star = '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>';

  function linkHtml(item) {
    return '<a class="otr-mmenu__link' + (item.accent ? ' is-accent' : '') + '" href="' + esc(item.href) + '" data-de-mmenu-link data-otr-mmenu-search="' + esc(item.title + ' ' + item.desc) + '">' +
      '<span class="otr-mmenu__ic">' + svg(item.icon) + '</span>' +
      '<span class="otr-mmenu__txt"><b>' + esc(item.title) + '</b><small>' + esc(item.desc) + '</small></span>' +
      (item.badge ? '<span class="otr-mmenu__badge">' + esc(item.badge) + '</span>' : '') +
      '<span class="otr-mmenu__chev">' + svg('chevron') + '</span></a>';
  }
  function quickHtml(item) {
    return '<a class="otr-mmenu__quick-item is-' + esc(item.tone) + '" href="' + esc(item.href) + '" data-de-mmenu-link>' +
      '<span class="otr-mmenu__quick-ic">' + svg(item.icon) + '</span>' +
      '<span class="otr-mmenu__quick-txt"><b>' + esc(item.title) + '</b><small>' + esc(item.desc) + '</small></span></a>';
  }

  function menuHtml() {
    return '<div class="otr-mmenu__backdrop" data-de-mmenu-close></div>' +
      '<section class="otr-mmenu__panel" id="de-mmenu-panel" role="dialog" aria-modal="true" aria-labelledby="de-mmenu-title">' +
      '<div class="otr-mmenu__head">' +
        '<a class="otr-mmenu__brand" href="/de/" data-de-mmenu-link>' +
          '<span class="otr-mmenu__logo" role="img" aria-label="Logo Otrish-neshin"></span>' +
          '<span><b id="de-mmenu-title">Otrish-neshin</b><small>Menü · Deutsch</small></span>' +
        '</a>' +
        '<button class="otr-mmenu__close" type="button" data-de-mmenu-close aria-label="Menü schließen">' + svg('close') + '</button>' +
      '</div>' +
      '<div class="otr-mmenu__scroll">' +
        '<div class="otr-mmenu__search"><div class="otr-mmenu__search-box">' + svg('search') +
          '<input id="de-mmenu-search" type="search" inputmode="search" placeholder="Im Menü suchen…" aria-label="Mobiles Menü durchsuchen" autocomplete="off">' +
          '<button class="otr-mmenu__clear" type="button" aria-label="Suche löschen" hidden>' + svg('close') + '</button>' +
        '</div></div>' +
        '<a class="otr-mmenu__hero" href="/de/kontakt/" data-de-mmenu-link>' +
          '<span class="otr-mmenu__hero-glow" aria-hidden="true"></span>' +
          '<span class="otr-mmenu__hero-kicker">Direkte Hilfe 2026</span>' +
          '<b>Frage zu Ihrem Fall?</b>' +
          '<small>Schreiben Sie uns auf Deutsch, Englisch oder Persisch – kostenlos und unverbindlich.</small>' +
          '<span class="otr-mmenu__hero-stats"><i>WhatsApp</i><i>E-Mail</i><i>Kostenlos</i></span>' +
          '<span class="otr-mmenu__hero-btn">Kontakt aufnehmen ' + svg('arrow') + '</span>' +
        '</a>' +
        '<div class="otr-mmenu__quick" aria-label="Schnellzugriff">' + QUICK.map(quickHtml).join('') + '</div>' +
        '<nav class="otr-mmenu__nav" aria-label="Mobiles Menü">' +
          GROUPS.map(function (group) {
            return '<section class="otr-mmenu__group" data-de-mmenu-group>' +
              '<div class="otr-mmenu__group-head"><h2>' + esc(group.title) + '</h2><span>' + group.items.length + '</span></div>' +
              '<div class="otr-mmenu__links">' + group.items.map(linkHtml).join('') + '</div></section>';
          }).join('') +
        '</nav>' +
        '<div class="otr-mmenu__nothing" hidden><b>Kein Treffer</b>Versuchen Sie ein anderes Stichwort.</div>' +
        '<div class="otr-mmenu__contact" aria-label="Kontaktwege">' +
          '<a href="https://wa.me/436889763256" target="_blank" rel="noopener" data-de-mmenu-link>' + svg('whatsapp') + '<b>WhatsApp</b><small>+43 688 9763256</small></a>' +
          '<a href="https://t.me/Otrish_neshin" target="_blank" rel="noopener" data-de-mmenu-link>' + svg('telegram') + '<b>Telegram</b><small>@Otrish_neshin</small></a>' +
          '<a href="mailto:otrish.neshin@gmail.com" data-de-mmenu-link>' + svg('mail') + '<b>E-Mail</b><small>otrish.neshin@gmail.com</small></a>' +
        '</div>' +
        '<div class="otr-mmenu__bottom"><span>Otrish-neshin · 2026 · <a href="/" hreflang="fa" lang="fa" style="color:#ffc45c;font-weight:700">فارسی</a></span></div>' +
      '</div></section>';
  }

  function initMenu() {
    if (document.querySelector('.otr-mmenu')) return;
    var buttons = [].slice.call(document.querySelectorAll('[data-de-menu-open]'));
    if (!buttons.length) return;

    var root = document.createElement('div');
    root.className = 'otr-mmenu';
    root.id = 'otr-mmenu';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = menuHtml();
    document.body.appendChild(root);

    var panel = root.querySelector('.otr-mmenu__panel');
    var closeButton = root.querySelector('.otr-mmenu__close');
    var searchInput = root.querySelector('#de-mmenu-search');
    var clearButton = root.querySelector('.otr-mmenu__clear');
    var nothing = root.querySelector('.otr-mmenu__nothing');
    var links = [].slice.call(root.querySelectorAll('[data-de-mmenu-link]'));
    var menuLinks = [].slice.call(root.querySelectorAll('.otr-mmenu__link'));
    var groups = [].slice.call(root.querySelectorAll('[data-de-mmenu-group]'));
    var isOpen = false;
    var activeTrigger = null;
    var previousFocus = null;

    var path = (location.pathname.replace(/\/+$/, '') || '/');
    links.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (!href || /^(https?:|mailto:|tel:|#)/.test(href)) return;
      var clean = (href.split('#')[0].replace(/\/+$/, '') || '/');
      if (clean === path) link.classList.add('is-current');
    });

    function open(trigger) {
      if (isOpen) return;
      isOpen = true;
      activeTrigger = trigger || activeTrigger;
      previousFocus = document.activeElement;
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('otr-mmenu-lock');
      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'true');
        activeTrigger.setAttribute('aria-label', 'Menü schließen');
      }
      window.setTimeout(function () { closeButton.focus({ preventScroll: true }); }, 70);
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('otr-mmenu-lock');
      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'false');
        activeTrigger.setAttribute('aria-label', 'Menü öffnen');
      }
      if (previousFocus && previousFocus !== document.body && previousFocus.focus) {
        previousFocus.focus({ preventScroll: true });
      }
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function (event) {
        event.preventDefault();
        if (isOpen) close(); else open(btn);
      });
    });
    root.addEventListener('click', function (event) {
      if (event.target.closest('[data-de-mmenu-close]')) { close(); return; }
      if (event.target.closest('[data-de-mmenu-link]')) close();
    });
    document.addEventListener('keydown', function (event) {
      if (!isOpen) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      var focusables = [].slice.call(panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])'))
        .filter(function (el) { return !el.hidden && el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    var desktop = window.matchMedia('(min-width: 1280px)');
    var handleDesktop = function () { if (desktop.matches) close(); };
    if (desktop.addEventListener) desktop.addEventListener('change', handleDesktop);
    else desktop.addListener(handleDesktop);

    function filterMenu() {
      var q = searchInput.value.trim().toLowerCase();
      var visible = 0;
      menuLinks.forEach(function (link) {
        var hay = String(link.getAttribute('data-otr-mmenu-search') || link.textContent || '').toLowerCase();
        var match = !q || hay.indexOf(q) > -1;
        link.hidden = !match;
        if (match) visible += 1;
      });
      groups.forEach(function (group) {
        group.hidden = !group.querySelector('.otr-mmenu__link:not([hidden])');
      });
      nothing.hidden = visible > 0;
      clearButton.hidden = !q;
    }
    if (searchInput) {
      searchInput.addEventListener('input', filterMenu);
      clearButton.addEventListener('click', function () {
        searchInput.value = '';
        filterMenu();
        searchInput.focus();
      });
    }
  }

  /* ---------- Share chip (unified chip bar) ---------- */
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

  document.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('[data-de-share]') : null;
    if (!btn) return;
    event.preventDefault();
    if (navigator.share) {
      navigator.share({ title: document.title, url: location.href }).catch(function () {});
      return;
    }
    var label = btn.querySelector('span');
    copyText(location.href).then(function () {
      if (!label) return;
      var old = label.textContent;
      label.textContent = 'Link kopiert ✓';
      setTimeout(function () { label.textContent = old; }, 1800);
    });
  });

  function boot() {
    try { initMenu(); } catch (e) { if (window.console && console.warn) console.warn('[de]', e && e.message); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
