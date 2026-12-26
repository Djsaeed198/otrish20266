/* ==========================================================================
   اتریش‌نشین — رفتار مگامنوی ۲۰۲۶ (صفحه‌های داخلی)
   باز و بسته شدن با هاور/کلیک، بستن پنل‌های دیگر، جای‌گذاری پنل در کادر دید،
   بستن با Escape یا کلیک بیرون. صفحهٔ اصلی این اسکریپت را اجرا نمی‌کند.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__otrMegaReady) return;
  window.__otrMegaReady = true;

  var DESKTOP = '(min-width: 1280px)';

  function isDesktop() {
    return window.matchMedia(DESKTOP).matches;
  }

  function setupNav(nav) {
    if (nav.dataset.otrMegaReady === '1') return;
    nav.dataset.otrMegaReady = '1';

    var menus = Array.prototype.slice.call(nav.querySelectorAll('details.otr-mega'));
    if (!menus.length) return;

    var openTimer = null;
    var closeTimer = null;

    function closeAll(except) {
      menus.forEach(function (d) {
        if (d !== except && d.open) d.open = false;
      });
    }

    function placePanel(details) {
      var panel = details.querySelector('.otr-mega__panel');
      if (!panel) return;
      panel.style.right = '';
      panel.style.left = '';
      var rect = panel.getBoundingClientRect();
      var vw = document.documentElement.clientWidth || window.innerWidth || 1280;
      if (rect.left < 12) {
        panel.style.right = 'auto';
        panel.style.left = '0';
      } else if (rect.right > vw - 12) {
        panel.style.left = 'auto';
        panel.style.right = '0';
      }
    }

    menus.forEach(function (details) {
      var summary = details.querySelector('.otr-mega-top');
      if (!summary) return;

      details.addEventListener('toggle', function () {
        if (details.open) {
          closeAll(details);
          placePanel(details);
        }
      });

      if (summary && !summary.hasAttribute('aria-haspopup')) {
        summary.setAttribute('aria-haspopup', 'true');
      }

      details.addEventListener('pointerenter', function (event) {
        if (event.pointerType === 'touch' || !isDesktop()) return;
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
        if (openTimer) clearTimeout(openTimer);
        openTimer = setTimeout(function () {
          if (!isDesktop() || details.open) return;
          menus.forEach(function (other) { if (other !== details && !other.contains(document.activeElement)) other.open = false; });
          details.open = true;
        }, 70);
      });

      details.addEventListener('pointerleave', function (event) {
        if (event.pointerType === 'touch' || !isDesktop()) return;
        if (openTimer) { clearTimeout(openTimer); openTimer = null; }
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = setTimeout(function () {
          if (details.open) details.open = false;
        }, 220);
      });

      details.addEventListener('focusout', function () {
        setTimeout(function () {
          if (!details.contains(document.activeElement)) details.open = false;
        }, 140);
      });
    });

    document.addEventListener('pointerdown', function (event) {
      if (!event.target || !event.target.closest) return;
      if (!event.target.closest('nav.otr-mega-nav')) closeAll(null);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var opened = menus.filter(function (d) { return d.open; });
      if (!opened.length) return;
      event.preventDefault();
      closeAll(null);
      var summary = opened[0].querySelector('.otr-mega-top');
      if (summary && summary.focus) summary.focus();
    });

    window.addEventListener('resize', function () {
      if (!isDesktop()) { closeAll(null); return; }
      menus.forEach(function (d) { if (d.open) placePanel(d); });
    });
  }


  function normPath(value) {
    var p = String(value || '/').split('#')[0].split('?')[0];
    try { p = decodeURI(p); } catch (e) { /* همان */ }
    p = p.replace(/\/+$/, '');
    return p || '/';
  }

  /* صفحهٔ جاری را روی منوی اصلی و زیرمنو مشخص می‌کند (هدر از partial ساخته می‌شود). */
  function markActive(nav) {
    var cur = normPath(location.pathname);
    var home = nav.querySelector(':scope > a.otr-mega-top[href="/"]');
    if (home) {
      var onHome = cur === '/';
      home.classList.toggle('is-active', onHome);
      if (onHome) home.setAttribute('aria-current', 'page');
      else home.removeAttribute('aria-current');
    }
    var menus = Array.prototype.slice.call(nav.querySelectorAll('details.otr-mega'));
    menus.forEach(function (d) {
      var exact = false;
      var prefix = false;
      d.querySelectorAll('.otr-mega__item').forEach(function (a) {
        var href = a.getAttribute('href') || '';
        a.classList.remove('is-current');
        a.removeAttribute('aria-current');
        if (href.indexOf('#') !== -1) return;
        var base = normPath(href);
        if (cur === base) {
          exact = true;
          a.classList.add('is-current');
          a.setAttribute('aria-current', 'page');
        } else if (base !== '/' && cur.indexOf(base + '/') === 0) {
          prefix = true;
        }
      });
      d.dataset.otrActive = exact ? 'exact' : (prefix ? 'prefix' : '');
      var s = d.querySelector('summary');
      if (s) s.classList.remove('is-active');
    });
    var active = menus.filter(function (d) { return d.dataset.otrActive === 'exact'; })[0] ||
                 menus.filter(function (d) { return d.dataset.otrActive === 'prefix'; })[0];
    menus.forEach(function (d) {
      delete d.dataset.otrActive;
      if (d === active) {
        var s = d.querySelector('summary');
        if (s) s.classList.add('is-active');
      }
    });
  }

  var homeObserver = null;

  /* صفحهٔ اصلی: منوی یکسان را داخل جای‌گاه هدر React قرار می‌دهد. */
  function fillHomeSlot() {
    var slot = document.getElementById('otr-home-mega-slot');
    if (!slot) return false;
    var nav = slot.querySelector('nav.otr-mega-nav');
    if (!nav) {
      var tpl = document.getElementById('otr-mega-nav-template');
      if (!tpl) return false;
      slot.innerHTML = '';
      slot.appendChild(tpl.content.cloneNode(true));
      nav = slot.querySelector('nav.otr-mega-nav');
    }
    if (nav) {
      setupNav(nav);
      markActive(nav);
    }
    return true;
  }

  function watchHomeSlot() {
    if (homeObserver || !window.MutationObserver) return;
    if (!document.body || !document.getElementById('otr-mega-nav-template')) return;
    homeObserver = new MutationObserver(function () {
      fillHomeSlot();
    });
    homeObserver.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    /* همیشه راه‌اندازی می‌شود تا اگر صفحه در عرض موبایل باز و بعد بزرگ‌تر شد، منو کار کند. */
    fillHomeSlot();
    watchHomeSlot();
    document.querySelectorAll('nav.otr-mega-nav[data-otr-mega-nav]').forEach(function (nav) {
      setupNav(nav);
      markActive(nav);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);
  window.addEventListener('pageshow', init);
})();
