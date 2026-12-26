/* اتریش‌نشین — بستهٔ واحد اسکریپت‌های صفحه (ساخته‌شده خودکار) */
/* otrish-arrival-tones.js */
;(function(){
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
})();
/* otrish-arrival-slider.js */
;(function(){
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
})();
/* otrish-podcast-slider.js */
;(function(){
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
})();
/* otrish-news-section.js */
;(function(){
/* بخش «اخبار اتریش» در صفحهٔ اصلی + آیتم «اخبار اتریش» در منو.
   اگر API پاسخ ندهد، هیچ بخشی به صفحه اضافه نمی‌شود و ظاهر صفحه دست‌نخورده
   می‌ماند. */
(function () {
  /* آدرس پایدار روی دامنهٔ خودمان؛ دامنه‌های موقتی سامانه پشتیبان هستند. */
  var NEWS_HOSTS = ['/news-api'];
  var NEWS_API = NEWS_HOSTS[0];
  var NEWS_KEY = '28cdcac35353bc88d3b3d0593319dbae';
  var LIMIT = 9;
  var MENU_HREF = '/news';
  var MENU_LABEL = 'اخبار اتریش';

  function newsFetch(path, query) {
    var index = 0;
    function attempt() {
      if (index >= NEWS_HOSTS.length) return Promise.reject(new Error('news_unavailable'));
      var host = NEWS_HOSTS[index++];
      return fetch(host + path + '?' + query, { cache: 'default', headers: { Accept: 'application/json' } })
        .then(function (response) {
          if (!response.ok) throw new Error('news_' + response.status);
          NEWS_API = host; /* دامنهٔ سالم، برای آدرس تصویرها */
          return response.json();
        })
        .catch(attempt);
    }
    return attempt();
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function assetUrl(url) {
    if (!url) return '';
    var raw = String(url);
    /* تصویر محلی همین سایت دست‌نخورده می‌ماند؛ تصویر خارجی به تصویر محلی
       جایگزین می‌شود چون سامانهٔ خبری تصویرهایش را سرو نمی‌کند. */
    if (raw.charAt(0) === '/') return raw;
    return '/assets/news/vienna-skyline.webp';
  }

  function faNum(value) {
    return String(value == null ? '' : value).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; });
  }

  function faDate(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' }).format(new Date(iso));
    } catch (error) {
      return '';
    }
  }

  /* ---------- آیتم منو ---------- */
  function addMenuLink() {
    var navs = document.querySelectorAll('header nav');
    for (var i = 0; i < navs.length; i++) {
      var nav = navs[i];
      var links = nav.querySelectorAll('a');
      if (!links.length) continue;
      var news = nav.querySelector('a[href="/news"]');
      if (!news) {
        var anchor = links[0];
        news = anchor.cloneNode(false);
        news.setAttribute('href', MENU_HREF);
        news.textContent = MENU_LABEL;
        news.removeAttribute('aria-current');
        anchor.parentNode.insertBefore(news, anchor.nextSibling);
      }
      if (!nav.querySelector('a[href="/downloads"]')) {
        var downloads = news.cloneNode(false);
        downloads.setAttribute('href', '/downloads');
        downloads.textContent = 'دانلودها';
        downloads.removeAttribute('aria-current');
        news.parentNode.insertBefore(downloads, news.nextSibling);
      }
    }
  }

  /* ---------- بخش خبرها ---------- */
  function buildSection(articles) {
    var section = document.createElement('section');
    section.className = 'otr-news-section';
    section.id = 'otrish-news-preview';
    section.setAttribute('aria-labelledby', 'otr-news-heading');

    var cards = articles.map(function (article) {
      var cover = assetUrl(article.coverUrl);
      return '<a class="otr-news-card" href="/news/' + encodeURIComponent(article.slug) + '">' +
        (cover ? '<span class="otr-news-thumb" role="img" aria-label="' + esc(article.title) + '" data-bg="' + esc(cover) + '"></span>' : '') +
        '<div class="otr-news-body">' +
        '<span class="otr-news-cat">' + esc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
        '<h3>' + esc(article.title) + '</h3>' +
        '<p>' + esc(article.excerpt || '') + '</p>' +
        '<span class="otr-news-meta"><span>' + esc(faDate(article.publishedAt)) + '</span>' +
        (article.readingTime ? '<span>' + faNum(article.readingTime) + ' دقیقه مطالعه</span>' : '') +
        '</span></div></a>';
    }).join('');

    section.innerHTML =
      '<div class="otr-news-inner">' +
      '<div class="otr-news-head"><div>' +
      '<p class="otr-news-kicker">سامانه خبری خودکار اتریش‌نشین</p>' +
      '<h2 class="otr-news-title" id="otr-news-heading">اخبار اتریش</h2>' +
      '<p class="otr-news-sub">تازه‌ترین خبرهای مهاجرت، اقامت و اقتصاد اتریش — گردآوری خودکار از منابع رسمی</p>' +
      '</div><a class="otr-news-all" href="/news">همهٔ اخبار ←</a></div>' +
      '<div class="otr-news-slider">' +
      '<div class="otr-news-nav">' +
      '<button type="button" data-otr-news-prev aria-label="خبر قبلی">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
      '<button type="button" data-otr-news-next aria-label="خبر بعدی">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>' +
      '</div>' +
      '<div class="otr-news-track">' + cards + '</div>' +
      '</div>' +
      '</div>';

    return section;
  }

  /* کارت‌ها به‌جای گرید، در یک ردیف افقی می‌لغزند؛ دکمه‌های قبلی/بعدی هم
     مثل بخش پادکست در ابتدا و انتها غیرفعال می‌شوند. */
  function setupSlider(section) {
    var track = section.querySelector('.otr-news-track');
    var nav = section.querySelector('.otr-news-nav');
    if (!track || !nav) return;
    var prev = nav.querySelector('[data-otr-news-prev]');
    var next = nav.querySelector('[data-otr-news-next]');

    /* در راست‌به‌چپ مقدار scrollLeft منفی می‌شود؛ موقعیت را با قدرمطلق
       می‌سنجیم تا دکمه‌ها در هر مرورگری درست کار کنند. */
    function maxScroll() {
      return track.scrollWidth - track.clientWidth;
    }

    var lastKey = '';
    function sync() {
      var max = maxScroll();
      var pos = Math.abs(track.scrollLeft);
      var key = (pos <= 4 ? '1' : '0') + (pos >= max - 4 ? '1' : '0') + (max <= 4 ? '1' : '0');
      if (key === lastKey) return;
      lastKey = key;
      prev.disabled = pos <= 4;
      next.disabled = pos >= max - 4;
      nav.style.display = max <= 4 ? 'none' : 'flex';
    }

    function step() {
      var card = track.firstElementChild;
      var width = card ? card.getBoundingClientRect().width : 320;
      return Math.max(width + 16, track.clientWidth * 0.7);
    }

    function delta() {
      var direction = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
      return direction * step();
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
    if (window.requestAnimationFrame) window.requestAnimationFrame(sync);
    else sync();
  }

  function observeThumbs(section) {
    var thumbs = section.querySelectorAll('.otr-news-thumb[data-bg]');
    function load(el) {
      var bg = el.getAttribute('data-bg');
      if (!bg) return;
      el.style.backgroundImage = 'url("' + bg.replace(/"/g, '%22') + '")';
      el.removeAttribute('data-bg');
    }
    if (!thumbs.length) return;
    if (!('IntersectionObserver' in window)) {
      for (var i = 0; i < thumbs.length; i++) load(thumbs[i]);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        load(entry.target);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '400px 0px' });
    for (var j = 0; j < thumbs.length; j++) io.observe(thumbs[j]);
  }

  function placeSection(articles) {
    if (document.getElementById('otrish-news-preview')) return;
    var section = buildSection(articles);
    var anchor = document.getElementById('articles-preview') ||
      document.getElementById('weekly-newsletter') ||
      document.querySelector('#metrics-briefings');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(section, anchor.nextSibling);
    } else {
      var main = document.querySelector('main');
      if (main) main.appendChild(section);
    }
    setupSlider(section);
    observeThumbs(section);
  }

  var cache = null;
  var fetching = false;

  /* ---------- خبرهای ثابت اسلایدر ----------
     این خبر‌ها همیشه اول اسلایدر می‌مانند و با آمدن خبر تازه‌تر عقب
     نمی‌روند؛ بقیهٔ کارت‌ها مثل قبل از تازه‌ترین خبر‌ها پر می‌شوند. */
  var PINNED = [
    { slug: 'اجاره‌نامه-برای-سفارت-اتریش-ویزا-۲۰۲۶' }
  ];

  function loadPinned() {
    if (!PINNED.length) return Promise.resolve([]);
    return Promise.all(PINNED.map(function (item) {
      return newsFetch('/api/news/' + encodeURIComponent(item.slug), 'key=' + encodeURIComponent(NEWS_KEY) + '&t=' + Math.floor(Date.now() / 300000))
        .then(function (data) {
          var article = data && (data.article || data);
          return article && article.slug ? article : null;
        })
        .catch(function () { return null; });
    })).then(function (rows) {
      return rows.filter(Boolean);
    });
  }

  function mergePinned(pinned, list) {
    var seen = {};
    var output = [];
    pinned.concat(list).forEach(function (article) {
      if (!article || !article.slug || seen[article.slug]) return;
      seen[article.slug] = true;
      output.push(article);
    });
    return output.slice(0, Math.max(LIMIT, PINNED.length));
  }

  function load() {
    if (cache && cache.length) {
      placeSection(cache);
      return;
    }
    if (fetching) return;
    fetching = true;
    Promise.all([
      loadPinned(),
      newsFetch('/api/news', 'key=' + encodeURIComponent(NEWS_KEY) + '&limit=' + LIMIT + '&sort=new&t=' + Math.floor(Date.now() / 300000))
        .then(function (data) { return (data && data.articles) || []; })
        .catch(function () { return []; })
    ]).then(function (results) {
      fetching = false;
      cache = mergePinned(results[0], results[1]);
      if (!cache.length) return;
      if (isHome()) {
        /* ساخت کارت‌های خبر و چیدمان اسلایدر در زمان بیکاری مرورگر انجام
           می‌شود تا در شلوغ‌ترین لحظهٔ بارگذاری صفحه (TBT) نباشد. */
        var runPlace = function () { if (isHome()) placeSection(cache); };
        if (window.requestIdleCallback) window.requestIdleCallback(runPlace, { timeout: 2500 });
        else window.setTimeout(runPlace, 250);
      }
    }).catch(function () {
      fetching = false;
      /* بی‌صدا رد می‌شود؛ صفحه بدون بخش خبر هم کامل است. */
    });
  }

  /* بخش خبرها فقط در صفحهٔ اصلی می‌آید؛ در صفحهٔ مقالات و بقیهٔ صفحه‌ها
     هیچ خبری از این سامانه نمایش داده نمی‌شود. */
  function isHome() {
    var p = location.pathname.replace(/\/index\.html$/, '/');
    return p === '/' || p === '';
  }

  function removeSection() {
    var existing = document.getElementById('otrish-news-preview');
    if (existing) existing.remove();
  }

  /* بخش اخبار پایین صفحهٔ اصلی است؛ واکشی آن تا نزدیک‌شدن کاربر به بخش مقالات
     عقب می‌افتد (و حداکثر ۲٫۵ ثانیه بعد از load) تا با باندل و تصویر هیرو رقابت نکند. */
  var loadArmed = false;
  function armLoad() {
    if (loadArmed) return;
    var anchor = document.getElementById('articles-preview') || document.getElementById('otrish-news-preview');
    if (!anchor) {
      if (!armLoad.fallback) armLoad.fallback = window.setTimeout(function () { armLoad.fallback = 0; if (isHome()) { loadArmed = true; load(); } }, 2500);
      return;
    }
    loadArmed = true;
    if (armLoad.fallback) { clearTimeout(armLoad.fallback); armLoad.fallback = 0; }
    var go = function () { load(); };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            io.disconnect();
            if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 1500 });
            else window.setTimeout(go, 150);
            return;
          }
        }
      }, { rootMargin: '700px 0px' });
      io.observe(anchor);
      window.setTimeout(function () { io.disconnect(); go(); }, 2500);
    } else {
      window.setTimeout(go, 300);
    }
  }

  function sync() {
    addMenuLink();
    if (isHome()) armLoad();
    else removeSection();
  }

  function boot() {
    sync();
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = window.setTimeout(function () {
      timer = null;
      boot();
    }, 120);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();

  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }

  /* جابه‌جایی بین صفحه‌ها در این سایت بدون بازخوانی کامل انجام می‌شود؛
     پس مسیر را زیر نظر می‌گیریم تا بخش خبر فقط در خانه بماند. */
  ['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name];
    if (typeof original !== 'function') return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      schedule();
      return result;
    };
  });
  window.addEventListener('popstate', schedule);
})();
})();
/* otrish-hide-tracker.js */
;(function(){
/* حذف بخش «داشبورد ابری محرمانه اتریش‌نشین» (صفحهٔ پایشگر پرونده) از همهٔ صفحه‌ها */
(function () {
  'use strict';
  var BADGE = 'داشبورد ابری محرمانه اتریش‌نشین';

  function strip() {
    var all = document.querySelectorAll('span, p, div, h1, h2, h3');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.childElementCount !== 0) continue;
      if ((el.textContent || '').trim() !== BADGE) continue;
      var card = el.closest('div[class*="rounded-3xl"]') || el.closest('section');
      if (!card) {
        var node = el;
        for (var up = 0; up < 4 && node.parentElement; up++) node = node.parentElement;
        card = node;
      }
      if (card && card.parentNode) card.parentNode.removeChild(card);
    }
  }

  function start() {
    strip();
    if (!window.MutationObserver) return;
    var timer = null;
    new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; strip(); }, 250);
    }).observe(document.body, { childList: true, subtree: true });
    var ticks = 0;
    var tick = setInterval(function () { strip(); if (++ticks > 20) clearInterval(tick); }, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  window.addEventListener('load', strip);
})();
})();
/* otrish-tags-defer-20261207.js */
;(function(){
/* بارگذاری تگ‌های شخص ثالث بعد از اینکه صفحه آرام شد.
   نسخهٔ ۲۰۲۶-۱۲-۰۷: به‌جای رویداد load، تا اولین تعامل کاربر یا ۳٫۵ ثانیه بعد از
   load صبر می‌کند و Clarity آخر از همه می‌آید. این سه اسکریپت در موبایل سه وظیفهٔ
   طولانی می‌ساختند و بیشتر بار TBT را می‌گذاشتند.
   تنظیم‌ها از data-attribute روی همین اسکریپت خوانده می‌شوند. */
(function () {
  var self = document.currentScript || document.querySelector('script[data-otr-tags]');
  if (!self || !self.dataset) return;
  var d = self.dataset;
  var started = false;
  var armed = false;

  function addScript(src) {
    var el = document.createElement('script');
    el.async = true;
    el.src = src;
    document.head.appendChild(el);
  }

  /* Ahrefs هم مثل GA/Clarity بعد از آرام‌شدن صفحه (تعامل کاربر یا تأخیر data-delay) می‌آید؛
     اسکریپت آن data-key را از خود تگ می‌خواند. */
  function loadAhrefs() {
    var el = document.createElement('script');
    el.async = true;
    el.setAttribute('data-key', d.ahrefs);
    el.src = 'https://analytics.ahrefs.com/analytics.js';
    document.head.appendChild(el);
  }

  function loadClarity() {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', d.clarity);
  }

  function boot() {
    if (started) return;
    started = true;
    /* خود صفحه config را در dataLayer می‌ریزد؛ اینجا فقط اسکریپت اضافه می‌شود
       تا هیت دوگانه ساخته نشود. */
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    if (d.ahrefs) loadAhrefs();
    if (d.ga4) addScript('https://www.googletagmanager.com/gtm.js?id=' + d.ga4);
    if (d.ads) addScript('https://www.googletagmanager.com/gtag/js?id=' + d.ads);
    if (d.clarity) {
      /* Clarity تنها زمانی که گوگل هم بار می‌شود، با فاصله می‌آید تا دو وظیفهٔ
         طولانی روی هم سوار نشوند. */
      if (d.ga4 || d.ads) setTimeout(loadClarity, 900);
      else loadClarity();
    }
  }

  function whenIdle(fn, timeout) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: timeout });
    else setTimeout(fn, Math.min(timeout, 1200));
  }

  var events = ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown'];

  function onInteract() {
    disarm();
    whenIdle(boot, 1500);
  }

  function disarm() {
    if (!armed) return;
    armed = false;
    for (var i = 0; i < events.length; i++) window.removeEventListener(events[i], onInteract);
  }

  function arm() {
    armed = true;
    for (var i = 0; i < events.length; i++) window.addEventListener(events[i], onInteract, { passive: true });
    var delay = parseInt(d.delay || '3500', 10);
    setTimeout(function () { disarm(); whenIdle(boot, 2000); }, delay);
  }

  if (document.readyState === 'complete') arm();
  else window.addEventListener('load', arm, { once: true });
})();
})();
/* otrish-sticky-nav-20261212.js */
;(function(){
/* نوار بالای سایت (تیتر خبری و منوی اصلی) در همهٔ صفحه‌ها هنگام اسکرول ثابت
   می‌ماند، به‌جز صفحهٔ اصلی. صفحهٔ اصلی با کلاس otr-home روی <html> مشخص
   می‌شود. ارتفاع نوار خبری در متغیر --otr-ticker-h نگه داشته می‌شود تا منو
   دقیقاً زیر آن بنشیند. */
(function () {
  'use strict';
  var STYLE_ID = 'otr-sticky-nav-style';
  var CSS = [
    '#otr-ticker{position:sticky;top:0;z-index:60}',
    'html:not(.otr-home) header.sticky.top-0{top:var(--otr-ticker-h,0px)}',
    'html.otr-home header.sticky.top-0{position:static!important;top:auto!important}',
    'html.otr-home #otr-ticker{position:relative!important;top:auto!important}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function isHome() {
    var path = String(location.pathname || '/').replace(/\/+$/, '');
    return path === '';
  }

  function syncTickerHeight(home) {
    if (home === undefined) home = isHome();
    /* در صفحهٔ اصلی نوار بالای سایت ثابت نیست؛ خواندن offsetHeight لازم نیست. */
    if (home) {
      if (document.documentElement.style.getPropertyValue('--otr-ticker-h') !== '0px') {
        document.documentElement.style.setProperty('--otr-ticker-h', '0px');
      }
      return;
    }
    var ticker = document.getElementById('otr-ticker');
    var height = 0;
    if (ticker && getComputedStyle(ticker).display !== 'none') height = ticker.offsetHeight || 0;
    if (document.documentElement.style.getPropertyValue('--otr-ticker-h') !== height + 'px') {
      document.documentElement.style.setProperty('--otr-ticker-h', height + 'px');
    }
  }

  function tick() {
    ensureStyle();
    var home = isHome();
    if (document.documentElement.classList.contains('otr-home') !== home) {
      document.documentElement.classList.toggle('otr-home', home);
    }
    syncTickerHeight(home);
  }

  /* با رفتن از صفحهٔ اصلی به مقاله (بدون بارگذاری دوباره) هم کلاس به‌روز شود. */
  function wrapHistory(name) {
    var original = history[name];
    if (typeof original !== 'function') return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      setTimeout(tick, 0);
      return result;
    };
  }
  wrapHistory('pushState');
  wrapHistory('replaceState');
  window.addEventListener('popstate', function () { setTimeout(tick, 0); });
  window.addEventListener('resize', syncTickerHeight);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();

  /* نوار خبری ممکن است کمی دیرتر ساخته شود؛ ارتفاعش را دنبال می‌کنیم. */
  var stable = 0;
  var ticks = 0;
  var timer = setInterval(function () {
    ticks += 1;
    tick();
    if (document.getElementById('otr-ticker')) stable += 1;
    if ((isHome() && ticks >= 2) || stable >= 4 || ticks > 30) clearInterval(timer);
  }, 600);
})();
})();
/* otrish-assessment-cta.js */
;(function(){
/* کارت میانهٔ مقاله: «ارزیابی شرایط» با متن هم‌موضوع همان مقاله.
   - فقط در صفحه‌های /article/... اجرا می‌شود.
   - کارت وسط متن مقاله، پیش از سومین تیتر بخش، درج می‌شود.
   - متن و برچسب‌ها بر اساس موضوع مقاله (کار، تحصیل، مسکن، خانواده، ...) انتخاب می‌شوند.
   - دو لینک داخلی (مقالهٔ مرتبط و صفحهٔ موضوعی) هم در کارت هست.
   - با ظاهر تیره، افکت و انیمیشن ملایم؛ اگر کاربر «کم کردن حرکت» را انتخاب کرده
     باشد، انیمیشن خاموش می‌شود. */
(function () {
  'use strict';
  if (window.__otrishAssessCta) return;
  window.__otrishAssessCta = true;
  if (!/^\/article\/[^/?#]+/.test(location.pathname)) return;

  var CARD_ID = 'otrish-assess-mid';
  var ASSESS = '/assessment/?utm_source=article&utm_medium=cta&utm_campaign=mid-article';

  /* ---------------- متن هر موضوع ---------------- */
  var TOPICS = [
    ['work', /rwr|کارت قرمز|کارت آبی|بلوکارت|ویزای کار|مشاغل کمبود|بازار کار|کار در اتریش|کار دانشجویی|کار پاره.?وقت|اشتغال|جاب.?سیکر|jobseeker/],
    ['health', /بیمه|سلامت|درمان|پزشک|ök|oegk|e-card|دندان|kranken/],
    ['permit', /تمدید|ma35|anmelde|aufenthaltstitel|کارت اقامت|اقامت دائم|daueraufenthalt|اقامت هنرمندی|روت.?وایس/],
    ['housing', /مسکن|اجاره|خانه|آپارتمان|ودیعه|شارژ|kaution/],
    ['family', /خانواده|کودک|فرزند|مهد|familien|kinder|الحاق|کودکان/],
    ['study', /تحصیل|دانشگاه|دانشجو|پذیرش|ارشد|شهریه|دانشگاهی|study/],
    ['citizenship', /شهروند|تابعیت|citizenship|پاسپورت|staats/],
    ['finance', /مالیات|تمکن|بودجه|هزینه|بانک|حساب|steuer|finanz|درآمد|حقوق|sperrkonto/]
  ];

  var COPY = {
    work: {
      title: 'ببین مسیر کارت RWR برای شما باز است یا نه',
      text: 'امتیاز، مسیر استخدامی یا جاب‌سیکر، مدرک زبان و حداقل حقوق قرارداد، چهار چیزی است که پروندهٔ کاری را می‌سازد. با چند پرسش کوتاه، مسیر و مدارک لازم را برای خودتان مشخص کنید.',
      chips: ['امتیاز ۵۵ از ۹۰', 'مسیر بدون کارفرما', 'حداقل حقوق تعرفه'],
      hub: '/tools'
    },
    permit: {
      title: 'تمدید اقامت شما چقدر ریسک دارد؟',
      text: 'نوع کارت، تاریخ انقضا، درآمد و بیمه تعیین می‌کند که تمدید بی‌دغدغه باشد یا نه. اول وضعیت فعلی خودتان را بسنجید، بعد مدارک را جمع کنید.',
      chips: ['تاریخ انقضا', 'حداقل معیشت', 'مسیر اقامت دائم'],
      hub: '/guide/residence'
    },
    study: {
      title: 'قبل از شهریه و حساب بلوکه، شرایطت را بسنج',
      text: 'پذیرش، مدرک زبان، تمکن مالی و پیشرفت درسی شرط‌های اصلی اقامت دانشجویی هستند. ارزیابی نشان می‌دهد پروندهٔ شما کجای این مسیر است.',
      chips: ['تمکن مالی', 'مدرک زبان', '۱۶ واحد ECTS'],
      hub: '/guide/study'
    },
    housing: {
      title: 'بودجه و مدارک اجاره را اول روشن کن',
      text: 'ودیعه، شارژ، کمیسیون و مدارک لازم برای ثبت آدرس، پیش از دیدن خانه باید معلوم باشند. چند پرسش کوتاه، بازهٔ واقعی هزینهٔ شما را نشان می‌دهد.',
      chips: ['ودیعه تا ۳ ماه', 'ثبت آدرس', 'شارژ سالانه'],
      hub: '/tools'
    },
    family: {
      title: 'پروندهٔ خانواده را قبل از درخواست بسنج',
      text: 'مدارک نسبت، درآمد کافی برای کل خانواده، مسکن و شرط زبان همسر، چهار پایهٔ الحاق خانواده هستند. ببینید پروندهٔ شما کامل است یا نه.',
      chips: ['الحاق همسر', 'مزایای فرزند', 'مهدکودک و مدرسه'],
      hub: '/guide/residence'
    },
    citizenship: {
      title: 'چند سال از مسیر شهروندی شما مانده؟',
      text: 'اقامت پیوسته، مدرک B1، آزمون، درآمد پاک و سابقهٔ کیفری، پنج شرط اصلی هستند. با ارزیابی، فاصلهٔ خودتان تا درخواست را ببینید.',
      chips: ['۱۰ سال یا ۶ سال', 'مدرک B1', '۳۶ ماه درآمد پاک'],
      hub: '/guide/residence'
    },
    finance: {
      title: 'عددهای پروندهٔ مالی خودت را دربیاور',
      text: 'مالیات، تمکن مالی و هزینهٔ ماه‌های اول، سه چیزی است که بیشتر پرونده‌ها را عقب می‌اندازد. اول برآورد دقیق داشته باشید، بعد اقدام کنید.',
      chips: ['برگشت مالیات', 'تمکن مالی', 'هزینهٔ زندگی'],
      hub: '/tools'
    },
    health: {
      title: 'بیمه و هزینهٔ درمان را از قبل بدان',
      text: 'نوع بیمه، پوشش خانواده و درمان‌هایی که تأیید قبلی می‌خواهند، هزینهٔ شما را تغییر می‌دهند. وضعیت خودتان را بسنجید و بعد تصمیم بگیرید.',
      chips: ['بیمهٔ ÖGK', 'پوشش خانواده', 'درمان تأییددار'],
      hub: '/guide'
    },
    general: {
      title: 'اول مسیر خودت را روشن کن، بعد مدارک را جمع کن',
      text: 'نوع اقامت، هدف و شهر، سه چیزی است که مسیر قانونی شما را تعیین می‌کند. با چند پرسش کوتاه، قدم بعدی و مدارک لازم را ببینید.',
      chips: ['انتخاب مسیر', 'مدارک لازم', 'زمان واقعی'],
      hub: '/articles'
    }
  };

  function topicKey(title) {
    var t = String(title || '').toLowerCase();
    for (var i = 0; i < TOPICS.length; i++) {
      if (TOPICS[i][1].test(t)) return TOPICS[i][0];
    }
    return 'general';
  }

  /* ---------------- استایل و انیمیشن ---------------- */
  var CSS = ''
    + '@keyframes otc-rise{from{opacity:0;transform:translateY(26px) scale(.985)}to{opacity:1;transform:none}}'
    + '@keyframes otc-drift{0%{transform:translate3d(0,0,0) rotate(0deg)}50%{transform:translate3d(-14px,10px,0) rotate(6deg)}100%{transform:translate3d(0,0,0) rotate(0deg)}}'
    + '@keyframes otc-shine{0%{transform:translateX(-130%) skewX(-18deg)}55%,100%{transform:translateX(230%) skewX(-18deg)}}'
    + '@keyframes otc-pulse{0%{box-shadow:0 0 0 0 rgba(167,139,250,.5)}70%{box-shadow:0 0 0 14px rgba(167,139,250,0)}100%{box-shadow:0 0 0 0 rgba(167,139,250,0)}}'
    + '@keyframes otc-dot{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.75)}}'
    + '#otrish-assess-mid{position:relative;overflow:hidden;margin:34px 0;padding:26px 24px 22px;border-radius:22px;'
    + 'background:radial-gradient(120% 140% at 100% 0%,#2c2456 0%,#1d1840 42%,#12102b 100%);'
    + 'color:#f2efff;font-family:Vazirmatn,system-ui,sans-serif;direction:rtl;text-align:right;'
    + 'border:1px solid rgba(167,139,250,.28);box-shadow:0 28px 60px -30px rgba(10,8,28,.8);'
    + 'opacity:0;transform:translateY(26px);transition:box-shadow .35s ease, transform .35s ease}'
    + '#otrish-assess-mid[data-ready="1"]{animation:otc-rise .75s cubic-bezier(.2,.7,.25,1) forwards}'
    + '#otrish-assess-mid:hover{box-shadow:0 34px 70px -28px rgba(10,8,28,.9);transform:translateY(-3px)}'
    + '#otrish-assess-mid .otc-glow{position:absolute;inset-inline-start:-70px;top:-70px;width:230px;height:230px;border-radius:50%;'
    + 'background:radial-gradient(circle,rgba(167,139,250,.32) 0%,rgba(167,139,250,0) 68%);filter:blur(6px);'
    + 'animation:otc-drift 14s ease-in-out infinite;pointer-events:none}'
    + '#otrish-assess-mid .otc-mark{position:absolute;inset-inline-end:-40px;bottom:-60px;width:210px;height:210px;opacity:.10;pointer-events:none}'
    + '#otrish-assess-mid .otc-badge{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;'
    + 'background:rgba(167,139,250,.16);border:1px solid rgba(167,139,250,.42);color:#dcd0ff;font-size:12px;font-weight:700}'
    + '#otrish-assess-mid .otc-badge i{width:7px;height:7px;border-radius:50%;background:#a78bfa;animation:otc-dot 1.8s ease-in-out infinite}'
    + '#otrish-assess-mid h2{margin:12px 0 8px;font-size:21px;font-weight:800;line-height:1.7;color:#fff;letter-spacing:-.2px;text-align:right}'
    + '#otrish-assess-mid p.otc-text{margin:0 0 14px;font-size:14px;line-height:2.05;color:#d3cdf0;max-width:62ch;text-align:right;text-justify:none}'
    + '#otrish-assess-mid .otc-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px;padding:0;list-style:none}'
    + '#otrish-assess-mid .otc-chips li{font-size:12px;line-height:1;padding:8px 12px;border-radius:10px;'
    + 'background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#ece8ff}'
    + '#otrish-assess-mid .otc-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px}'
    + '#otrish-assess-mid .otc-btn{position:relative;display:inline-flex;align-items:center;gap:9px;overflow:hidden;'
    + 'padding:13px 24px;border-radius:12px;background:linear-gradient(135deg,#c4b0ff,#8b6cf6);color:#15112e;'
    + 'font-size:14px;font-weight:800;text-decoration:none;cursor:pointer;border:0;font-family:inherit;'
    + 'box-shadow:0 0 0 1px rgba(210,196,255,.5) inset,0 16px 30px -16px rgba(139,108,246,.8)}'
    + '#otrish-assess-mid .otc-btn span{position:relative;z-index:2}'
    + '#otrish-assess-mid .otc-btn::after{content:"";position:absolute;top:0;bottom:0;width:55%;'
    + 'background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.55),rgba(255,255,255,0));'
    + 'animation:otc-shine 4.2s ease-in-out infinite}'
    + '#otrish-assess-mid .otc-btn:hover{filter:brightness(1.06)}'
    + '#otrish-assess-mid .otc-links{font-size:12.5px;line-height:2;color:#b6aed6}'
    + '#otrish-assess-mid .otc-links a{color:#d7c9ff;text-decoration:none;border-bottom:1px dashed rgba(215,201,255,.45)}'
    + '#otrish-assess-mid .otc-links a:hover{color:#fff}'
    + '#otrish-assess-mid .otc-more{margin:14px 0 0;padding-top:12px;border-top:1px solid rgba(255,255,255,.12);font-size:12.5px;line-height:2;color:#bdb4d8}'
    + '#otrish-assess-mid .otc-more a{color:#d7c9ff;text-decoration:none;border-bottom:1px dashed rgba(215,201,255,.45)}'
    + '#otrish-assess-mid .otc-more a:hover{color:#fff}'
    + '#otrish-assess-mid .otc-more b{color:#fff;font-weight:700}'
    + '#otrish-assess-mid .otc-embed{margin-top:16px;border-radius:16px;overflow:hidden;background:#fff;'
    + 'border:1px solid rgba(255,255,255,.18);box-shadow:0 18px 40px -26px rgba(0,0,0,.7)}'
    + '#otrish-assess-mid .otc-embed[hidden]{display:none}'
    + '#otrish-assess-mid .otc-embed-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;'
    + 'padding:8px 12px;background:#f3f6f9;color:#0b2933;font-size:12px;font-weight:800}'
    + '#otrish-assess-mid .otc-embed-close{width:28px;height:28px;border-radius:8px;border:1px solid #dbe4ea;'
    + 'background:#fff;color:#0b2933;font-size:17px;line-height:1;cursor:pointer;font-family:inherit}'
    + '#otrish-assess-mid .otc-embed-close:hover{background:#0b2933;color:#fff}'
    + '#otrish-assess-mid .otc-embed iframe{display:block;width:100%;height:620px;border:0;background:#fff}'
    + '@media(max-width:640px){#otrish-assess-mid{padding:20px 16px 16px;border-radius:18px;margin:26px 0}'
    + '#otrish-assess-mid h2{font-size:17px}#otrish-assess-mid p.otc-text{font-size:13px}'
    + '#otrish-assess-mid .otc-btn{width:100%;justify-content:center}}'
    + '@media(prefers-reduced-motion:reduce){#otrish-assess-mid,#otrish-assess-mid *{animation:none!important;transition:none!important}'
    + '#otrish-assess-mid{opacity:1;transform:none}}';

  function styleOnce() {
    if (document.getElementById('otrish-assess-mid-style')) return;
    var s = document.createElement('style');
    s.id = 'otrish-assess-mid-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var MARK = '<svg class="otc-mark" viewBox="0 0 200 200" aria-hidden="true" focusable="false">'
    + '<circle cx="100" cy="100" r="86" fill="none" stroke="#a78bfa" stroke-width="3"/>'
    + '<circle cx="100" cy="100" r="52" fill="none" stroke="#a78bfa" stroke-width="2" stroke-dasharray="7 11"/>'
    + '<path d="M100 30 L118 100 L100 170 L82 100 Z" fill="#a78bfa"/>'
    + '</svg>';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function buildCard(copy, related) {
    var el = document.createElement('aside');
    el.id = CARD_ID;
    el.setAttribute('aria-label', 'ارزیابی رایگان شرایط مهاجرت');
    var more = '';
    if (related.length) {
      more = '<p class="otc-more">بیشتر بخوانید: ' + related.map(function (r) {
        return '<a href="' + esc(r.href) + '">' + esc(r.label) + '</a>';
      }).join(' · ') + '</p>';
    }
    el.innerHTML = ''
      + '<span class="otc-glow" aria-hidden="true"></span>' + MARK
      + '<span class="otc-badge"><i aria-hidden="true"></i> ارزیابی رایگان · پاسخ در ۴۸ ساعت کاری</span>'
      + '<h2>' + esc(copy.title) + '</h2>'
      + '<p class="otc-text">' + esc(copy.text) + '</p>'
      + '<ul class="otc-chips">' + copy.chips.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>'
      + '<div class="otc-actions">'
      + '<button class="otc-btn" type="button" data-otc-open aria-expanded="false" aria-controls="otc-embed-box"><span>شرایط من را ارزیابی کن ←</span></button>'
      + '<span class="otc-links"><a href="' + esc(copy.hub) + '">راهنمای کامل این موضوع</a> · <a href="/tools">ماشین‌حساب‌های رایگان</a> · <a href="' + ASSESS + '" rel="nofollow">صفحهٔ کامل ارزیابی</a></span>'
      + '</div>' + more
      + '<div class="otc-embed" id="otc-embed-box" hidden></div>';
    return el;
  }

  /* ---------------- ارزیابی داخل خود کارت (iframe) ---------------- */
  function closeEmbed(box) {
    if (!box) return;
    box.hidden = true;
    box.removeAttribute('data-open');
    box.innerHTML = '';
    var btn = document.querySelector('#otrish-assess-mid [data-otc-open]');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  }

  function openEmbed(card) {
    var box = card.querySelector('.otc-embed');
    if (!box) return;
    if (box.getAttribute('data-open') === '1') { closeEmbed(box); return; }
    box.setAttribute('data-open', '1');
    box.hidden = false;
    box.innerHTML = '<div class="otc-embed-bar"><span>ارزیابی شرایط · بدون ترک صفحه</span>'
      + '<button type="button" class="otc-embed-close" aria-label="بستن ارزیابی">×</button></div>'
      + '<iframe src="/assessment/embed?utm_source=article&utm_medium=cta&utm_campaign=mid-article" '
      + 'title="ارزیابی شرایط مهاجرت به اتریش" loading="lazy"></iframe>';
    box.querySelector('.otc-embed-close').addEventListener('click', function () { closeEmbed(box); });
    var btn = card.querySelector('[data-otc-open]');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    setTimeout(function () {
      try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { box.scrollIntoView(); }
    }, 150);
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.type !== 'otrish-assess-height') return;
    var frame = document.querySelector('#otrish-assess-mid .otc-embed iframe');
    if (!frame || event.source !== frame.contentWindow) return;
    var h = Number(data.h) || 0;
    if (h < 380) return;
    frame.style.height = Math.min(h, 1600) + 'px';
  });

  /* کلیک‌های داخل کارت را از شنونده‌های سراسری صفحه جدا می‌کند؛ بعضی از آن‌ها
     کلیک روی متن «ارزیابی» را به صفحهٔ /assessment/ می‌برند و کارت را دور می‌زنند. */
  window.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var card = target.closest('#otrish-assess-mid');
    if (!card) return;
    var btn = target.closest('[data-otc-open]');
    if (btn) {
      event.preventDefault();
      event.stopPropagation();
      openEmbed(card);
      return;
    }
    if (target.closest('.otc-embed-close')) {
      event.preventDefault();
      event.stopPropagation();
      closeEmbed(card.querySelector('.otc-embed'));
      return;
    }
    if (target.closest('a')) return;
    event.stopPropagation();
  }, true);

  function bindCard(card) {
    if (!card || card.getAttribute('data-otc-bound') === '1') return;
    card.setAttribute('data-otc-bound', '1');
  }

  function reveal(el) {
    if (!('IntersectionObserver' in window)) { el.setAttribute('data-ready', '1'); return; }
    var io = new IntersectionObserver(function (rows) {
      rows.forEach(function (row) {
        if (row.isIntersecting) { el.setAttribute('data-ready', '1'); io.disconnect(); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    io.observe(el);
  }

  /* ---------------- جای درج: پیش از سومین تیتر بخش ---------------- */
  function headings() {
    var root = document.getElementById('root');
    if (!root) return [];
    var all = root.querySelectorAll('h2');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var h = all[i];
      if (h.closest('nav,aside,footer,header,form,[role="navigation"]')) continue;
      if (h.closest('#otrish-assess-mid')) continue;
      if (!String(h.textContent || '').trim()) continue;
      out.push(h);
    }
    return out;
  }

  function place(copy) {
    if (document.getElementById(CARD_ID)) return true;
    var hs = headings();
    if (!hs.length) return false;
    var card = buildCard(copy, []);
    var at = hs[Math.min(2, hs.length - 1)];
    /* هر بخش مقاله در یک کارت سفید جدا است؛ کارت ارزیابی باید به اندازهٔ محتوای
       صفحه باشد، پس قبل از همان کارت بخش درج می‌شود، نه داخل آن. */
    var block = at.closest('section');
    if (block && block.querySelectorAll('h2').length > 2) block = null;
    at = block || at;
    at.parentNode.insertBefore(card, at);
    bindCard(card);
    reveal(card);
    return true;
  }

  /* لینک داخلی: دو مقالهٔ هم‌موضوع از نقشهٔ مقاله‌های مرتبط */
  function relatedLinks(slug) {
    if (!window.fetch) return;
    fetch('/data/article-related.json', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (map) {
        if (!map) return;
        var card = document.getElementById(CARD_ID);
        if (!card || card.querySelector('.otc-more')) return;
        var key = null;
        Object.keys(map).forEach(function (k) {
          if (key) return;
          if (k === slug || k.replace(/\u200c/g, '') === slug.replace(/\u200c/g, '')) key = k;
        });
        if (!key) return;
        var items = (map[key] || []).slice(0, 2).map(function (s) {
          return { href: '/article/' + encodeURIComponent(s), label: s.replace(/_/g, ' ') };
        });
        if (!items.length) return;
        var p = document.createElement('p');
        p.className = 'otc-more';
        p.innerHTML = 'بیشتر بخوانید: ' + items.map(function (r) {
          return '<a href="' + esc(r.href) + '">' + esc(r.label) + '</a>';
        }).join(' · ');
        card.appendChild(p);
      })
      .catch(function () { /* بی‌اهمیت */ });
  }

  var currentSlug = '';
  function decodeSlug(path) {
    try { return decodeURIComponent(path.slice('/article/'.length)).normalize('NFC'); }
    catch (e) { return ''; }
  }

  function run() {
    if (!/^\/article\/[^/?#]+/.test(location.pathname)) return;
    var h1 = document.querySelector('#root h1') || document.querySelector('h1');
    var copy = COPY[topicKey(h1 && h1.textContent)];
    styleOnce();
    var card = document.getElementById(CARD_ID);
    if (card) {
      /* مسیر عوض شده و کارت از مقالهٔ قبل مانده است */
      if (decodeSlug(location.pathname) !== currentSlug) { card.remove(); card = null; }
    }
    if (!card) {
      if (!place(copy)) return;
      currentSlug = decodeSlug(location.pathname);
      relatedLinks(currentSlug);
    }
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries += 1;
    run();
    if (document.getElementById(CARD_ID) || tries > 22) clearInterval(timer);
  }, 400);

  /* بعد از تغییر مسیر در اپ (بدون بارگذاری دوباره) کارت دوباره ساخته شود */
  setInterval(function () {
    if (!/^\/article\//.test(location.pathname)) {
      var stale = document.getElementById(CARD_ID);
      if (stale) stale.remove();
      currentSlug = '';
      return;
    }
    run();
  }, 1600);
})();
})();
/* otrish-comments-20261201d.js */
;(function(){
/* بخش «تجربه‌های واقعی کاربران» برای صفحه‌های اتریش‌نشین
   - هیچ نظر، نام، امتیاز یا پرسش‌وپاسخ ساختگی ساخته نمی‌شود.
   - فقط تجربه‌های تأییدشده (verified: true) از data/experience-stories.json نمایش داده می‌شوند.
   - صاحب تجربه باید صریحاً با انتشار موافق باشد؛ متن‌ها توسط تحریریه بررسی می‌شوند. */
(function () {
  'use strict';
  if (window.__otrishCommentsLoaded) return;
  window.__otrishCommentsLoaded = true;

  var EXCLUDE = [/^\/?$/, /^\/workspace/, /^\/admin/, /^\/login/];
  var STYLE_ID = 'otrish-comments-style';
  var SECTION_ID = 'otrish-comments';
  var DATA_URL = '/data/experience-stories.json';
  var stories = null;

  function isExcluded(p) {
    var path = p.replace(/\/+$/, '') || '/';
    return EXCLUDE.some(function (re) { return re.test(path); });
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#otrish-comments{max-width:80rem;margin:44px auto 8px;padding:0 16px;direction:rtl;box-sizing:border-box;font-family:inherit}' +
      '#otrish-comments .oc-box{border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7;padding:18px 20px}' +
      '#otrish-comments .oc-title{margin:0 0 8px;font-size:20px;font-weight:800;color:#102a2e}' +
      '#otrish-comments .oc-sub{margin:0 0 12px;font-size:13.5px;line-height:2;color:#33484c}' +
      '#otrish-comments .oc-story{border:1px solid #e3ddd3;border-radius:14px;background:#fff;padding:14px 16px;margin:0 0 12px}' +
      '#otrish-comments .oc-story h3{margin:0 0 6px;font-size:15px;color:#102a2e}' +
      '#otrish-comments .oc-meta{font-size:12px;color:#6b7c80;margin:0 0 8px}' +
      '#otrish-comments .oc-story p{font-size:13.5px;line-height:2;color:#33484c;margin:0 0 8px}' +
      '#otrish-comments .oc-cta{margin:10px 0 0;font-size:13px;line-height:2;color:#33484c}' +
      '#otrish-comments a{color:#0e5568;font-weight:700;text-decoration:none}';
    document.head.appendChild(st);
  }

  function renderStories(list) {
    if (!list.length) return '';
    return list.map(function (s, i) {
      var paras = Array.isArray(s.paragraphs) ? s.paragraphs : [];
      return '<article class="oc-story" data-consent="yes">' +
        '<h3>' + esc(s.title || 'تجربهٔ واقعی') + '</h3>' +
        '<p class="oc-meta">' + esc(s.name || 'کاربر اتریش‌نشین') +
        (s.city ? ' · ' + esc(s.city) : '') + (s.year ? ' · ' + esc(s.year) : '') +
        ' · منتشرشده با رضایت صاحب تجربه</p>' +
        paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
        '</article>';
    }).join('');
  }

  function build() {
    var verified = (stories || []).filter(function (s) {
      return s && s.verified === true && s.consent === true && s.title && Array.isArray(s.paragraphs) && s.paragraphs.length;
    });
    var html = '<div class="oc-box">' +
      '<h2 class="oc-title" id="otrish-comments-title">تجربه‌های واقعی کاربران</h2>' +
      '<p class="oc-sub">فقط تجربه‌هایی منتشر می‌شود که خود فرد با رضایت فرستاده و تحریریه بررسی کرده باشد. اتریش‌نشین هیچ نظر، نام یا امتیاز ساختگی نمی‌سازد.</p>' +
      renderStories(verified) +
      (verified.length ? '' : '<p class="oc-sub">هنوز تجربهٔ تأییدشده‌ای برای انتشار در این صفحه ثبت نشده است.</p>') +
      '<p class="oc-cta">تجربهٔ واقعی از یک کار اداری در اتریش دارید (Meldezettel، بیمه، اقامت، مالیات، مدرسه و…)؟ ' +
      'متن، شهر و سال را به <a href="mailto:otrish.neshin@gmail.com">otrish.neshin@gmail.com</a> یا واتساپ ' +
      '<a href="https://wa.me/989306229790" target="_blank" rel="noopener">+98 930 622 9790</a> بفرستید و بنویسید که با انتشار متن و نام (یا نام مستعار) موافقید. ' +
      'دربارهٔ روش انتشار در <a href="/about#real-experiences">صفحهٔ دربارهٔ اتریش‌نشین</a> بیشتر بخوانید.</p>' +
      '</div>';
    var sec = document.getElementById(SECTION_ID);
    if (!sec) {
      sec = document.createElement('section');
      sec.id = SECTION_ID;
      sec.setAttribute('aria-labelledby', 'otrish-comments-title');
      sec.innerHTML = html;
      var host = document.querySelector('#root main') || document.querySelector('main') || null;
      if (host) host.appendChild(sec);
      else {
        var footer = document.querySelector('footer');
        if (footer && footer.parentNode) footer.parentNode.insertBefore(sec, footer);
      }
    } else if (sec.getAttribute('data-mode') !== 'static') {
      sec.innerHTML = html;
    }
  }

  /* صفحهٔ درباره بخش ثابت و کامل تجربه‌ها را دارد؛ در آنجا ویجت تکراری ساخته نمی‌شود. */
  function isAboutPage() {
    return /^\/about\/?$/.test(location.pathname);
  }

  function render() {
    if (isExcluded(location.pathname) || isAboutPage()) return;
    if (stories === null) {
      stories = [];
      if (window.fetch) {
        fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          stories = (d && Array.isArray(d.stories)) ? d.stories : [];
          build();
          keepAtBottom();
        }).catch(function () { stories = []; build(); keepAtBottom(); });
      }
    }
    build();
  }

  function keepAtBottom() {
    var sec = document.getElementById(SECTION_ID);
    if (!sec || !sec.parentNode) return;
    if (sec.parentNode.lastElementChild !== sec) sec.parentNode.appendChild(sec);
  }

  function start() {
    addStyle();
    render();
    var last = location.pathname;
    setInterval(function () {
      if (location.pathname !== last) { last = location.pathname; render(); }
      else if (!isExcluded(location.pathname) && !isAboutPage() && !document.getElementById(SECTION_ID) && (document.querySelector('main') || document.querySelector('#root'))) {
        render();
      }
      keepAtBottom();
    }, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
})();
/* otrish-suggest-20261201b.js */
;(function(){
/* پیشنهاد مطالعه در صفحهٔ آرشیو مقالات (اتریش‌نشین)
   این بلوک بیرون از درخت React و بعد از شبکهٔ کارت‌ها تزریق می‌شود تا با
   تغییر فیلترها حذف نشود. */
(function () {
  'use strict';
  if (window.__otrishSuggestLoaded) return;
  window.__otrishSuggestLoaded = true;

  var path = location.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/articles') return;

  var STYLE_ID = 'otrish-suggest-style';
  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#otrish-suggest{margin:34px auto 0;max-width:80rem;padding:0 16px}' +
      '@media(min-width:640px){#otrish-suggest{padding:0 24px}}' +
      '@media(min-width:1024px){#otrish-suggest{padding:0 32px}}' +
      '#otrish-suggest .os-box{border:1px solid #e3ddd3;border-radius:24px;background:#fff;padding:22px}' +
      '#otrish-suggest h2{margin:0;font-size:18px;font-weight:800;color:#102a2e}' +
      '#otrish-suggest .os-sub{margin:4px 0 0;font-size:12.5px;color:#5a6c70;line-height:1.9}' +
      '#otrish-suggest .os-grid{margin-top:16px;display:grid;grid-template-columns:1fr;gap:12px}' +
      '@media(min-width:640px){#otrish-suggest .os-grid{grid-template-columns:1fr 1fr}}' +
      '@media(min-width:1024px){#otrish-suggest .os-grid{grid-template-columns:repeat(3,1fr)}}' +
      '#otrish-suggest a.os-card{display:block;text-decoration:none;border:1px solid #ece7df;border-radius:16px;background:#fbfaf7;padding:14px 16px;transition:background .15s,border-color .15s}' +
      '#otrish-suggest a.os-card:hover{background:#fff;border-color:rgba(16,42,46,.35)}' +
      '#otrish-suggest .os-thumb{display:block;margin:-14px -16px 12px;aspect-ratio:16/9;overflow:hidden;border-radius:16px 16px 0 0;background:#f2ede4}' +
      '#otrish-suggest .os-thumb img{display:block;width:100%;height:100%;object-fit:contain}' +
      '#otrish-suggest .os-cat{font-size:11px;font-weight:800;color:#9a3412}' +
      '#otrish-suggest .os-title{margin:6px 0 0;font-size:13.5px;font-weight:800;color:#102a2e;line-height:1.8}' +
      '#otrish-suggest .os-meta{margin:8px 0 0;font-size:11px;color:#5a6c70}' +
      '#otrish-suggest .os-all{display:inline-block;margin-top:14px;font-size:12px;font-weight:800;color:#c8102e;text-decoration:none}';
    document.head.appendChild(st);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(articles) {
    if (document.getElementById('otrish-suggest')) return;
    var seen = {}, picks = [];
    // جامع‌ترین راهنماها از دسته‌های مختلف؛ پیشنهاد شروع برای تازه‌واردها
    articles.slice().sort(function (a, b) { return (b.readingMinutes || 0) - (a.readingMinutes || 0); })
      .forEach(function (a) {
        if (picks.length >= 6) return;
        if (!a || !a.slug || !a.title) return;
        if (a.id && a.id.indexOf('news-') === 0) return;
        var key = a.category || 'other';
        if (seen[key]) return;
        seen[key] = 1;
        picks.push(a);
      });

    var host = document.querySelector('#root main > div') || document.querySelector('#root main');
    if (!host) return;
    // ترجیح: درست بالای شبکهٔ کارت‌ها تا پیشنهادها در دید اول باشند
    var firstCard = document.querySelector('#root main a[href^="/article/"]');
    var grid = firstCard && firstCard.closest('section');

    var box = document.createElement('section');
    box.id = 'otrish-suggest';
    box.setAttribute('aria-labelledby', 'otrish-suggest-title');
    box.innerHTML =
      '<div class="os-box"><div><h2 id="otrish-suggest-title">پیشنهاد اتریش‌نشین برای مطالعهٔ بعدی</h2>' +
      '<p class="os-sub">اگر تازه شروع کرده‌اید، این راهنماهای جامع نقطهٔ شروع خوبی هستند؛ هر کدام به منابع رسمی اتریش و ابزارهای محاسبه متصل است.</p></div>' +
      '<div class="os-grid">' +
      picks.map(function (a) {
        return '<a class="os-card" href="/article/' + encodeURIComponent(a.slug) + '">' +
          (a.heroImage ? '<span class="os-thumb"><img src="' + esc(a.heroImage) + '" alt="' + esc(a.heroImageAlt || a.title) + '" loading="lazy" decoding="async" width="800" height="450"></span>' : '') +
          '<span class="os-cat">' + esc(a.categoryLabel || 'مقالهٔ اتریش') + '</span>' +
          '<div class="os-title">' + esc(a.title) + '</div>' +
          '<div class="os-meta">' + (a.readingMinutes ? esc(a.readingMinutes) + ' دقیقه مطالعه' : 'راهنمای کاربردی') + '</div></a>';
      }).join('') +
      '</div>' +
      '<a class="os-all" href="/guide/">همهٔ راهنماهای جامع ۲۰۲۶ ←</a></div>';
    if (grid && grid.parentElement) grid.parentElement.insertBefore(box, grid);
    else host.appendChild(box);
  }

  function boot() {
    if (document.getElementById('otrish-suggest')) return true;
    var host = document.querySelector('#root main > div');
    if (!host) return false;
    addStyle();
    fetch('/data/articles-index.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { if (data && Array.isArray(data.articles)) render(data.articles); })
      .catch(function () {});
    return true;
  }

  function start() {
    if (boot()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (boot() || tries > 40) clearInterval(timer);
    }, 250);
    window.addEventListener('popstate', function () {
      var t = 0;
      var p = setInterval(function () { if (boot() || ++t > 20) clearInterval(p); }, 250);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
})();
/* otrish-article-tags-20261201c.js */
;(function(){
/* برچسب‌های پایان مقاله در صفحهٔ هر مطلب (اتریش‌نشین)
   نسخهٔ سرور-رندرشده برچسب‌ها را دارد؛ این اسکریپت همان بلوک را برای
   بازدیدکننده هم نمایش می‌دهد و اگر ری‌اکت صفحه را دوباره ساخت، دوباره
   تزریق می‌کند. */
(function () {
  'use strict';
  if (window.__otrishArticleEnhance) return;
  window.__otrishArticleEnhance = true;

  var STYLE_ID = 'otrish-article-tags-style';
  var current = { slug: '', tags: null, loading: false };

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#otrish-article-tags{margin:28px 0;border:1px solid #e3ddd3;border-radius:20px;background:#fff;padding:20px 22px}' +
      '#otrish-article-tags h2{margin:0;font-size:17px;font-weight:800;color:#102a2e}' +
      '#otrish-article-tags .ot-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}' +
      '#otrish-article-tags .ot-brand{border-radius:99px;background:#faf1dc;color:#9a3412;padding:4px 12px;font-size:11px;font-weight:800}' +
      '#otrish-article-tags p{margin:6px 0 0;font-size:12.5px;line-height:1.9;color:#5a6c70}' +
      '#otrish-article-tags .ot-list{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px}' +
      '#otrish-article-tags .ot-chip{border:1px solid #e3ddd3;border-radius:99px;background:#fbfaf7;color:#144f62;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none;display:inline-block}' +
      '#otrish-article-tags .ot-chip:hover{background:#f2ece1;border-color:#c9c0af}';
    document.head.appendChild(st);
  }

  function slugFromPath() {
    var m = location.pathname.match(/^\/article\/([^/]+)\/?$/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function build(tags) {
    var sec = document.createElement('section');
    sec.id = 'otrish-article-tags';
    sec.setAttribute('aria-label', 'برچسب‌های موضوعی این مقاله');
    sec.innerHTML =
      '<div class="ot-top"><h2>برچسب‌ها و موضوعات این مطلب</h2><span class="ot-brand">#اتریش‌نشین</span></div>' +
      '<p>با این برچسب‌ها سریع‌تر موضوع را در آرشیو پیدا کنید و برای دیگران هم بفرستید.</p>' +
      '<div class="ot-list">' + tags.map(function (t) {
        return '<a class="ot-chip" href="/tag/' + encodeURIComponent(String(t).trim()) + '">#' + esc(t) + '</a>';
      }).join('') + '</div>';
    return sec;
  }

  function place(tags) {
    if (document.getElementById('otrish-article-tags')) return true;
    var faq = document.getElementById('faq');
    var host = faq && faq.parentElement;
    if (!host) {
      var h1 = document.querySelector('#root h1');
      host = h1 && h1.closest('main');
      if (host && host.querySelector('#article-tags, #otrish-article-tags')) return true;
    }
    if (!host) return false;
    addStyle();
    var sec = build(tags);
    if (faq && faq.parentElement === host) host.insertBefore(sec, faq);
    else host.appendChild(sec);
    return true;
  }

  function load(slug) {
    if (current.loading) return;
    current.slug = slug;
    current.loading = true;
    fetch('/data/articles/' + encodeURIComponent(slug) + '.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        current.loading = false;
        if (!data || !Array.isArray(data.tags) || !data.tags.length) { current.slug = ''; return; }
        current.tags = data.tags;
        place(current.tags);
      })
      .catch(function () { current.loading = false; current.slug = ''; });
  }

  function tick() {
    var slug = slugFromPath();
    if (!slug) return;
    if (slug !== current.slug) {
      current.slug = slug;
      current.tags = null;
      var old = document.getElementById('otrish-article-tags');
      if (old) old.remove();
      load(slug);
      return;
    }
    if (current.tags) place(current.tags);
    else load(slug);
  }

  var observer = new MutationObserver(function () { tick(); });
  function start() {
    tick();
    observer.observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
    setInterval(tick, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
})();
/* otrish-tools-links-20261207.js */
;(function(){
/* لینک داخلی از هر مقاله به «جعبه‌ابزار اتریش» — نسخهٔ مرورگر.
   سرور همین بلوک را داخل HTML می‌نویسد (گوگل آن را می‌بیند)، اما اپ React بدنهٔ
   سرور-رندرشده را جایگزین می‌کند؛ این فایل همان بلوک را با همان منطق انتخاب
   ابزار برای کاربر می‌سازد تا لینک‌ها برای انسان هم دیده شوند. */
(function () {
  var DATA = null;
  var loading = false;
  var insertedFor = '';
  var timer = null;

  function fa(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
  }

  function currentSlug() {
    var m = /^\/article\/(.+?)\/?$/.exec(location.pathname);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* همان امتیازدهی سرور: کلیدواژه‌های طولانی‌تر وزن بیشتری دارند */
  function pickTools(title, category) {
    var slug = currentSlug();
    var text = (slug + ' ' + title).replace(/[-_/]+/g, ' ').toLowerCase();
    var picks = DATA.tools.map(function (tool) {
      var score = 0;
      (tool.k || []).forEach(function (key) {
        if (text.indexOf(String(key).toLowerCase()) >= 0) score += key.length >= 5 ? 2 : 1;
      });
      return { tool: tool, score: score };
    })
      .filter(function (row) { return row.score > 1; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 3)
      .map(function (row) { return row.tool; });

    var cat = category || (DATA.cats || {})[slug] || '';
    if (picks.length < 3 && cat && DATA.byCategory) {
      (DATA.byCategory[cat] || []).forEach(function (path) {
        if (picks.length >= 3) return;
        for (var i = 0; i < DATA.tools.length; i++) {
          var tool = DATA.tools[i];
          if (tool.p === path && picks.indexOf(tool) < 0) { picks.push(tool); return; }
        }
      });
    }
    return picks;
  }

  function buildBlock(picks) {
    var section = document.createElement('section');
    section.className = 'otrish-tools-links';
    section.setAttribute('dir', 'rtl');
    section.style.cssText = 'margin:26px 0 10px;padding:16px 16px 12px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7';

    var heading = document.createElement('h2');
    heading.style.cssText = 'margin:0 0 8px;font-size:16px;color:#144f62';
    heading.textContent = picks.length ? 'ابزارهای مرتبط با این مقاله' : 'جعبه‌ابزار اتریش';
    section.appendChild(heading);

    var lead = document.createElement('p');
    lead.style.cssText = 'margin:0 0 10px;font-size:13px;line-height:2;color:#33484c';
    lead.textContent = picks.length
      ? 'عددهای همین موضوع را با این ماشین‌حساب‌های رایگان در چند ثانیه دربیاورید:'
      : 'همهٔ ماشین‌حساب‌های اقامت، مالیات، مسکن و زبان در یک صفحه:';
    section.appendChild(lead);

    if (picks.length) {
      var list = document.createElement('ul');
      list.style.cssText = 'margin:0 0 10px;padding:0 18px 0 0;list-style:disc;font-size:13.5px;line-height:2';
      picks.forEach(function (tool) {
        var li = document.createElement('li');
        li.style.cssText = 'margin:0 0 8px';
        li.innerHTML = '<a href="' + esc(tool.p) + '" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">' + esc(tool.t) + '</a>';
        list.appendChild(li);
      });
      section.appendChild(list);
    }

    var hub = document.createElement('p');
    hub.style.cssText = 'margin:0;font-size:13px';
    hub.innerHTML = '<a href="/tools" style="color:#9a3412;font-weight:700;text-decoration:none">جعبه‌ابزار اتریش — '
      + fa(DATA.tools.length) + ' ابزار رایگان ←</a>';
    section.appendChild(hub);
    return section;
  }

  function placeBlock(picks) {
    var node = buildBlock(picks);
    var anchor = null;
    var sections = document.querySelectorAll('section');
    for (var i = 0; i < sections.length; i++) {
      if ((sections[i].textContent || '').indexOf('سایر مقالات مرتبط') >= 0) { anchor = sections[i]; break; }
    }
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(node, anchor);
    else {
      var grid = document.querySelector('article .mx-auto.mt-8.grid') || document.querySelector('article') || document.body;
      grid.appendChild(node);
    }
  }

  /* آرشیو مقاله‌ها: ابزارهای هر دسته زیر ردیف دسته‌بندی‌ها */
  var ARCHIVE_GROUPS = [
    ['زندگی شهری، مسکن و حمل‌و‌نقل', 'life-austria'],
    ['حمایت خانواده و بیمه', 'family-benefits'],
    ['تحصیل و دانشگاه‌های اتریش', 'study'],
    ['کارت RWR و کار در اتریش', 'work-rwr'],
    ['ثبت شرکت و استارتاپ', 'startup-business'],
    ['تمکن مالی (خودحمایتی)', 'financial'],
    ['مهاجرت بدون زبان آلمانی', 'language-guide']
  ];

  function buildArchiveBlock() {
    var section = document.createElement('section');
    section.id = 'otrish-category-tools';
    section.setAttribute('dir', 'rtl');
    section.style.cssText = 'margin:26px 16px 8px;padding:18px 20px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7';

    var heading = document.createElement('h2');
    heading.style.cssText = 'margin:0 0 10px;font-size:17px;color:#102a2e';
    heading.textContent = 'ابزارهای محاسبه‌گر هر دسته';
    section.appendChild(heading);

    var lead = document.createElement('p');
    lead.style.cssText = 'margin:0 0 14px;font-size:13px;color:#33484c';
    lead.textContent = 'هر دستهٔ مقاله، ماشین‌حساب‌های مرتبط خودش را دارد:';
    section.appendChild(lead);

    var wrap = document.createElement('div');
    wrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px 24px;align-items:start';
    ARCHIVE_GROUPS.forEach(function (group) {
      var col = document.createElement('div');
      col.style.cssText = 'min-width:0';
      var title = document.createElement('h3');
      title.style.cssText = 'margin:0 0 8px;font-size:14px;color:#102a2e';
      title.textContent = group[0];
      col.appendChild(title);
      var list = document.createElement('ul');
      list.style.cssText = 'margin:0;padding:0 16px 0 0;list-style:disc;font-size:12.5px;line-height:1.9';
      ((DATA.byCategory || {})[group[1]] || []).forEach(function (path) {
        for (var i = 0; i < DATA.tools.length; i++) {
          if (DATA.tools[i].p !== path) continue;
          var li = document.createElement('li');
          li.style.cssText = 'margin:0 0 6px';
          li.innerHTML = '<a href="' + esc(path) + '" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">' + esc(DATA.tools[i].t) + '</a>';
          list.appendChild(li);
          return;
        }
      });
      col.appendChild(list);
      wrap.appendChild(col);
    });
    section.appendChild(wrap);

    var hub = document.createElement('p');
    hub.style.cssText = 'margin:14px 0 0;font-size:13px';
    hub.innerHTML = '<a href="/tools" style="color:#9a3412;font-weight:700;text-decoration:none">جعبه‌ابزار اتریش — '
      + fa(DATA.tools.length) + ' ابزار رایگان ←</a>';
    section.appendChild(hub);
    return section;
  }

  function renderArchive() {
    if (document.getElementById('otrish-category-tools')) return;
    var nodes = document.querySelectorAll('button, a');
    var chip = null;
    for (var i = 0; i < nodes.length; i++) {
      if ((nodes[i].textContent || '').trim() === 'همه مقالات تخصصی') { chip = nodes[i]; break; }
    }
    if (!chip) return;
    var row = chip.parentElement;
    if (!row || !row.parentElement) return;
    /* ردیف دسته‌ها داخل کادر تیرهٔ بالای صفحه است؛ بلوک باید بعد از آن کادر
       و قبل از فهرست مقاله‌ها بنشیند تا تمام‌عرض دیده شود. */
    var hero = row.closest('section');
    var host = hero && hero.parentElement;
    if (host) host.insertBefore(buildArchiveBlock(), hero.nextSibling);
    else row.parentElement.insertBefore(buildArchiveBlock(), row.nextSibling);
  }

  function render() {
    if (/^\/articles(\/|$)/.test(location.pathname)) { renderArchive(); return; }
    var slug = currentSlug();
    if (!slug) return;
    var h1 = document.querySelector('h1');
    if (!h1) return;
    var existing = document.querySelectorAll('.otrish-tools-links');
    if (existing.length && insertedFor === slug) return;
    for (var i = 0; i < existing.length; i++) existing[i].parentNode.removeChild(existing[i]);
    var title = (h1.textContent || '').trim();
    placeBlock(pickTools(title, ''));
    insertedFor = slug;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(render, 350);
  }

  function load() {
    if (DATA || loading) return;
    loading = true;
    fetch('/data/tools-links.json', { credentials: 'same-origin' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (json) {
        if (!json) return;
        DATA = Array.isArray(json) ? { tools: json, byCategory: {}, cats: {} } : json;
        schedule();
      })
      .catch(function () { /* بدون داده، بلوک ساخته نمی‌شود */ })
      .then(function () { loading = false; });
  }

  function isLinkedPage() {
    return /^\/article\//.test(location.pathname) || /^\/articles(\/|$)/.test(location.pathname);
  }

  function boot() {
    if (!isLinkedPage()) { schedule(); return; }
    load();
  }

  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);

  /* ناوبری درون‌برنامه‌ای React: صفحه عوض می‌شود بدون بارگذاری تازه */
  try {
    new MutationObserver(function () {
      if (!isLinkedPage()) { insertedFor = ''; return; }
      if (!DATA) load(); else schedule();
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* مرورگر قدیمی */ }
})();
})();
/* otrish-whatsapp.js */
;(function(){
/* ============================================================
   دکمهٔ شناور واتساپ اتریش‌نشین
   مستقل از باندل ری‌اکت؛ پیام آماده بر اساس صفحهٔ فعلی ساخته می‌شود.
   ============================================================ */
(function () {
  'use strict';

  if (window.__otrWhatsAppReady) return;
  window.__otrWhatsAppReady = true;

  var PHONE = '436889763256';

  var ICON = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="#fff" d="M16 3.2C8.9 3.2 3.2 8.9 3.2 16c0 2.3.6 4.4 1.7 6.4L3.2 28.8l6.6-1.7c1.9 1 4 1.6 6.2 1.6 7.1 0 12.8-5.7 12.8-12.8S23.1 3.2 16 3.2Zm0 23.3c-2 0-3.9-.5-5.5-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.4 10.4 0 0 1 5.5 16C5.5 10.2 10.2 5.5 16 5.5S26.5 10.2 26.5 16 21.8 26.5 16 26.5Zm5.8-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.1s-.8 1-1 1.2-.4.2-.7.1a8.5 8.5 0 0 1-2.5-1.5 9.4 9.4 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5s0-.4 0-.5-.7-1.6-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2.1 3.2 5.1 4.5 2.6 1.1 3.1.9 3.7.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.3.2-1.4-.1-.2-.3-.2-.6-.3Z"/></svg>';

  var CSS = [
    '.otr-wa{position:fixed;right:16px;z-index:46;display:inline-flex;align-items:center;gap:8px;height:54px;padding:0 14px;border-radius:999px;background:#25d366;color:#fff;font-family:Vazirmatn,system-ui,-apple-system,sans-serif;font-size:13px;font-weight:800;line-height:1;text-decoration:none;box-shadow:0 12px 28px -10px rgba(0,0,0,.45);direction:rtl;transition:transform .18s ease,box-shadow .18s ease}',
    '.otr-wa:hover,.otr-wa:focus-visible{transform:translateY(-2px);box-shadow:0 16px 32px -12px rgba(0,0,0,.5);color:#fff;outline:none}',
    '.otr-wa svg{width:26px;height:26px;flex:none;display:block}',
    '.otr-wa-label{white-space:nowrap}',
    '@media(max-width:640px){.otr-wa{right:12px;width:52px;height:52px;padding:0;justify-content:center}.otr-wa-label{display:none}}',
    '@media(prefers-reduced-motion:reduce){.otr-wa{transition:none}.otr-wa:hover,.otr-wa:focus-visible{transform:none}}'
  ].join('');

  function tidy(value) {
    return String(value || '').replace(/\u200c/g, '\u200c').replace(/\s+/g, ' ').trim();
  }

  function heading() {
    var h1 = document.querySelector('#root h1, main h1, article h1, h1');
    var text = h1 ? tidy(h1.textContent) : '';
    if (!text) {
      var raw = String(document.title || '').split('|')[0];
      text = tidy(raw);
    }
    return text;
  }

  function message() {
    var path = (location.pathname || '/').replace(/\/+$/, '') || '/';
    var title = heading();

    if (path.indexOf('/article/') === 0) {
      return 'سلام، دربارهٔ مقالهٔ «' + title + '» در اتریش‌نشین سؤال داشتم.\n' + location.origin + location.pathname;
    }
    if (path === '/articles') {
      return 'سلام، از آرشیو مقالات اتریش‌نشین پیام می‌دهم؛ برای انتخاب مسیر مناسب راهنمایی می‌خواهم.';
    }
    if (path.indexOf('/guide/') === 0) {
      return 'سلام، دربارهٔ راهنمای «' + title + '» در اتریش‌نشین سؤال داشتم.';
    }
    if (path === '/') {
      return 'سلام، می‌خواهم دربارهٔ مهاجرت و زندگی در اتریش مشورت بگیرم.';
    }
    if (title) {
      return 'سلام، دربارهٔ «' + title + '» در اتریش‌نشین سؤال داشتم.';
    }
    return 'سلام، از اتریش‌نشین پیام می‌دهم و راهنمایی می‌خواهم.';
  }

  function waHref() {
    return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(message());
  }

  /* دکمهٔ داخل کارت «ابزار کاربردی مرتبط» مقاله هم از همین پیام استفاده می‌کند */
  window.__otrWaHref = waHref;

  /* دکمه بالای قرص «ارزیابی رایگان» می‌نشیند تا روی هم نیفتند */
  var lastBottom = -1;
  function place() {
    var btn = document.getElementById('otr-wa');
    if (!btn || btn.style.display === 'none') return;
    var bottom = 18;
    var pill = document.getElementById('otrish-assess-pill');
    if (pill) {
      var rect = pill.getBoundingClientRect();
      if (rect.height) bottom = Math.max(18, Math.round(window.innerHeight - rect.top + 10));
    }
    if (bottom === lastBottom && btn.style.bottom === bottom + 'px') return;
    lastBottom = bottom;
    btn.style.bottom = bottom + 'px';
  }

  function mount() {
    if (!document.body || document.getElementById('otr-wa')) return;

    var style = document.createElement('style');
    style.id = 'otr-wa-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var link = document.createElement('a');
    link.id = 'otr-wa';
    link.className = 'otr-wa';
    link.href = waHref();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'گفت‌وگو در واتساپ با اتریش‌نشین');
    link.innerHTML = ICON + '<span class="otr-wa-label">واتساپ</span>';
    link.addEventListener('click', function () {
      /* مسیر ممکن است بدون بارگذاری صفحه عوض شده باشد (اپ تک‌صفحه‌ای) */
      link.href = waHref();
    });
    ['focus', 'pointerenter', 'touchstart', 'mousedown', 'contextmenu'].forEach(function (type) {
      link.addEventListener(type, function () { link.href = waHref(); }, { passive: true });
    });

    document.body.appendChild(link);
    refresh();
    place();

    /* اپ تک‌صفحه‌ای محتوای مقاله را بعد از تغییر مسیر می‌سازد؛
       با هر تغییر DOM وضعیت دکمه را دوباره می‌سنجیم. */
    if (window.MutationObserver) {
      var scheduled = false;
      var observer = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        setTimeout(function () { scheduled = false; refresh(); }, 400);
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    setTimeout(place, 600);
    setTimeout(place, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  /* در اپ تک‌صفحه‌ای نشانی بدون بارگذاری عوض می‌شود؛ لینک را هم‌زمان تازه نگه می‌داریم */
  var lastPath = '';
  var lastHide = null;
  var scanCount = 0;
  function refresh() {
    var btn = document.getElementById('otr-wa');
    if (!btn) return;
    var href = waHref();
    if (btn.getAttribute('href') !== href) btn.href = href;
    var path = location.pathname || '';
    if (path !== lastPath) { lastPath = path; scanCount = 0; }
    /* در صفحهٔ مقاله دکمهٔ واتساپ داخل کارت ابزارهاست؛ فقط وقتی آنجا
       واقعاً رندر شده، دکمهٔ شناور را پنهان می‌کنیم. اسکن فقط چند بار
       اول انجام می‌شود تا روی هر تغییر DOM کل لینک‌ها پیمایش نشوند. */
    var hide = lastHide === true;
    if (/^\/article\//.test(path) && !hide && scanCount < 6) {
      scanCount++;
      var links = document.querySelectorAll('#root a, article a');
      for (var i = 0; i < links.length; i++) {
        if (links[i].textContent && links[i].textContent.indexOf('گفت‌وگو در واتساپ') !== -1) { hide = true; break; }
      }
    }
    if (lastHide !== hide) {
      lastHide = hide;
      btn.style.display = hide ? 'none' : '';
      /* همان کارت، دکمهٔ «ارزیابی رایگان» را هم دارد؛ قرص شناور در مقاله لازم نیست */
      var pill = document.getElementById('otrish-assess-pill');
      if (pill) pill.style.display = hide ? 'none' : '';
      place();
    }
  }

  ['pushState', 'replaceState'].forEach(function (method) {
    var original = history[method];
    if (typeof original !== 'function') return;
    history[method] = function () {
      var result = original.apply(this, arguments);
      setTimeout(refresh, 0);
      return result;
    };
  });

  /* روتر خود اپ ممکن است pushState را دوباره بپیچد؛ این مسیر پشتیبان
     لینک را پس از هر جابه‌جایی داخلی تازه نگه می‌دارد. */
  var lastUrl = location.href;
  setInterval(function () {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    refresh();
  }, 1200);

  window.addEventListener('resize', place);
  window.addEventListener('orientationchange', place);
  window.addEventListener('popstate', refresh);
  window.addEventListener('pageshow', refresh);
})();
})();
/* otrish-news-ticker.js */
;(function(){
/* نوار «رهگیر اخبار» اتریش‌نشین — بالای منوی همهٔ صفحات.
   آخرین خبرهای سامانهٔ خبری خودکار را از API می‌گیرد و به‌صورت اسلایدری
   از چپ به راست نشان می‌دهد؛ هر خبر به صفحهٔ خودش در /news لینک است. */
(function () {
  /* آدرس پایدار روی دامنهٔ خودمان؛ دامنه‌های موقتی سامانه پشتیبان هستند. */
  var NEWS_HOSTS = ['/news-api'];
  var NEWS_API = NEWS_HOSTS[0];
  var NEWS_KEY = '28cdcac35353bc88d3b3d0593319dbae';
  var LIMIT = 12;
  var HEIGHT = 40;

  if (window.__otrNewsTicker) return;
  window.__otrNewsTicker = true;

  var ICONS = {
    top: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    immigration: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 8-8M16 4l4 4M14 6l3 3"/>',
    economy: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    'iran-austria': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/>',
    default: '<path d="M4 5h13v14H4z"/><path d="M17 9h3v8a2 2 0 0 1-2 2H6"/><path d="M7 9h7M7 12h7M7 15h4"/>'
  };

  function newsFetch() {
    var index = 0;
    function attempt() {
      if (index >= NEWS_HOSTS.length) return Promise.reject(new Error('news_unavailable'));
      var host = NEWS_HOSTS[index++];
      return fetch(host + '/api/news?key=' + encodeURIComponent(NEWS_KEY) + '&limit=' + LIMIT + '&sort=new&lite=1&t=' + Math.floor(Date.now() / 300000), {
        cache: 'default',
        headers: { Accept: 'application/json' }
      }).then(function (response) {
        if (!response.ok) throw new Error('news_' + response.status);
        NEWS_API = host; /* دامنهٔ سالم، برای آدرس تصویرها */
        return response.json();
      }).catch(attempt);
    }
    return attempt();
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function svg(path, cls) {
    return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function css() {
    return '' +
      '.otr-ticker{position:relative;z-index:60;display:flex;align-items:stretch;direction:rtl;' +
      'background:linear-gradient(90deg,#0b2933 0%,#123742 55%,#0b2933 100%);color:#fff;' +
      'border-bottom:1px solid rgba(255,255,255,.12);height:' + HEIGHT + 'px;overflow:hidden;' +
      'font-family:"Vazirmatn","IRANSans",system-ui,sans-serif;}' +
      '.otr-ticker__label{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;' +
      'padding:0 14px 0 10px;background:#9e1b22;color:#fff;font-size:11.5px;font-weight:800;' +
      'letter-spacing:0;white-space:nowrap;}' +
      '.otr-ticker__label svg{width:15px;height:15px;}' +
      '.otr-ticker__label .dot{width:6px;height:6px;border-radius:50%;background:#ffd166;' +
      'animation:otr-ticker-pulse 1.8s ease-in-out infinite;}' +
      '.otr-ticker__viewport{position:relative;flex:1 1 auto;overflow:hidden;direction:ltr;' +
      'mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);' +
      '-webkit-mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);}' +
      '.otr-ticker__track{display:flex;align-items:center;height:100%;width:max-content;direction:rtl;' +
      'animation:otr-ticker-move 75s linear infinite;will-change:transform;}' +
      '.otr-ticker:hover .otr-ticker__track,.otr-ticker:focus-within .otr-ticker__track{animation-play-state:paused;}' +
      '.otr-ticker__group{display:flex;align-items:center;height:100%;}' +
      '.otr-ticker__item{display:inline-flex;align-items:center;gap:6px;height:100%;' +
      'color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;white-space:nowrap;' +
      'padding:0 4px;transition:color .15s;}' +
      '.otr-ticker__item:hover{color:#ffd166;}' +
      '.otr-ticker__item svg.cat{width:13px;height:13px;color:#ffd166;flex:0 0 auto;}' +
      '.otr-ticker__cat{font-size:10.5px;font-weight:800;color:#ff9a9f;opacity:.95;}' +
      '.otr-ticker__sep{width:11px;height:11px;color:rgba(255,255,255,.4);flex:0 0 auto;margin:0 8px;}' +
      '.otr-ticker__all{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:0 12px;' +
      'background:rgba(255,255,255,.08);color:#fff;font-size:11.5px;font-weight:800;' +
      'text-decoration:none;white-space:nowrap;border-right:1px solid rgba(255,255,255,.14);}' +
      '.otr-ticker__all:hover{background:#9e1b22;}' +
      '.otr-ticker__all svg{width:13px;height:13px;}' +
      '@keyframes otr-ticker-move{from{transform:translateX(-50%)}to{transform:translateX(0)}}' +
      '@keyframes otr-ticker-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.75)}}' +
      '@media (max-width:640px){' +
      '.otr-ticker{height:36px;}' +
      '.otr-ticker__label{font-size:10.5px;padding:0 10px 0 8px;gap:4px;}' +
      '.otr-ticker__item{font-size:11.5px;}' +
      '.otr-ticker__cat{display:none;}' +
      '.otr-ticker__all{font-size:10.5px;padding:0 9px;}' +
      '.otr-ticker__all span{display:none;}' +
      '}' +
      '@media (prefers-reduced-motion:reduce){.otr-ticker__track{animation-duration:220s;}}';
  }

  function injectCss() {
    if (document.getElementById('otr-ticker-style')) return;
    var style = document.createElement('style');
    style.id = 'otr-ticker-style';
    style.textContent = css();
    document.head.appendChild(style);
  }

  function itemsHtml(articles) {
    var sep = svg('<path d="m9 6 6 6-6 6"/>', 'otr-ticker__sep');
    return articles.map(function (article) {
      var icon = svg(ICONS[article.category] || ICONS.default, 'cat');
      return '<a class="otr-ticker__item" href="/news/' + encodeURIComponent(article.slug) + '" ' +
        'title="' + esc(article.title) + '">' + icon +
        '<span class="otr-ticker__cat">' + esc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
        '<span>' + esc(article.title) + '</span></a>' + sep;
    }).join('');
  }

  /* اسکلت نوار (برچسب + ریل خالی) — بی‌خبر هم ارتفاع ثابت دارد. */
  function shell() {
    injectCss();
    var bar = document.createElement('div');
    bar.className = 'otr-ticker';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'آخرین اخبار اتریش');
    var fallback = '<a class="otr-ticker__item" href="/news">' + svg(ICONS.default, 'cat') +
      '<span>آخرین اخبار اتریش</span></a>';
    bar.innerHTML =
      '<a class="otr-ticker__label" href="/news" aria-label="صفحهٔ اخبار اتریش">' +
      '<span class="dot" aria-hidden="true"></span>' +
      svg(ICONS.default, '') +
      '<span>اخبار اتریش</span></a>' +
      '<div class="otr-ticker__viewport"><div class="otr-ticker__track">' +
      '<div class="otr-ticker__group">' + fallback + '</div>' +
      '<div class="otr-ticker__group" aria-hidden="true" inert>' + fallback + '</div>' +
      '</div></div>' +
      '<a class="otr-ticker__all" href="/news" aria-label="همهٔ اخبار">' + svg('<path d="M19 12H5m6-6-6 6 6 6"/>', '') +
      '<span>همهٔ اخبار</span></a>';
    return bar;
  }

  /* نوار بیرون از #root گذاشته می‌شود تا ری‌اکت هنگام نصب آن را حذف نکند و
     جای ۳۶/۴۰ پیکسلی‌اش از همان ابتدا در صفحه رزرو باشد (جلوگیری از CLS). */
  function ensureBar() {
    var bar = document.querySelector('.otr-ticker');
    if (bar) return bar;
    bar = shell();
    var root = document.getElementById('root');
    if (root && root.parentNode) root.parentNode.insertBefore(bar, root);
    else document.body.insertBefore(bar, document.body.firstChild);
    return bar;
  }

  function fill(bar, articles) {
    var groups = bar.querySelectorAll('.otr-ticker__group');
    if (groups.length !== 2) return;
    groups[0].innerHTML = itemsHtml(articles);
    groups[1].innerHTML = itemsHtml(articles);
  }

  function mount(articles) {
    var bar = ensureBar();
    fill(bar, articles);
  }

  function load() {
    /* نوار با ارتفاع ثابت از همان ابتدا ساخته می‌شود تا وقتی خبرها رسیدند
       چیزی به بالای صفحه اضافه نشود و محتوا جابه‌جا نشود (CLS). */
    ensureBar();
    newsFetch().then(function (data) {
      var articles = (data.articles || []).filter(function (a) { return a && a.slug && a.title; });
      if (articles.length) mount(articles);
    }).catch(function () {
      /* اگر سامانهٔ خبری پاسخ نداد، نوار رزروشده با لینک «آخرین اخبار» می‌ماند. */
    });
  }

  load();

  /* هر ۱۵ دقیقه نوار با تازه‌ترین خبرها به‌روز می‌شود. */
  setInterval(function () {
    var bar = document.querySelector('.otr-ticker');
    if (!bar || document.visibilityState !== 'visible') return;
    newsFetch().then(function (data) {
      var articles = (data.articles || []).filter(function (a) { return a && a.slug && a.title; });
      if (!articles.length) return;
      var current = bar.querySelector('.otr-ticker__item');
      if (current && current.getAttribute('title') === articles[0].title) return;
      var groups = bar.querySelectorAll('.otr-ticker__group');
      if (groups.length !== 2) return;
      groups[0].innerHTML = itemsHtml(articles);
      groups[1].innerHTML = itemsHtml(articles);
    }).catch(function () {});
  }, 900000);
})();
})();
/* otrish-workspace-admin.js */
;(function(){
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
})();
/* otrish-mobile-menu.js */
;(function(){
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
})();
/* otrish-immigration-2026.js */
;(function(){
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
})();
/* otrish-nav-2026.js */
;(function(){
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
})();
/* otrish-article-links-2026.js */
;(function(){
/* ==========================================================================
   اتریش‌نشین — لینک صفحه‌های تخصصی مهاجرت در مقاله‌ها
   روی صفحه‌های مقاله‌ای اقامت/RWR/بلوکارت، یک بلوک «صفحه‌های تخصصی مرتبط» با
   پنج لینک متنی به انتهای ستون مقاله اضافه می‌کند. نسخهٔ سرور-رندرشده هم در
   articles-prerender.json همین بلوک را دارد؛ اگر آن نسخه در صفحه مانده باشد،
   دوباره اضافه نمی‌شود.
   ========================================================================== */
(function () {
  'use strict';

  var KEYWORDS = ['اقامت', 'کارت_قرمز', 'بلوکارت'];

  var HTML =
    '<section class="otrish-related-links" data-otr-al="1" style="margin:34px 0 0;padding:20px 22px;' +
    'border:1px solid #e6dfd2;border-radius:16px;background:#fbf7ef;direction:rtl;text-align:right">' +
    '<h2 style="margin:0 0 8px;font-size:18px;color:#102a2e">صفحه‌های تخصصی مرتبط</h2>' +
    '<p style="margin:0;color:#4d6064;font-size:13.5px;line-height:2">' +
    'اگر می‌خواهید همین مسیر را دقیق‌تر ببینید، این صفحه‌ها را پیشنهاد می‌کنیم: ' +
    '<a href="/immigration-compare" style="color:#9e1b22;font-weight:700">جدول مقایسهٔ ۱۲ مسیر اقامت اتریش</a>، ' +
    '<a href="/immigration-tools" style="color:#9e1b22;font-weight:700">میز ابزار محاسباتی (حقوق، امتیاز RWR، تمکن مالی و MA35)</a>، ' +
    '<a href="/immigration-glossary" style="color:#9e1b22;font-weight:700">واژه‌نامهٔ حقوقی مهاجرت</a>، ' +
    '<a href="/immigration-calendar" style="color:#9e1b22;font-weight:700">تقویم تعطیلات رسمی ۲۰۲۶</a> و ' +
    '<a href="/immigration-cities" style="color:#9e1b22;font-weight:700">شهرها و خدمات فارسی‌زبان</a>.' +
    '</p></section>';

  function slugOf() {
    var m = /^\/article\/([^/?#]+)/.exec(location.pathname || '');
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function target() {
    var slug = slugOf();
    if (!slug) return false;
    for (var i = 0; i < KEYWORDS.length; i++) {
      if (slug.indexOf(KEYWORDS[i]) !== -1) return true;
    }
    return false;
  }

  function column() {
    var art = document.querySelector('article.min-h-screen') || document.querySelector('article[lang="fa"]');
    if (!art) return null;
    return art.querySelector('div.space-y-8') || art.querySelector('div.grid') || art;
  }

  function run() {
    if (!target()) return;
    if (document.querySelector('[data-otr-al="1"]')) return;
    var col = column();
    if (!col) return;
    var holder = document.createElement('div');
    holder.innerHTML = HTML;
    col.appendChild(holder.firstChild);
  }

  var tries = 0;
  var timer = setInterval(function () {
    run();
    if (++tries > 200) clearInterval(timer);
  }, 800);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', run);
  window.addEventListener('popstate', function () { setTimeout(run, 300); });
})();
})();
/* otrish-settlement-link-2026.js */
;(function(){
/* ==========================================================================
   اتریش‌نشین — «قدم بعدی» در مقاله‌های هم‌موضوع ورود به اتریش
   روی مقاله‌هایی که موضوعشان به استقرار در اتریش مربوط است (ثبت نشانی، بیمه،
   حساب بانکی، اجاره، کارت اقامت، مدرسه و...) یک بلوک کوتاه به انتهای ستون
   مقاله اضافه می‌کند که به مقالهٔ کامل /settlement لینک می‌دهد.
   نقشهٔ slug ← جمله/لنگرمتن از data/article-settlement-links.json ساخته می‌شود؛
   نسخهٔ سرور-رندرشده هم در app.js همین لینک را دارد، پس اگر آن بلوک در صفحه
   مانده باشد این اسکریپت دوباره اضافه نمی‌کند.
   ========================================================================== */
(function () {
  'use strict';

  var LINKS = 
{
  "چکلیست_کامل_اولین_ماه_زندگی_در_اتریش": {
    "text": "برای اینکه هیچ گامی از این فهرست جا نیفتد",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "مراحل_ثبت_آدرس_پس_از_ورود": {
    "text": "این تازه گام اول است؛ ادامهٔ مسیر در",
    "label": "راهنمای گام‌به‌گام ۸ اقدام اداری پس از ورود"
  },
  "ثبت_نشانی_در_اتریش_و_meldezettel": {
    "text": "بعد از Meldezettel نوبت چه کاری است؟ ترتیب کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "نحوه_دریافت_کارت_بیمه_الکترونیکی_اتریش": {
    "text": "جای این کارت در مسیر استقرار کجاست؟ ببینید در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا e-card"
  },
  "مقایسه_سیستم_بانکی_اتریش_با_بانکداری_بینالمللی": {
    "text": "حساب بانکی بدون Meldezettel باز نمی‌شود؛ ترتیب درست در",
    "label": "برنامهٔ ۹۰ روز اول پس از ورود به اتریش"
  },
  "مراحل_درخواست_و_تمدید_کارت_اقامت": {
    "text": "کارت اقامت گام پنجم است، نه اول؛ مسیر کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بیمهٔ_درمانی_قانونی_و_e-card_در_اتریش": {
    "text": "کل مسیر استقرار (ثبت آدرس، اجاره، بانک، بیمه) در",
    "label": "راهنمای ۸ اقدام پس از ورود به اتریش"
  },
  "راهنمای_جامع_اجاره_خانه_در_اتریش": {
    "text": "اجاره‌نامه شرط کارت اقامت است؛ جای آن در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "ودیعهٔ_اجاره_و_تحویل_خانه_در_اتریش": {
    "text": "پس از تحویل خانه چه چیزی در انتظار شماست؟ در",
    "label": "گام‌های بعد از اجاره‌نامه تا کارت اقامت"
  },
  "زندگی_در_اتریش_راهنمای_جامع_۲۰۲۶": {
    "text": "برای هفتهٔ اول و ۹۰ روز اول، این فهرست دقیق‌تر است:",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "ثبتنام_کودک_در_مهدکودک_وین": {
    "text": "مدرسه و مهدکودک گام هفتم است؛ کل فهرست در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "۷_اشتباه_باطل_شدن_کارت_اقامت_اتریش": {
    "text": "بیشتر این اشتباه‌ها از بی‌ترتیبی گام‌ها می‌آید؛ ترتیب درست در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "چالشهای_اداری_مهاجران_در_اتریش": {
    "text": "برای رد کردن نوبت‌ها و پیگیری‌ها، نقشهٔ کار در",
    "label": "راهنمای ۸ اقدام اداری پس از ورود به اتریش"
  },
  "سیمکارت_و_اینترنت_خانگی_در_اتریش": {
    "text": "این کار در فهرست کجاست و بعدش چه می‌شود؟ در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بیمه_درمانی_در_اتریش_چگونه_کار_میکند": {
    "text": "ثبت‌نام بیمه بدون شمارهٔ بیمه و آدرس ممکن نیست؛ ترتیب در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا بیمه"
  },
  "اجاره_نامه_برای_سفارت_اتریش_ویزا_۲۰۲۶": {
    "text": "پس از رسیدن به اتریش، همین قرارداد گام دوم است؛ ادامه در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "سرویس_ثبت_آدرس_برخط_اتریش_digitaler": {
    "text": "ثبت آدرس آنلاین تنها گام اول است؛ هفت گام بعدی در",
    "label": "راهنمای گام‌به‌گام ۸ اقدام پس از ورود"
  },
  "افتتاح_حساب_بانکی_در_اتریش_۲۰۲۶_مقایسه_erste_bank_austria_n26": {
    "text": "حساب بانکی سومین گام است؛ ترتیب کامل هشت گام در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بررسی_بیمه_سلامت_در_اتریش": {
    "text": "ثبت بیمه بدون Meldezettel و شمارهٔ حساب ممکن نیست؛ ترتیب در",
    "label": "برنامهٔ ۸ گام استقرار در اتریش"
  },
  "اجاره_خانه_در_اتریش_برای_تازهواردان": {
    "text": "قرارداد اجاره پیش‌نیاز ثبت آدرس است؛ ادامهٔ مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "راهنمای_استفاده_از_خدمات_اینترنت": {
    "text": "سیم‌کارت و اینترنت گام دوم هفتهٔ اول است؛ فهرست کامل در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا e-card"
  },
  "نحوه_دریافت_و_استفاده_از_شناسه_دیجیتال": {
    "text": "ID Austria برای تمدید اقامت و امور مالیاتی لازم است؛ جایگاهش در مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "id_austria_چیست_و_چطور_از_خدمات": {
    "text": "فعال‌سازی ID Austria یکی از گام‌های ماه اول است؛ ترتیب کامل در",
    "label": "برنامهٔ ۸ گام استقرار در اتریش"
  },
  "حملونقل_عمومی_وین_در_۲۰۲۶": {
    "text": "کارت تردد سالانه بخشی از کارهای هفتهٔ اول است؛ فهرست کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بلیت_سالانه_۳۶۵_یورویی_وین_و_کارت_klimaticket_اتریش": {
    "text": "این بلیت را در چه مرحله‌ای بخرید؟ ترتیب کارها در",
    "label": "راهنمای ۸ اقدام اداری پس از ورود به اتریش"
  },
  "حملونقل_عمومی_و_klimaticket_در_اتریش": {
    "text": "خرید بلیت گام چهارم است؛ کل مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "اولین_کارهایی_که_بلافاصله_پس_از_ورود": {
    "text": "این فهرست را می‌توانید به‌صورت یک برنامهٔ کامل با مهلت و مدارک ببینید در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  }
}
;
  var URL = '/settlement?utm_source=article&utm_medium=internal&utm_campaign=settlement';

  function keyOf(value) {
    return String(value || '').replace(/\u200c/g, '').trim().toLowerCase();
  }

  function slugOf() {
    var m = /^\/article\/([^/?#]+)/.exec(location.pathname || '');
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function entry() {
    var slug = slugOf();
    if (!slug) return null;
    return LINKS[keyOf(slug)] || null;
  }

  function column() {
    var art = document.querySelector('article.min-h-screen') || document.querySelector('article[lang="fa"]');
    if (!art) return null;
    return art.querySelector('div.space-y-8') || art.querySelector('div.grid') || art;
  }

  function card(item) {
    var section = document.createElement('section');
    section.setAttribute('data-otr-sl', '1');
    section.setAttribute('dir', 'rtl');
    section.style.cssText = 'margin:30px 0 0;padding:18px 20px;border:1px solid #e6dccf;border-radius:16px;' +
      'background:#fdf7ec;text-align:right;box-shadow:0 1px 0 rgba(16,42,46,.04)';
    var head = document.createElement('h2');
    head.textContent = 'قدم بعدی: ترتیب کامل ۸ اقدام پس از ورود';
    head.style.cssText = 'margin:0 0 8px;font-size:18px;line-height:1.7;color:#102a2e';
    var para = document.createElement('p');
    para.style.cssText = 'margin:0;font-size:13.5px;line-height:2;color:#4a3b2a';
    para.appendChild(document.createTextNode((item.text || 'ترتیب درست این کارها') + ': '));
    var a = document.createElement('a');
    a.href = URL;
    a.textContent = item.label;
    a.style.cssText = 'color:#8a4b12;font-weight:800;text-decoration:none;border-bottom:1px dashed #d9b48a';
    para.appendChild(a);
    para.appendChild(document.createTextNode(' — مهلت‌ها، مدارک و ترتیب ۸ گام در یک صفحه.'));
    section.appendChild(head);
    section.appendChild(para);
    return section;
  }

  function run() {
    var item = entry();
    if (!item) return;
    if (document.querySelector('[data-otr-sl="1"]') || document.querySelector('.otrish-settlement-link')) return;
    var col = column();
    if (!col) return;
    col.appendChild(card(item));
  }

  var tries = 0;
  var timer = setInterval(function () {
    run();
    if (++tries > 120) clearInterval(timer);
  }, 700);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', run);
  window.addEventListener('popstate', function () { setTimeout(run, 300); });
})();
})();
/* otrish-contact-form.js */
;(function(){
/* فرم «ارتباط با ما» — ثبت خودکار پیام در پنل مدیریت و Google Sheet
   ────────────────────────────────────────────────────────────────
   صفحه‌های «دربارهٔ ما» و «تماس» سه میدان دارند (نام، موضوع، پیام). این فایل
   یک دکمهٔ «ثبت پیام در سامانه» هم کنار همان میدان‌ها می‌گذارد تا پیام حتی
   وقتی بازدیدکننده واتساپ یا ایمیل را باز نمی‌کند، در پنل مدیریت و در شیت
   گوگل ثبت شود. دکمه‌های واتساپ و ایمیل هم مثل قبل کار می‌کنند و پیش از
   باز شدن، همان پیام را به سامانه می‌فرستند.

   میدان‌های فرم با id ثابت خوانده می‌شوند:
     about-quick-name / about-quick-topic / about-quick-msg
*/
(function () {
  'use strict';

  var SENT = {};
  var BUSY = false;

  function field(id) {
    return document.getElementById(id);
  }

  function fieldValue(id) {
    var el = field(id);
    if (!el) return '';
    return String(el.value == null ? '' : el.value).replace(/\s+/g, ' ').trim();
  }

  /* مقدار را طوری می‌نویسیم که React هم آن را ببیند؛ وگرنه کادر خالی می‌شود
     ولی متن دکمهٔ واتساپ همان متن قبلی می‌ماند. */
  function setNativeValue(el, value) {
    if (!el) return;
    try {
      var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (error) {
      el.value = value;
    }
  }

  /* روی موبایل پیام شناور حذف می‌شود تا روی دکمه‌ها نیفتد؛ همان متن در خط
     وضعیت زیر فرم دیده می‌شود. */
  function toast(text, bad) {
    if (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) return;
    try {
      var box = document.getElementById('otrish-contact-toast');
      if (!box) {
        box = document.createElement('div');
        box.id = 'otrish-contact-toast';
        box.setAttribute('role', 'status');
        box.setAttribute('dir', 'rtl');
        box.style.cssText = 'position:fixed;z-index:9999;inset-inline:16px;bottom:calc(76px + env(safe-area-inset-bottom));max-width:420px;margin:0 auto;padding:12px 16px;border-radius:14px;font-family:Vazirmatn,Tahoma,system-ui,sans-serif;font-size:13px;font-weight:700;line-height:1.9;text-align:center;box-shadow:0 18px 40px -18px rgba(0,0,0,.55);transition:opacity .3s';
        document.body.appendChild(box);
      }
      box.textContent = text;
      box.style.background = bad ? '#9e1b22' : '#0b2933';
      box.style.color = '#fff';
      box.style.opacity = '1';
      clearTimeout(box._timer);
      box._timer = setTimeout(function () { box.style.opacity = '0'; }, 7000);
    } catch (error) { /* نمایش پیام اختیاری است */ }
  }

  function send(payload) {
    try {
      return fetch('/api/contact-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive: true,
        body: JSON.stringify(payload)
      });
    } catch (error) {
      return Promise.reject(error);
    }
  }

  /* ---------- دکمهٔ ثبت مستقیم در سامانه ---------- */
  function statusLine() {
    return document.getElementById('about-quick-status');
  }

  function setStatus(text, bad) {
    var line = statusLine();
    if (!line) return;
    line.textContent = text || '';
    line.style.color = bad ? '#9e1b22' : '#0b6b3a';
  }

  function submitButton() {
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'about-quick-submit';
    button.className = 'inline-flex items-center gap-2 rounded-xl bg-[#0b2933] px-4 py-2.5 text-xs font-black text-[#ffc45c] shadow-xs transition hover:bg-[#144f62]';
    button.textContent = 'ثبت پیام در سامانه';
    button.addEventListener('click', function (event) {
      event.preventDefault();
      submitToPanel();
    });
    return button;
  }

  function injectButton() {
    if (document.getElementById('about-quick-submit')) return true;
    var msg = field('about-quick-msg');
    if (!msg || !field('about-quick-name')) return false;

    /* میدان پیام در یک بلوک قرار دارد؛ دکمه زیر همان بلوک و پیش از دکمه‌های
       واتساپ/ایمیل گذاشته می‌شود تا در هر دو صفحه یک‌شکل دیده شود. */
    var wrapper = msg.closest('div') || msg.parentNode;
    var host = wrapper && wrapper.parentNode;
    if (!host) return false;

    var row = document.createElement('div');
    row.className = 'mt-3 flex flex-wrap items-center gap-3';
    row.id = 'about-quick-actions';

    /* ایمیل اختیاری برای فرستادن تأییدیهٔ دریافت پیام. */
    var email = document.createElement('input');
    email.type = 'email';
    email.id = 'about-quick-email';
    email.name = 'email';
    email.dir = 'ltr';
    email.maxLength = 120;
    email.autocomplete = 'email';
    email.placeholder = 'ایمیل برای تأییدیه (اختیاری)';
    email.className = 'min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#0b2933] placeholder:text-slate-400 focus:border-[#0b2933] focus:outline-none';
    row.appendChild(email);

    var line = document.createElement('span');
    line.id = 'about-quick-status';
    line.setAttribute('role', 'status');
    line.setAttribute('aria-live', 'polite');
    line.className = 'text-[11px] font-bold text-[#0b6b3a]';

    row.appendChild(submitButton());
    row.appendChild(line);
    host.insertBefore(row, wrapper.nextSibling);
    return true;
  }

  function submitToPanel() {
    var name = fieldValue('about-quick-name');
    var topic = fieldValue('about-quick-topic');
    var message = fieldValue('about-quick-msg');
    var button = document.getElementById('about-quick-submit');

    if (name.length < 2) {
      setStatus('نام و نام خانوادگی را کامل بنویسید.', true);
      field('about-quick-name')?.focus();
      return;
    }
    if (!message && !topic) {
      setStatus('موضوع یا متن پیام را بنویسید.', true);
      field('about-quick-msg')?.focus();
      return;
    }

    var key = name + '\u0001' + topic + '\u0001' + message;
    if (BUSY) return;
    if (SENT[key]) {
      setStatus('همین پیام پیش‌تر ثبت شده است ✓');
      return;
    }

    BUSY = true;
    SENT[key] = true;
    if (button) {
      button.disabled = true;
      button.style.opacity = '0.6';
      button.textContent = 'در حال ثبت…';
    }
    setStatus('در حال ثبت پیام…');

    send({ name: name, topic: topic, message: message, email: fieldValue('about-quick-email'), path: location.pathname, channel: 'panel' })
      .then(function (response) {
        return response.json().catch(function () { return null; }).then(function (data) {
          return { status: response.status, data: data };
        });
      })
      .then(function (result) {
        var data = result.data || {};
        if (result.status === 201) {
          var code = data.code ? ' — کد پیگیری: ' + data.code : '';
          setStatus('پیام شما در سامانه ثبت شد ✓' + code);
          toast('پیام شما در پنل مدیریت و شیت گوگل ثبت شد ✓' + code);
          setNativeValue(field('about-quick-msg'), '');
          setNativeValue(field('about-quick-email'), '');
          return;
        }
        SENT[key] = false;
        if (result.status === 429) {
          setStatus('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
          toast('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
          return;
        }
        if (result.status === 403 || result.status === 400) {
          setStatus('پیام پذیرفته نشد؛ نام و متن را بررسی کنید.', true);
          return;
        }
        setStatus('ثبت انجام نشد؛ دوباره تلاش کنید یا در واتساپ پیام دهید.', true);
      })
      .catch(function () {
        SENT[key] = false;
        setStatus('ارتباط برقرار نشد؛ اتصال اینترنت را بررسی کنید.', true);
      })
      .then(function () {
        BUSY = false;
        if (button) {
          button.disabled = false;
          button.style.opacity = '1';
          button.textContent = 'ثبت پیام در سامانه';
        }
      });
  }

  /* واتساپ و ایمیل: پیش از باز شدن پیوند، همان پیام در سامانه ثبت می‌شود. */
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var link = target.closest('a[href]');
    if (!link) return;

    var href = link.getAttribute('href') || '';
    var whatsapp = href.indexOf('https://wa.me/436889763256') === 0;
    var email = href.indexOf('mailto:otrish.neshin@gmail.com') === 0;
    if (!whatsapp && !email) return;
    if (!field('about-quick-msg')) return;

    var name = fieldValue('about-quick-name');
    var topic = fieldValue('about-quick-topic');
    var message = fieldValue('about-quick-msg');
    if (name.length < 2) return;
    if (!message) return;

    var key = name + '\u0001' + topic + '\u0001' + message;
    if (SENT[key]) return;
    SENT[key] = true;

    send({ name: name, topic: topic, message: message, path: location.pathname, channel: whatsapp ? 'whatsapp' : 'email' })
      .then(function (response) {
        if (response && (response.status === 201 || response.status === 200)) {
          toast('پیام شما در پنل مدیریت و شیت گوگل ثبت شد ✓');
          setStatus('پیام شما در سامانه ثبت شد ✓');
          return;
        }
        SENT[key] = false;
        if (response && response.status === 429) toast('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
      })
      .catch(function () { SENT[key] = false; });
  }, true);

  /* دکمه پس از رندر شدن میدان‌ها ساخته می‌شود؛ اگر جایی دوباره رندر شد
     (مثلاً با بازگشت به صفحه) یک بار دیگر تلاش می‌شود. */
  function boot() {
    if (injectButton()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (injectButton() || tries >= 40) clearInterval(timer);
    }, 250);
  }

  document.addEventListener('focusin', function (event) {
    var target = event.target;
    if (!target || !target.id) return;
    if (target.id.indexOf('about-quick-') !== 0) return;
    injectButton();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 900); });
  } else {
    setTimeout(boot, 900);
  }
})();
})();
/* otrish-conversions-2026.js */
;(function(){
/* ردیابی تبدیل‌های اتریش‌نشین در GA4
 *
 * تا امروز GA4 فقط بازدید می‌شمارد و هیچ رویدادی ندارد؛ یعنی نمی‌شود فهمید
 * کدام کلمه به تماس یا فرم می‌رسد. این فایل دو چیز را می‌فرستد:
 *   contact_click  — کلیک روی تلفن، واتساپ، تلگرام یا ایمیل
 *   generate_lead  — پاسخ موفق فرم‌های سایت (تماس، پس از ورود، نیازمندی)
 *
 * به gtag وابسته نیست: اگر gtag نباشد، رویداد در dataLayer می‌ماند.
 */
(function () {
  if (window.__otrishConversions) return;
  window.__otrishConversions = true;

  var LEAD_ENDPOINTS = {
    '/api/contact-message': 'contact_message',
    '/api/after-arrival': 'after_arrival',
    '/api/needs-listing': 'needs_listing',
    '/api/requests': 'assessment'  /* فرم ارزیابی مسیر اقامت */
  };

  function send(name, params) {
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', name, params || {});
      } else if (Array.isArray(window.dataLayer)) {
        var payload = { event: name };
        for (var key in params || {}) if (Object.prototype.hasOwnProperty.call(params, key)) payload[key] = params[key];
        window.dataLayer.push(payload);
      }
    } catch (error) {
      /* ردیابی هرگز نباید تجربهٔ کاربر را خراب کند */
    }
  }

  function pathOf(url) {
    try {
      return new URL(url, window.location.origin).pathname;
    } catch (error) {
      return '';
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    var anchor = target && target.closest ? target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    var method = '';
    if (/^tel:/i.test(href)) method = 'phone';
    else if (/wa\.me|whatsapp/i.test(href)) method = 'whatsapp';
    else if (/^mailto:/i.test(href)) method = 'email';
    else if (/^https?:\/\/(www\.)?(t\.me|telegram)/i.test(href)) method = 'telegram';
    if (!method) return;
    send('contact_click', { method: method, page_path: window.location.pathname, link_url: href.slice(0, 120) });
  }, true);

  if (typeof window.fetch === 'function') {
    var originalFetch = window.fetch;
    window.fetch = function (input) {
      var request = originalFetch.apply(this, arguments);
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var form = LEAD_ENDPOINTS[pathOf(url)];
      if (form) {
        request.then(function (response) {
          if (response && response.ok) send('generate_lead', { form: form, page_path: window.location.pathname });
        }).catch(function () {});
      }
      return request;
    };
  }

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.getAttribute) return;
    var name = LEAD_ENDPOINTS[pathOf(form.getAttribute('action') || '')];
    if (name) send('lead_form_submit', { form: name, page_path: window.location.pathname });
  }, true);
})();
})();
/* otrish-instagram-hero-2026.js */
;(function(){
/* دکمهٔ بزرگ اینستاگرام در کادر تصویر Hero صفحهٔ اصلی.
 * مقصد: https://www.instagram.com/otrish__iran/
 * دکمه کنار دکمه‌های نوار زیر تصویر می‌نشیند؛ در موبایل یک ردیف کامل می‌گیرد. */
(function () {
  'use strict';

  var HANDLE = 'otrish__iran';
  var URL = 'https://www.instagram.com/' + HANDLE + '/';
  var BTN_ID = 'otr-instagram-hero';
  var STYLE_ID = 'otr-instagram-hero-style';

  if (location.pathname !== '/' && location.pathname !== '/index.html') return;

  var ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>' +
    '<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>' +
    '<line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>' +
    '</svg>';

  var CSS = [
    '#' + BTN_ID + '{display:inline-flex;align-items:center;gap:10px;flex:0 0 auto;',
    'border-radius:18px;padding:11px 22px;color:#fff;text-decoration:none;',
    'background:linear-gradient(45deg,#f9ce34 0%,#ee2a7b 48%,#6228d7 100%);',
    'box-shadow:0 10px 24px -10px rgba(238,42,123,.75);font-family:inherit;line-height:1.35;',
    'transition:transform .15s ease,box-shadow .15s ease}',
    '#' + BTN_ID + ':hover{transform:translateY(-1px) scale(1.02);box-shadow:0 14px 30px -10px rgba(98,40,215,.8)}',
    '#' + BTN_ID + ':focus-visible{outline:3px solid #ffc45c;outline-offset:2px}',
    '#' + BTN_ID + ' .otr-ig-icon{display:grid;place-items:center;width:38px;height:38px;',
    'border-radius:12px;background:rgba(255,255,255,.2);flex:0 0 auto}',
    '#' + BTN_ID + ' .otr-ig-title{display:block;font-size:14px;font-weight:800}',
    '#' + BTN_ID + ' .otr-ig-handle{display:block;font-size:16px;font-weight:900;letter-spacing:.02em}',
    '@media(max-width:767px){#' + BTN_ID + '{flex:1 1 100%;justify-content:center;padding:12px 16px;border-radius:16px}',
    '#' + BTN_ID + ' .otr-ig-title{font-size:12px}',
    '#' + BTN_ID + ' .otr-ig-handle{font-size:15px}}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function build() {
    var a = document.createElement('a');
    a.id = BTN_ID;
    a.href = URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'اینستاگرام اتریش‌نشین — @' + HANDLE);
    a.dataset.otrInstagram = '1';
    a.innerHTML =
      '<span class="otr-ig-icon">' + ICON + '</span>' +
      '<span><span class="otr-ig-title">اینستاگرام اتریش‌نشین</span>' +
      '<span class="otr-ig-handle" dir="ltr">@' + HANDLE + '</span></span>';
    return a;
  }

  function inject() {
    if (document.getElementById(BTN_ID)) return true;

    var img = document.querySelector('img[src*="home-hero-2026-otrish-iran"]');
    if (!img) return false;

    var card = img.closest('div.rounded-3xl');
    if (!card) return false;

    var actions = card.lastElementChild && card.lastElementChild.lastElementChild;
    if (!actions || !actions.querySelector('a,button')) return false;

    ensureStyle();
    actions.appendChild(build());
    return true;
  }

  inject();

  /* صفحهٔ اصلی با React ساخته می‌شود؛ تا ۲۰ ثانیه اگر دکمه پاک شد دوباره درج می‌شود. */
  var observer = new MutationObserver(function () {
    if (document.getElementById(BTN_ID)) return;
    inject();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.setTimeout(function () { observer.disconnect(); }, 20000);
})();
})();
/* otrish-tools-mobile-2026.js */
;(function(){
/* در موبایل، دکمه‌های بالای هیرو (محاسبه‌گر حقوق و تمکن، پایشگر MA35 و نامه‌نگار،
 * شروع ارزیابی هوشمند) و کارت‌های ابزار زیر آن در یک شبکهٔ دوستونهٔ پیوسته و بدون
 * فاصله قرار می‌گیرند. صفحه‌های تکراری از کارت‌های زیر حذف شده‌اند و در نتیجه
 * ۱۰ دکمه در ۵ ردیف بدون فاصله نمایش داده می‌شود. استایل شبکه در خود HTML
 * صفحهٔ اصلی (index.html) تعریف شده و این اسکریپت فقط کلاس‌های لازم را به
 * بخش‌های ساخته‌شده توسط React اضافه یا در دسکتاپ حذف می‌کند.
 *
 * نکتهٔ سرعت: تبدیل باید پیش از نخستین رنگ‌آمیزی همان بخش انجام شود، وگرنه
 * کاربر یک جهش چیدمان (CLS) می‌بیند؛ برای همین از MutationObserver استفاده
 * می‌شود که پیش از نقاشی همان فریم اجرا می‌شود. */
(function () {
  'use strict';

  if (location.pathname !== '/' && location.pathname !== '/index.html') return;

  var MOBILE = '(max-width: 767px)';
  var FULL_LABEL = '۱۲ ابزار هوشمند — به چپ و راست بکشید';
  var SHORT_LABEL = '۱۲ ابزار هوشمند';
  var CLASS = 'otr-tools-stack';
  var COLS_CLASS = 'otr-hero-cols';
  var ACT_CLASS = 'otr-hero-actions';
  var LABEL_CLASS = 'otr-hero-label';

  function findParts() {
    var span = null;
    var spans = document.querySelectorAll('span');
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      if (s.children.length) continue;
      var t = (s.textContent || '').trim();
      if (t === FULL_LABEL || t === SHORT_LABEL) { span = s; break; }
    }
    if (!span) return null;
    var row = span.parentElement;
    var col = row && row.parentElement;
    var slider = col && col.querySelector(':scope > .mobile-swipe-slider');
    if (!slider || slider.children.length < 7) return null;
    var cols = col.parentElement;
    var left = cols && cols.children[0];
    var act = left && (left.querySelector(':scope > div.mt-6') || left.lastElementChild);
    if (!act || act.tagName !== 'DIV') return null;
    return { span: span, row: row, slider: slider, cols: cols, act: act };
  }

  function hideArrows(row) {
    var buttons = row.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].style.display !== 'none') buttons[i].style.display = 'none';
    }
  }

  function showArrows(row) {
    var buttons = row.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].style.display === 'none') buttons[i].style.removeProperty('display');
    }
  }

  var cached = null;

  function apply() {
    var parts = cached && cached.slider.isConnected ? cached : findParts();
    if (!parts) { cached = null; return false; }
    cached = parts;
    var mobile = window.matchMedia(MOBILE).matches;

    if (mobile) {
      parts.cols.classList.add(COLS_CLASS);
      parts.act.classList.add(ACT_CLASS);
      parts.row.classList.add(LABEL_CLASS);
      parts.slider.classList.add(CLASS);
      if (parts.span.textContent !== SHORT_LABEL) parts.span.textContent = SHORT_LABEL;
      hideArrows(parts.row);
    } else {
      parts.cols.classList.remove(COLS_CLASS);
      parts.act.classList.remove(ACT_CLASS);
      parts.row.classList.remove(LABEL_CLASS);
      parts.slider.classList.remove(CLASS);
      if (parts.span.textContent !== FULL_LABEL) parts.span.textContent = FULL_LABEL;
      showArrows(parts.row);
    }
    return true;
  }

  apply();

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      queued = false;
      apply();
    });
  }

  if ('MutationObserver' in window) {
    var mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 15000);
  }

  var tries = 0;
  var timer = window.setInterval(function () {
    if (apply() || ++tries >= 12) window.clearInterval(timer);
  }, 1000);

  var mq = window.matchMedia(MOBILE);
  var onChange = function () { apply(); };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
  else if (mq.addListener) mq.addListener(onChange);
})();
})();
/* otrish-feature-ssr.js */
;(function(){
/* صفحه‌های /feature/... یک H1 استاتیک برای خزنده‌ها دارند و اپ React هم H1
   خودش را رندر می‌کند. وقتی اپ بالا آمد، H1 استاتیک را به H2 تبدیل می‌کنیم تا
   در DOM نهایی فقط یک H1 بماند. */
(function () {
  function demote() {
    var staticH1 = document.getElementById('otr-feature-h1');
    if (!staticH1 || staticH1.tagName !== 'H1') return;
    var root = document.getElementById('root');
    if (!root || !root.querySelector('h1')) return;
    var h2 = document.createElement('h2');
    h2.id = staticH1.id;
    var style = staticH1.getAttribute('style');
    if (style) h2.setAttribute('style', style);
    h2.textContent = staticH1.textContent;
    staticH1.parentNode.replaceChild(h2, staticH1);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demote);
  else demote();
  window.setTimeout(demote, 600);
  window.setTimeout(demote, 1800);
  if (window.MutationObserver) {
    var root = document.getElementById('root');
    if (root) new MutationObserver(demote).observe(root, { childList: true, subtree: true });
  }
})();
})();
/* otrish-benefits-check-2026.js */
;(function(){
/* بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش ۲۰۲۶ و Familienbonus Plus.
   ابزار تعاملی انتهای مقالهٔ /article/austria-government-benefits-2026 و
   مقالهٔ /article/Familienbonus_Plus_در_اتریش_۲۰۲۶.
   سرور این بخش را در HTML اولیه نمی‌گذارد چون React محتوای #root را از نو
   می‌سازد؛ این اسکریپت بخش را یک بار، درست پیش از بخش پرسش‌های متداول
   (انتهای محتوای مقاله) اضافه می‌کند و نتیجه را بر اساس انتخاب کاربر
   به‌صورت تقریبی نشان می‌دهد. نتیجه جنبهٔ اطلاع‌رسانی دارد و جایگزین
   تصمیم رسمی نهادهای اتریش نیست. */
(function () {
  'use strict';
  var WIDGET_ID = 'otr-benefits-check';
  var STYLE_ID = 'otr-benefits-check-style';
  var PATH_BENEFITS = '/article/austria-government-benefits-2026';
  var PATH_FAMILIENBONUS = '/article/Familienbonus_Plus_در_اتریش_۲۰۲۶';

  function normPath(value) {
    var out = String(value || '');
    try { out = decodeURIComponent(out); } catch (e) { /* keep raw */ }
    out = out.replace(/\/+$/, '');
    try { if (out.normalize) out = out.normalize('NFC'); } catch (e) { /* ignore */ }
    return out;
  }
  function pageMode() {
    var path = normPath(location.pathname);
    if (path === PATH_BENEFITS) return 'benefits';
    if (path === normPath(PATH_FAMILIENBONUS)) return 'familienbonus';
    return '';
  }

  var STATES = [
    ['wien', 'وین (Wien)'],
    ['noe', 'نیدراوترایش (Niederösterreich)'],
    ['ooe', 'اوبراوترایش (Oberösterreich)'],
    ['stmk', 'اشتایرمارک (Steiermark)'],
    ['tirol', 'تیرول (Tirol)'],
    ['ktn', 'کرنتن (Kärnten)'],
    ['sbg', 'زالتسبورگ (Salzburg)'],
    ['vbg', 'فورارلبرگ (Vorarlberg)'],
    ['bgl', 'بورگنلاند (Burgenland)']
  ];
  var RESIDENCE = [
    ['perm', 'اقامت دائم (Daueraufenthalt / Niederlassungsbewilligung)'],
    ['rwr', 'اقامت کاری قرمز-سفید-قرمز (RWR)'],
    ['blue', 'کارت آبی اروپا (Blaue Karte)'],
    ['family', 'اقامت خانوادگی'],
    ['student', 'اقامت دانشجویی'],
    ['eu', 'تابعیت اتریش یا اتحادیهٔ اروپا'],
    ['asylum', 'پناهندگی یا حمایت موقت'],
    ['unknown', 'مطمئن نیستم']
  ];
  var EMPLOYMENT = [
    ['full', 'شاغل تمام‌وقت'],
    ['part', 'شاغل پاره‌وقت'],
    ['self', 'خودکارآفرین'],
    ['unemployed', 'بیکار / جویای کار'],
    ['student', 'دانشجو'],
    ['retired', 'بازنشسته'],
    ['homemaker', 'خانه‌دار']
  ];

  var CSS = ''
    + '#' + WIDGET_ID + '{scroll-margin-top:6rem;border:1px solid #e3ddd3;border-radius:1.5rem;background:#fff;padding:1.5rem;box-shadow:0 1px 2px rgba(0,0,0,.05);color:#102a2e;font-family:Vazirmatn,system-ui,-apple-system,sans-serif;direction:rtl}'
    + '@media(min-width:640px){#' + WIDGET_ID + '{padding:2rem}}'
    + '#' + WIDGET_ID + ' .obc-h2{margin:0;font-size:1.25rem;font-weight:800;line-height:1.8;color:#102a2e}'
    + '#' + WIDGET_ID + ' .obc-lead{margin:.6rem 0 0;font-size:.93rem;line-height:2;color:#3d5256}'
    + '#' + WIDGET_ID + ' .obc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px 16px;margin-top:1.25rem}'
    + '#' + WIDGET_ID + ' .obc-field{display:flex;flex-direction:column;gap:6px;min-width:0}'
    + '#' + WIDGET_ID + ' .obc-field label{font-size:.8rem;font-weight:800;color:#102a2e}'
    + '#' + WIDGET_ID + ' .obc-field select,#' + WIDGET_ID + ' .obc-field input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #e3ddd3;border-radius:12px;background:#fbfaf7;color:#102a2e;font-family:inherit;font-size:.88rem;line-height:1.7;outline:none}'
    + '#' + WIDGET_ID + ' .obc-field select:focus,#' + WIDGET_ID + ' .obc-field input:focus{border-color:#0b2933;box-shadow:0 0 0 3px rgba(11,41,51,.12)}'
    + '#' + WIDGET_ID + ' .obc-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:1.15rem}'
    + '#' + WIDGET_ID + ' .obc-btn{appearance:none;border:0;cursor:pointer;border-radius:999px;background:#0b2933;color:#ffc45c;font-family:inherit;font-size:.9rem;font-weight:800;padding:11px 24px;line-height:1.6}'
    + '#' + WIDGET_ID + ' .obc-hint{font-size:.78rem;color:#6d6353;line-height:1.9}'
    + '#' + WIDGET_ID + ' .obc-summary{margin-top:1.15rem;border-radius:18px;background:#0b2933;color:#fff;padding:16px 18px;line-height:2;font-size:.9rem}'
    + '#' + WIDGET_ID + ' .obc-summary strong{color:#ffc45c;font-weight:800}'
    + '#' + WIDGET_ID + ' .obc-list{display:flex;flex-direction:column;gap:10px;margin-top:1rem}'
    + '#' + WIDGET_ID + ' .obc-item{border:1px solid #ece7df;border-radius:16px;background:#fbfaf7;padding:13px 15px}'
    + '#' + WIDGET_ID + ' .obc-item-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}'
    + '#' + WIDGET_ID + ' .obc-item-title{font-size:.9rem;font-weight:800;color:#102a2e;line-height:1.8}'
    + '#' + WIDGET_ID + ' .obc-badge{display:inline-block;font-size:.72rem;font-weight:800;border-radius:999px;padding:3px 11px;border:1px solid transparent;white-space:nowrap}'
    + '#' + WIDGET_ID + ' .obc-badge--likely{background:#e7f6ec;border-color:#b7e2c4;color:#166534}'
    + '#' + WIDGET_ID + ' .obc-badge--check{background:#fff4e0;border-color:#f3d9a4;color:#92400e}'
    + '#' + WIDGET_ID + ' .obc-badge--unlikely{background:#fde8e8;border-color:#f5c2c2;color:#991b1b}'
    + '#' + WIDGET_ID + ' .obc-badge--none{background:#f1f0ee;border-color:#ddd9d2;color:#6d6353}'
    + '#' + WIDGET_ID + ' .obc-amount{margin-top:5px;font-size:.86rem;font-weight:800;color:#9a3412;line-height:1.9}'
    + '#' + WIDGET_ID + ' .obc-note{margin-top:4px;font-size:.78rem;line-height:1.95;color:#4a6266}'
    + '#' + WIDGET_ID + ' .obc-note a{color:#9a3412;font-weight:800;text-decoration:none}'
    + '#' + WIDGET_ID + ' .obc-danger{margin-top:1rem;border:1px solid #f5c2c2;border-radius:14px;background:#fdf2f2;padding:11px 14px;font-size:.8rem;line-height:1.95;color:#7f1d1d}'
    + '#' + WIDGET_ID + ' .obc-disclaimer{margin:1rem 0 0;border-top:1px dashed #e3ddd3;padding-top:12px;font-size:.76rem;line-height:1.95;color:#6d6353}';

  var STATUS = {
    likely: { label: 'احتمال زیاد', cls: 'likely' },
    check: { label: 'نیاز به بررسی', cls: 'check' },
    unlikely: { label: 'بعید / محدود', cls: 'unlikely' },
    none: { label: 'مربوط نیست', cls: 'none' }
  };

  function faNum(value, digits) {
    var n = Number(value);
    if (!isFinite(n)) return String(value);
    try {
      return n.toLocaleString('fa-IR', { maximumFractionDigits: typeof digits === 'number' ? digits : 2 });
    } catch (e) {
      return String(Math.round(n * 100) / 100);
    }
  }
  function euro(value, digits) { return faNum(value, digits) + ' یورو'; }
  function stateLabel(key) {
    for (var i = 0; i < STATES.length; i++) if (STATES[i][0] === key) return STATES[i][1];
    return key;
  }
  function toLatinDigits(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[^0-9.]/g, '');
  }
  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function options(list) {
    return list.map(function (row) {
      return '<option value="' + esc(row[0]) + '">' + esc(row[1]) + '</option>';
    }).join('');
  }

  function widgetHtml(mode) {
    var isFb = mode === 'familienbonus';
    var kids = '';
    for (var i = 0; i <= 5; i++) {
      kids += '<option value="' + i + '"' + (i === 0 ? ' selected' : '') + '>' + (i === 5 ? '۵ یا بیشتر' : faNum(i, 0)) + '</option>';
    }
    return ''
      + '<h2 class="obc-h2">' + (isFb ? 'بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند' : 'بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش') + '</h2>'
      + '<p class="obc-lead">' + (isFb ? 'ایالت، نوع اقامت، اشتغال، درآمد خالص ماهانهٔ خانوار و تعداد فرزندان را انتخاب کنید تا ببینید تقریباً چه مبلغی از Familienbonus Plus و کمک‌هزینه‌های فرزند برای شما ممکن است. این بررسی سریع، تقریبی و غیررسمی است.' : 'ایالت، نوع اقامت، اشتغال، درآمد خالص ماهانهٔ خانوار و تعداد فرزندان را انتخاب کنید تا ببینید تقریباً کدام کمک‌هزینه‌ها برای شما ممکن است. این بررسی سریع، تقریبی و غیررسمی است.') + '</p>'
      + '<form class="obc-form" novalidate>'
      + '<div class="obc-grid">'
      + '<div class="obc-field"><label for="obc-state">ایالت محل زندگی</label><select id="obc-state" name="state">' + options(STATES) + '</select></div>'
      + '<div class="obc-field"><label for="obc-residence">نوع اقامت</label><select id="obc-residence" name="residence">' + options(RESIDENCE) + '</select></div>'
      + '<div class="obc-field"><label for="obc-employment">وضعیت اشتغال</label><select id="obc-employment" name="employment">' + options(EMPLOYMENT) + '</select></div>'
      + '<div class="obc-field"><label for="obc-income">درآمد خالص ماهانهٔ خانوار (یورو)</label><input id="obc-income" name="income" type="number" inputmode="numeric" min="0" step="50" value="2500" placeholder="مثلاً 2500"></div>'
      + '<div class="obc-field"><label for="obc-children">تعداد فرزندان زیر ۱۸ سال</label><select id="obc-children" name="children">' + kids + '</select></div>'
      + '</div>'
      + '<div class="obc-actions"><button type="submit" class="obc-btn">بررسی واجد شرایط بودن</button><span class="obc-hint">نتیجه با هر تغییر به‌روز می‌شود.</span></div>'
      + '</form>'
      + '<div class="obc-results" id="obc-results" aria-live="polite"></div>'
      + '<p class="obc-disclaimer"><strong>سلب مسئولیت:</strong> این ابزار فقط بررسی اولیه و تقریبی است و جایگزین تصمیم رسمی نهادهای دولتی اتریش یا مشاورهٔ حقوقی و مالیاتی نیست. ملاک نهایی، مقررات رسمی فدرال و ایالت محل زندگی شماست. برای بررسی دقیق‌تر پرونده می‌توانید <a href="/contact">با اتریش‌نشین در ارتباط باشید</a>.</p>';
  }

  function itemHtml(item) {
    var st = STATUS[item.status] || STATUS.check;
    return ''
      + '<div class="obc-item">'
      + '<div class="obc-item-head"><span class="obc-item-title">' + esc(item.title) + '</span><span class="obc-badge obc-badge--' + st.cls + '">' + st.label + '</span></div>'
      + (item.amount ? '<div class="obc-amount">' + item.amount + '</div>' : '')
      + (item.note ? '<div class="obc-note">' + item.note + '</div>' : '')
      + '</div>';
  }

  function compute(values, mode) {
    var isFb = mode === 'familienbonus';
    var n = values.children;
    var income = values.income;
    var state = values.state;
    var res = values.residence;
    var emp = values.employment;
    var stateName = stateLabel(state);
    var items = [];
    var thirdCountry = res !== 'eu';
    var taxPayer = emp === 'full' || emp === 'part' || emp === 'self' || emp === 'retired';
    var isStudent = emp === 'student' || res === 'student';
    var lowIncome = 1800 + 450 * n;
    var midIncome = 2800 + 550 * n;
    var monthlyMin = 0;
    var monthlyMax = 0;
    var taxCreditMax = 0;

    function add(title, status, amount, note) {
      items.push({ title: title, status: status, amount: amount || '', note: note || '' });
    }

    /* ۱) Familienbeihilfe + Kinderabsetzbetrag */
    if (n > 0) {
      var perMin = 138.4 + 70.9;
      var perMax = 171.8 + 70.9;
      monthlyMin = perMin * n;
      monthlyMax = perMax * n;
      var fbStatus = (res === 'asylum' || res === 'unknown') ? 'check' : 'likely';
      add('کمک‌هزینهٔ فرزند (Familienbeihilfe + Kinderabsetzbetrag)', fbStatus,
        'حدود ' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + ' در ماه برای ' + faNum(n, 0) + ' فرزند',
        'برای هر فرزند زیر ۱۸ سال: بین ۱۳۸٫۴۰ تا ۱۷۱٫۸۰ یورو (بر اساس سن) به‌علاوهٔ ۷۰٫۹۰ یورو Kinderabsetzbetrag. افزایش Geschwisterstaffelung برای دو فرزند یا بیشتر در این تخمین لحاظ نشده است.'
        + (res === 'asylum' ? ' برای پناهندگی یا حمایت موقت، نوع حمایت و شرایط اقامت تعیین‌کننده است.' : '')
        + (res === 'unknown' ? ' چون نوع اقامت مشخص نیست، ممکن است شرایط اقامتی متفاوت باشد.' : ''));
    } else {
      add('کمک‌هزینهٔ فرزند (Familienbeihilfe)', 'none', '', 'فرزند زیر ۱۸ سال ندارید؛ مشمول این کمک‌هزینه نیستید.');
    }

    /* ۲) Familienbonus Plus */
    if (n > 0) {
      taxCreditMax = 2000 * n;
      var fbNote = 'اعتبار مالیاتی است و از مالیات بر درآمد کسر می‌شود؛ تا سقف ۲٬۰۰۰ یورو در سال (۱۶۶٫۶۸ یورو در ماه) برای هر فرزند زیر ۱۸ سال و ۷۰۰ یورو در سال برای فرزند ۱۸ سال به بالا در صورت ادامهٔ Familienbeihilfe. فقط وقتی اثر دارد که مالیات بر درآمد بپردازید و نمی‌تواند مالیات را منفی کند.'
        + (isFb ? ' شرط پایه، استحقاق Familienbeihilfe است؛ اعتبار را می‌توان از طریق کارفرما (ماهانه) یا اظهارنامه مالیاتی (سالانه) مطالبه کرد. برای مقایسه با کمک‌هزینه‌ها، <a href="/article/austria-government-benefits-2026">راهنمای کمک‌هزینه‌های دولتی اتریش ۲۰۲۶</a> را ببینید.' : '');
      if (taxPayer) {
        add('تخفیف مالیاتی خانواده (Familienbonus Plus)', income >= 1200 ? 'likely' : 'check',
          'تا ' + euro(taxCreditMax, 0) + ' در سال (سقف)',
          fbNote);
      } else {
        add('تخفیف مالیاتی خانواده (Familienbonus Plus)', 'check',
          'تا ' + euro(taxCreditMax, 0) + ' در سال (اگر مالیات بپردازید)',
          fbNote);
      }
      if (isFb && res !== 'eu' && res !== 'perm' && res !== 'rwr' && res !== 'blue' && res !== 'family') {
        items[items.length - 1].status = 'check';
        items[items.length - 1].note += ' نوع اقامت انتخاب‌شده را از نظر استحقاق Familienbeihilfe بررسی کنید.';
      }
      if (isFb && (!taxPayer || income < 1200)) {
        add('مکمل مالیاتی فرزند (Kindermehrbetrag)', 'check',
          'مبلغ و شرایط جداگانه',
          'وقتی مالیات قابل پرداخت کمتر از Familienbonus Plus باشد، کل اعتبار به پول نقد تبدیل نمی‌شود؛ در این حالت ممکن است Kindermehrbetrag مطرح شود. شرایط را در اظهارنامهٔ مالیاتی یا با مشاور مالیاتی بررسی کنید.');
      }
    } else {
      add('تخفیف مالیاتی خانواده (Familienbonus Plus)', 'none', '',
        'فرزند زیر ۱۸ سال ندارید؛ مشمول این تخفیف مالیاتی نیستید.'
        + (isFb ? ' اگر فرزند ۱۸ سال به بالا دارید که Familienbeihilfe می‌گیرد، اعتبار کاهش‌یافته تا ۷۰۰ یورو در سال مطرح است.' : ''));
    }

    /* ۳) Wohnbeihilfe */
    var wbStatus = income <= lowIncome ? 'likely' : (income <= midIncome ? 'check' : 'unlikely');
    add('کمک‌هزینهٔ مسکن (Wohnbeihilfe)', wbStatus,
      'مبلغ متغیر؛ به ایالت، اجاره و درآمد بستگی دارد',
      'سقف درآمد و شرایط در ' + stateName + ' جداست؛ مستأجر بودن و قرارداد اجاره هم لازم است. '
      + (wbStatus === 'likely' ? 'با درآمد و بعد خانوار شما، بررسی درخواست منطقی است.' : wbStatus === 'check' ? 'بستگی به سقف درآمد ایالت شما دارد.' : 'با این درآمد معمولاً از سقف درآمدی ایالت بالاتر هستید.') );

    /* ۴) Heizkostenzuschuss */
    if (state === 'stmk') {
      if (res === 'eu') {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'likely',
          '۳۴۰ یورو برای فصل ۲۰۲۶/۲۰۲۷',
          'شرایط: حداقل ۵ سال اقامت اصلی در اشتایرمارک و رعایت سقف درآمد خانوار. مهلت درخواست: ۱ اکتبر ۲۰۲۶ تا ۲۶ فوریه ۲۰۲۷.');
      } else if (res === 'unknown') {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'check',
          '۳۴۰ یورو برای فصل ۲۰۲۶/۲۰۲۷',
          'در برنامهٔ اشتایرمارک برای ۲۰۲۶/۲۰۲۷ اتباع کشورهای ثالث واجد شرایط نیستند؛ اگر تابعیت اتحادیهٔ اروپا دارید، بررسی کنید.');
      } else {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'unlikely', '',
          'در برنامهٔ اشتایرمارک برای ۲۰۲۶/۲۰۲۷، اتباع کشورهای ثالث واجد شرایط نیستند؛ اقامت قانونی به‌تنهایی کافی نیست.');
      }
    } else if (income <= lowIncome) {
      add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss)', 'check',
        'مبلغ بسته به ایالت (نمونه: ۳۴۰ یورو در اشتایرمارک)',
        'برنامهٔ گرمایش به ایالت ' + stateName + ' بستگی دارد و سقف درآمد هر ایالت جداست؛ با درآمد و بعد خانوار شما بررسی آن منطقی است.');
    } else {
      add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss)', 'unlikely',
        'مبلغ و شرایط هر ایالت جداست',
        'این کمک‌ها معمولاً مخصوص خانوارهای کم‌درآمد است؛ اگر برنامهٔ ایالت ' + stateName + ' سقف بالاتری دارد، درخواست را بررسی کنید.');
    }

    /* ۵) Studienbeihilfe */
    if (isStudent) {
      add('کمک‌هزینهٔ تحصیلی (Studienbeihilfe)', 'check',
        'تا ۱٬۰۷۲ یورو در ماه (حداکثر پایه)',
        (n > 0 ? 'برای دانشجویان دارای فرزند، ۱۴۴ یورو در ماه برای هر فرزند اضافه می‌شود. ' : '')
        + 'مبلغ به درآمد، سن، وضعیت تأهل و پیشرفت تحصیلی بستگی دارد؛ برای اتباع خارجی نوع اقامت و سابقهٔ اقامت هم بررسی می‌شود. صرف اقامت دانشجویی کافی نیست.');
    }

    /* ۶) Bildungsförderung */
    if (emp === 'unemployed') {
      add('حمایت آموزشی (Bildungsförderung / AMS)', 'likely',
        'هزینهٔ دوره (متغیر)',
        'AMS در شرایط مشخص ممکن است هزینهٔ دورهٔ آموزشی و بازآموزی را بپوشاند؛ درخواست باید پیش از شروع دوره ثبت شود.'
        + (state === 'wien' ? ' برای ساکنان وین، waff Bildungskonto هم بین ۵۰۰ تا ۵٬۰۰۰ یورو اعتبار حمایتی دارد.' : ''));
    } else if (state === 'wien') {
      add('حمایت آموزشی (waff Bildungskonto و AMS)', 'check',
        '۵۰۰ تا ۵٬۰۰۰ یورو اعتبار حمایتی (waff)',
        'برای ساکنان وین؛ AMS و Arbeiterkammer هم برنامه‌های آموزشی دارند. شرایط هر برنامه جداگانه بررسی می‌شود.');
    } else {
      add('حمایت آموزشی (Bildungsförderung)', 'check',
        'متغیر؛ بسته به دوره و برنامه',
        'برنامه‌های AMS و Arbeiterkammer و ایالت ' + stateName + ' برای آموزش و ارتقای مهارت وجود دارد؛ بسته به دوره قابل بررسی است.');
    }

    /* ۷) Mehrkindzuschlag */
    if (n >= 3) {
      var annual = income * 12;
      add('کمک‌هزینهٔ خانواده‌های دارای چند فرزند (Mehrkindzuschlag)',
        annual <= 55000 ? 'likely' : 'check',
        euro(24.4, 2) + ' در ماه برای هر فرزند سوم و بعدی',
        (annual <= 55000
          ? 'به شرط اینکه درآمد مشمول مالیاتی سال قبل بیش از ۵۵٬۰۰۰ یورو نباشد؛ سالانه از طریق اظهارنامه مالیاتی یا Arbeitnehmerveranlagung درخواست می‌شود.'
          : 'با درآمد تقریبی سالانهٔ شما ممکن است از سقف ۵۵٬۰۰۰ یورو (درآمد مشمول مالیاتی) بالاتر باشید؛ شرایط درآمدی را بررسی کنید.'));
    }

    /* جمع‌بندی */
    var summary = '';
    if (isFb) {
      if (n > 0) {
        summary = 'اعتبار اسمی Familienbonus Plus برای ' + faNum(n, 0) + ' فرزند زیر ۱۸ سال: <strong>تا ' + euro(taxCreditMax, 0) + '</strong> در سال';
        if (taxPayer && income >= 1200) {
          summary += ' — کمک نقدی Familienbeihilfe: حدود <strong>' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + '</strong> در ماه';
        } else {
          summary += ' — اما با وضعیت شغلی و درآمد فعلی، مالیات قابل پرداخت ممکن است کافی نباشد و اثر کامل این اعتبار قطعی نیست';
        }
      } else {
        summary = 'برای فرزند زیر ۱۸ سال، Familienbonus Plus محاسبه نمی‌شود. اگر فرزند ۱۸ سال به بالا دارید که Familienbeihilfe می‌گیرد، اعتبار کاهش‌یافته تا ۷۰۰ یورو در سال مطرح است؛ گزینه‌های مسکن، گرمایش و آموزش را در فهرست زیر ببینید.';
      }
      items.sort(function (a, b) {
        var af = a.title.indexOf('Familienbonus Plus') >= 0 ? 0 : 1;
        var bf = b.title.indexOf('Familienbonus Plus') >= 0 ? 0 : 1;
        return af - bf;
      });
    } else if (n > 0) {
      summary += 'جمع تقریبی کمک‌های نقدی ماهانه: <strong>' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + '</strong> در ماه';
      if (taxCreditMax > 0) {
        summary += (taxPayer ? ' — اعتبار مالیاتی خانواده تا <strong>' + euro(taxCreditMax, 0) + '</strong> در سال' : ' — اعتبار مالیاتی خانواده (در صورت پرداخت مالیات) تا <strong>' + euro(taxCreditMax, 0) + '</strong> در سال');
      }
    } else {
      summary = 'با این مشخصات، کمک نقدی ماهانهٔ مربوط به فرزند پیش‌بینی نمی‌شود؛ گزینه‌های مسکن، گرمایش و آموزش را در فهرست زیر ببینید.';
    }

    var html = '<div class="obc-summary">' + summary + '</div>';
    if (res === 'asylum') {
      html += '<div class="obc-danger">برای پناهندگی یا حمایت موقت، نوع حمایت (Asylberechtigt یا subsidiär Schutzberechtigt) و مدت اقامت تعیین‌کننده است؛ این نتیجه فقط تقریبی است و باید با مرجع رسمی بررسی شود.</div>';
    }
    html += '<div class="obc-list">' + items.map(itemHtml).join('') + '</div>';
    return html;
  }

  function readValues(form) {
    var incomeEl = form.querySelector('#obc-income');
    var raw = toLatinDigits(incomeEl && incomeEl.value);
    var income = raw ? parseFloat(raw) : 0;
    if (!isFinite(income) || income < 0) income = 0;
    var childrenEl = form.querySelector('#obc-children');
    var children = parseInt(childrenEl && childrenEl.value, 10);
    if (!isFinite(children) || children < 0) children = 0;
    if (children > 5) children = 5;
    return {
      state: form.querySelector('#obc-state').value,
      residence: form.querySelector('#obc-residence').value,
      employment: form.querySelector('#obc-employment').value,
      income: income,
      children: children
    };
  }

  function update(form, mode) {
    var host = form.closest ? form.closest('#' + WIDGET_ID) : form.parentElement;
    var out = (host || form).querySelector('#obc-results');
    if (!out) return;
    try {
      out.innerHTML = compute(readValues(form), mode);
    } catch (e) {
      out.innerHTML = '<div class="obc-note">محاسبه انجام نشد؛ گزینه‌ها را دوباره انتخاب کنید.</div>';
    }
  }

  function build(mode) {
    var el = document.createElement('section');
    el.id = WIDGET_ID;
    el.setAttribute('aria-label', mode === 'familienbonus' ? 'بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند' : 'بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش');
    el.innerHTML = widgetHtml(mode);
    var form = el.querySelector('form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        update(form, mode);
      });
      form.addEventListener('change', function () { update(form, mode); });
      form.addEventListener('input', function () { update(form, mode); });
      update(form, mode);
    }
    return el;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function scrollToWidget() {
    var el = document.getElementById(WIDGET_ID);
    if (!el) return false;
    try { el.scrollIntoView({ behavior: 'instant', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    return true;
  }

  function ensure() {
    var mode = pageMode();
    if (!mode) return;
    if (document.getElementById(WIDGET_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    /* محتوای مقاله را React می‌سازد؛ بخش پرسش‌های متداول نشانهٔ آماده بودن آن است. */
    var faq = root.querySelector('section#faq');
    var summary = root.querySelector('section#summary');
    if (!faq && !summary) return;
    injectStyle();
    var el = build(mode);
    if (faq && faq.parentElement) {
      faq.parentElement.insertBefore(el, faq);
    } else if (summary && summary.parentElement) {
      summary.parentElement.insertBefore(el, summary.nextSibling);
    } else {
      root.appendChild(el);
    }
    if (location.hash === '#' + WIDGET_ID) setTimeout(scrollToWidget, 80);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; ensure(); }, 120);
  }

  ensure();
  var root = document.getElementById('root');
  if (root && window.MutationObserver) {
    try {
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    } catch (e) { /* ignore */ }
  }
  setInterval(ensure, 700);
  window.addEventListener('popstate', schedule);
  /* لینک‌های داخلی به بخش بررسی اولیه (مثلاً از خلاصهٔ بالای مقاله) پس از تزریق ابزار مستقیم به آن برسند. */
  document.addEventListener('click', function (ev) {
    var target = ev.target;
    var link = target && target.closest ? target.closest('a[href="#' + WIDGET_ID + '"]') : null;
    if (!link) return;
    ev.preventDefault();
    try { if (history.replaceState) history.replaceState(null, '', '#' + WIDGET_ID); } catch (e) { /* ignore */ }
    if (scrollToWidget()) return;
    var tries = 0;
    var timer = setInterval(function () {
      ensure();
      tries++;
      if (scrollToWidget() || tries > 25) clearInterval(timer);
    }, 100);
  });
})();
})();
/* otrish-familienbonus-figure-2026.js */
;(function(){
/* تصویر بخش بررسی اولیه در بطن مقالهٔ Familienbonus Plus در اتریش ۲۰۲۶.
   React تنها یک تصویر میانی (midImage) رسم می‌کند؛ این اسکریپت تصویر ابزار
   بررسی را درون متن مقاله، بعد از بخش «درخواست از طریق حقوق ماهانه یا
   اظهارنامه مالیاتی» اضافه می‌کند و اگر React صفحه را دوباره ساخت، آن را
   برمی‌گرداند. */
(function () {
  'use strict';
  var FIG_ID = 'otr-fb-figure';
  var STYLE_ID = 'otr-fb-figure-style';
  var SUMMARY_LINK_ID = 'otr-fb-summary-link';
  var SUMMARY_PREFIX = 'در سال‌های ۲۰۲۴ تا ۲۰۲۶';
  var TARGET_PATH = '/article/Familienbonus_Plus_در_اتریش_۲۰۲۶';
  var ANCHOR_ID = 'how-to-claim';
  var IMG_SRC = '/assets/articles/familienbonus-plus-check-2026.webp';
  var IMG_ALT = 'بخش بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند در انتهای مقالهٔ Familienbonus Plus در اتریش ۲۰۲۶';
  var CAPTION = 'شکل ۳ — بخش بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus در انتهای این مقاله؛ ایالت، نوع اقامت، اشتغال، درآمد و تعداد فرزندان را انتخاب کنید و نتیجهٔ تقریبی را ببینید.';

  function normPath(value) {
    var out = String(value || '');
    try { out = decodeURIComponent(out); } catch (e) { /* keep raw */ }
    out = out.replace(/\/+$/, '');
    try { if (out.normalize) out = out.normalize('NFC'); } catch (e) { /* ignore */ }
    return out;
  }

  var targetPath = normPath(TARGET_PATH);
  function onTarget() { return normPath(location.pathname) === targetPath; }

  var CSS = ''
    + '#' + FIG_ID + '{margin:0;border:1px solid #e3ddd3;border-radius:1.5rem;background:#fff;padding:.75rem;box-shadow:0 1px 2px rgba(0,0,0,.05);scroll-margin-top:6rem}'
    + '#' + FIG_ID + ' img{display:block;width:100%;max-width:620px;height:auto;margin:0 auto;border-radius:1rem}'
    + '#' + FIG_ID + ' figcaption{margin-top:10px;font-size:12.5px;line-height:1.9;color:#5a6c70;text-align:center}';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function build() {
    var fig = document.createElement('figure');
    fig.id = FIG_ID;
    fig.setAttribute('aria-label', 'تصویر بخش بررسی اولیهٔ Familienbonus Plus');
    fig.innerHTML = '<img src="' + IMG_SRC + '" alt="' + IMG_ALT + '" width="1000" height="1646" loading="lazy" decoding="async">'
      + '<figcaption>' + CAPTION + '</figcaption>';
    return fig;
  }

  function addSummaryLink() {
    if (document.getElementById(SUMMARY_LINK_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    var paragraphs = root.querySelectorAll('p');
    for (var i = 0; i < paragraphs.length; i++) {
      var p = paragraphs[i];
      if ((p.textContent || '').indexOf(SUMMARY_PREFIX) !== 0) continue;
      /* فقط خلاصهٔ اصلی بالای مقاله، نه نسخهٔ پنهان چاپی */
      if (!p.closest || !p.closest('[class*="bg-[#fffaf0]"]')) continue;
      var link = document.createElement('a');
      link.id = SUMMARY_LINK_ID;
      link.href = '#otr-benefits-check';
      link.textContent = 'بررسی اولیهٔ واجد شرایط بودن';
      link.style.cssText = 'color:#9a3412;font-weight:800;text-decoration:underline;text-underline-offset:3px';
      p.appendChild(document.createTextNode(' برای تخمین سریع مبلغ، به بخش «'));
      p.appendChild(link);
      p.appendChild(document.createTextNode('» در انتهای همین مقاله بروید.'));
      return;
    }
  }

  function ensure() {
    if (!onTarget()) return;
    addSummaryLink();
    if (document.getElementById(FIG_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    var anchor = root.querySelector('section#' + ANCHOR_ID);
    if (!anchor || !anchor.parentElement) return;
    injectStyle();
    anchor.parentElement.insertBefore(build(), anchor.nextSibling);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; ensure(); }, 120);
  }

  ensure();
  var root = document.getElementById('root');
  if (root && window.MutationObserver) {
    try {
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    } catch (e) { /* ignore */ }
  }
  setInterval(ensure, 700);
  window.addEventListener('popstate', schedule);
})();
})();
