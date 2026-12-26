/* اسلایدر افقی بخش «اقدامات ضروری ۸گانه پس از ورود به اتریش» صفحهٔ اصلی.
   فقط همین بخش را هدف می‌گیرد: ردیف کارت‌ها را به اسلایدر تبدیل می‌کند و
   دو دکمهٔ جابه‌جایی اضافه می‌کند؛ وقتی به ابتدا یا انتها برسد، دکمهٔ مربوطه
   غیرفعال می‌شود. */
(function () {
  var LEFT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  var RIGHT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

  function setup(track) {
    if (track.getAttribute('data-otr-arr') === '1') return;
    var section = track.closest('section');
    if (!section) return;
    track.setAttribute('data-otr-arr', '1');
    track.classList.add('otr-arr-track');

    var nav = document.createElement('div');
    nav.className = 'otr-arr-nav';
    nav.innerHTML =
      '<button type="button" data-otr-arr-prev aria-label="کارت قبلی">' + RIGHT_ICON + '</button>' +
      '<button type="button" data-otr-arr-next aria-label="کارت بعدی">' + LEFT_ICON + '</button>';
    track.parentNode.insertBefore(nav, track);

    var prev = nav.querySelector('[data-otr-arr-prev]');
    var next = nav.querySelector('[data-otr-arr-next]');

    function step() {
      var card = track.firstElementChild;
      var width = card ? card.getBoundingClientRect().width : 300;
      return Math.max(width + 14, track.clientWidth * 0.5);
    }

    /* در چیدمان راست‌به‌چپ، scrollLeft منفی می‌شود؛ موقعیت را از قدر مطلق می‌سنجیم. */
    function maxScroll() {
      return track.scrollWidth - track.clientWidth;
    }

    function progress() {
      return Math.abs(track.scrollLeft);
    }

    function sync() {
      var max = maxScroll();
      var pos = progress();
      prev.disabled = pos <= 4;
      next.disabled = pos >= max - 4;
      nav.style.display = max <= 4 ? 'none' : 'flex';
    }

    function delta() {
      return (getComputedStyle(track).direction === 'rtl' ? -1 : 1) * step();
    }

    prev.addEventListener('click', function () {
      track.scrollBy({ left: -delta(), behavior: 'smooth' });
    });
    next.addEventListener('click', function () {
      track.scrollBy({ left: delta(), behavior: 'smooth' });
    });
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    window.addEventListener('load', sync);
    if (window.ResizeObserver) new ResizeObserver(sync).observe(track);
    window.setTimeout(sync, 300);
    window.setTimeout(sync, 1200);
    sync();
  }

  function scan() {
    var heads = document.querySelectorAll('h2');
    for (var i = 0; i < heads.length; i++) {
      var head = heads[i];
      if ((head.textContent || '').indexOf('اقدامات ضروری') === -1) continue;
      var section = head.closest('section');
      if (!section) continue;
      var track = section.querySelector('.mobile-swipe-slider');
      if (track) setup(track);
    }
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = window.setTimeout(function () {
      timer = null;
      scan();
    }, 80);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule);
  } else {
    schedule();
  }

  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
