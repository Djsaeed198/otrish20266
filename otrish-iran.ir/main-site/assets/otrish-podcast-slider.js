/* اسلایدر افقی بخش پادکست صفحهٔ اصلی.
   فقط همین بخش را هدف می‌گیرد: نوار کارت‌ها را به اسلایدر تبدیل می‌کند و
   دو دکمهٔ جابه‌جایی اضافه می‌کند؛ وقتی به ابتدا یا انتها برسد، دکمهٔ مربوطه
   غیرفعال می‌شود. */
(function () {
  var LEFT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  var RIGHT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

  function isPodcastHeading(el) {
    var text = (el.textContent || '').replace(/\u200c/g, '');
    return text.indexOf('پادکست') !== -1 && text.indexOf('گزارش') !== -1;
  }

  function setup(track) {
    if (track.getAttribute('data-otr-pod') === '1') return;
    var section = track.closest('section');
    if (!section) return;
    track.setAttribute('data-otr-pod', '1');
    track.classList.add('otr-pod-track');

    var nav = document.createElement('div');
    nav.className = 'otr-pod-nav';
    nav.innerHTML =
      '<button type="button" data-otr-pod-prev aria-label="کارت قبلی">' + RIGHT_ICON + '</button>' +
      '<button type="button" data-otr-pod-next aria-label="کارت بعدی">' + LEFT_ICON + '</button>';
    track.parentNode.insertBefore(nav, track);

    var prev = nav.querySelector('[data-otr-pod-prev]');
    var next = nav.querySelector('[data-otr-pod-next]');

    function step() {
      var card = track.firstElementChild;
      var width = card ? card.getBoundingClientRect().width : 320;
      return Math.max(width + 16, track.clientWidth * 0.8);
    }

    /* در راست‌به‌چپ، scrollLeft منفی است؛ برای همین جهت‌ها را از موقعیت واقعی می‌سنجیم. */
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

    /* در چیدمان راست‌به‌چپ، مقدار scrollLeft منفی می‌شود؛ برای همین جهت
       لغزش را از جهت واقعی متن می‌گیریم تا دکمه‌ها در هر مرورگری درست کار کنند. */
    function delta() {
      /* در RTL مقدار scrollLeft از صفر به سمت منفی می‌رود، پس «بعدی» منفی است. */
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
    var tracks = document.querySelectorAll('#metrics-briefings .mobile-swipe-slider');
    for (var i = 0; i < tracks.length; i++) {
      var section = tracks[i].closest('section');
      var heading = section && section.querySelector('h2');
      if (heading && isPodcastHeading(heading)) setup(tracks[i]);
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
