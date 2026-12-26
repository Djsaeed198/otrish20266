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
