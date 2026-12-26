/* رنگ‌بندی کارت‌های «اقدامات ضروری ۸گانه پس از ورود به اتریش»
   هشت طیف نرم و متفاوت: فیروزه‌ای، نیلی، کهربایی، گلبهی، زمردی، آبی آسمانی،
   بنفش و نارنجی. هر مدخل: [پس‌زمینهٔ کارت، حاشیه، حاشیه در هاور، پس‌زمینهٔ آیکون، رنگ آیکون]
   این فایل فقط همان هشت کارت را پیدا و رنگ‌آمیزی می‌کند. */
(function () {
  var TONES = [
    ['#f3fafb', '#b7dbe4', '#4d94a8', '#e0f2f7', '#0e5568'],
    ['#f6f6fe', '#c7c9f2', '#6f76e0', '#e7e9fd', '#3f46c4'],
    ['#fffbf0', '#f2ddae', '#d9a53a', '#fdf0cf', '#96631a'],
    ['#fff6f7', '#f6cbd2', '#dd708a', '#fde3e7', '#b03a52'],
    ['#f3fbf7', '#bfe6d2', '#4cac81', '#ddf5e7', '#1c7a53'],
    ['#f4faff', '#c2ddf5', '#59a6da', '#e2f1fd', '#1f6396'],
    ['#faf6ff', '#ddc9f5', '#9a72d3', '#f0e5fd', '#6b3fa8'],
    ['#fff8f3', '#f6d5b8', '#dc8b48', '#fde7d5', '#a2550f']
  ];
  var VARS = ['--otr-card-bg', '--otr-card-border', '--otr-card-hover', '--otr-icon-bg', '--otr-icon-fg'];
  /* هر کارت به صفحهٔ کامل همان موضوع وصل می‌شود (به همان ترتیب کارت‌ها). */
  var ROUTES = [
    '/arrival/meldezettel',
    '/arrival/mietvertrag',
    '/arrival/bankkonto',
    '/arrival/krankenversicherung-ogk',
    '/arrival/aufenthaltstitel',
    '/arrival/rwr-plus-familiennachzug',
    '/arrival/schule-kindergarten',
    '/arrival/deutschkurse'
  ];

  function link(card, href) {
    if (!card || !href || card.getAttribute('data-otr-link')) return;
    card.setAttribute('data-otr-link', href);
    card.setAttribute('role', 'link');
    card.setAttribute('tabindex', '0');
    card.addEventListener('click', function () {
      window.location.href = href;
    });
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = href;
      }
    });
  }

  function paint() {
    var heads = document.querySelectorAll('h2');
    for (var i = 0; i < heads.length; i++) {
      var head = heads[i];
      if (head.textContent.indexOf('اقدامات ضروری') === -1) continue;
      var section = head.closest('section');
      if (!section || section.getAttribute('data-otr-tones') === '1') continue;
      var cards = section.querySelectorAll('.mobile-swipe-slider > div');
      if (cards.length < 8) continue;
      for (var j = 0; j < cards.length && j < TONES.length; j++) {
        for (var k = 0; k < VARS.length; k++) cards[j].style.setProperty(VARS[k], TONES[j][k]);
        link(cards[j], ROUTES[j]);
      }
      section.setAttribute('data-otr-tones', '1');
    }
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = window.setTimeout(function () {
      timer = null;
      paint();
    }, 60);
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
