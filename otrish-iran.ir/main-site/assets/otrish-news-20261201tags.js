/* صفحهٔ «اخبار اتریش» — اتصال به API سامانهٔ خبری خودکار اتریش‌نشین.
   برای تغییر آدرس سامانه فقط NEWS_API را عوض کنید. */
(function () {
  /* آدرس پایدار روی دامنهٔ خودمان؛ دامنه‌های موقتی سامانه پشتیبان هستند. */
  var NEWS_HOSTS = ['/news-api'];
  var NEWS_API = NEWS_HOSTS[0];
  var NEWS_KEY = '28cdcac35353bc88d3b3d0593319dbae';
  var PAGE_SIZE = 12;

  var CATEGORIES = [
    { value: '', label: 'همهٔ اخبار' },
    { value: 'breaking', label: 'خبر فوری' },
    { value: 'incidents', label: 'حوادث' },
    { value: 'social', label: 'اجتماعی' },
    { value: 'services', label: 'خدمات اجتماعی' },
    { value: 'immigration', label: 'مهاجرت و ویزا' },
    { value: 'education', label: 'تحصیل' },
    { value: 'economy', label: 'اقتصاد' },
    { value: 'iran-austria', label: 'ایران و اتریش' },
    { value: 'top', label: 'برترین‌ها' }
  ];

  var state = { page: 1, category: '', query: '', sort: 'new', total: 0, loading: false };

  var grid = document.getElementById('news-grid');
  var chips = document.getElementById('news-chips');
  var search = document.getElementById('news-search');
  var sortBar = document.getElementById('news-sort');
  var moreBtn = document.getElementById('news-more');
  var listWrap = document.getElementById('news-list');
  var articleWrap = document.getElementById('news-article');

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* آدرس تصویر و لینک‌هایی که سامانه با دامنهٔ خودش برمی‌گرداند به دامنهٔ
     واقعی سامانه تبدیل می‌شوند؛ لینک مقاله هم روی همین سایت می‌ماند. */
  function assetUrl(url) {
    if (!url) return '';
    var raw = String(url);
    /* تصویر محلی همین سایت (که سرور تعیین می‌کند) دست‌نخورده می‌ماند */
    if (raw.charAt(0) === '/') return raw;
    /* سامانهٔ خبری تصویرهایش را روی دامنهٔ خودش سرو نمی‌کند؛ تصویر محلی جایگزین */
    return '/assets/news/vienna-skyline.webp';
  }

  function articleHref(slug) {
    return '/news/' + encodeURIComponent(slug);
  }

  function faDate(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
    } catch (error) {
      return String(iso).slice(0, 10);
    }
  }

  function faNum(value) {
    return String(value == null ? '' : value).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; });
  }

  function api(path, params) {
    var query = new URLSearchParams(params || {});
    query.set('key', NEWS_KEY);
    /* مُهر زمانی و no-store: خبر تازه‌ای که سامانه منتشر می‌کند، بدون معطلی دیده شود */
    query.set('t', String(Date.now()));
    return newsFetch(path, query.toString());
  }

  function newsFetch(path, query) {
    var index = 0;
    function attempt() {
      if (index >= NEWS_HOSTS.length) return Promise.reject(new Error('news_unavailable'));
      var host = NEWS_HOSTS[index++];
      return fetch(host + path + '?' + query, { cache: 'no-store', headers: { Accept: 'application/json' } })
        .then(function (response) {
          if (!response.ok) throw new Error('news_' + response.status);
          NEWS_API = host; /* دامنهٔ سالم، برای آدرس تصویرها */
          return response.json();
        })
        .catch(attempt);
    }
    return attempt();
  }

  function cardHtml(article) {
    var cover = assetUrl(article.coverUrl);
    var image = cover
      ? '<img class="thumb" src="' + esc(cover) + '" alt="' + esc(article.title) + '" loading="lazy" decoding="async">'
      : '<div class="thumb" aria-hidden="true"></div>';
    var tags = Array.isArray(article.tags) ? article.tags.slice(0, 2) : [];
    var tagsHtml = tags.length
      ? '<div class="card-tags">' + tags.map(function (tag) {
          return '<a class="card-tag" href="/tag/' + encodeURIComponent(String(tag).trim()) + '">#' + esc(tag) + '</a>';
        }).join('') + '</div>'
      : '';
    return '<div class="card">' +
      '<a class="card-main" href="' + esc(articleHref(article.slug)) + '">' +
      image +
      '<div class="body">' +
      '<span class="cat">' + esc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
      '<h2>' + esc(article.title) + '</h2>' +
      '<p>' + esc(article.excerpt || '') + '</p>' +
      '<span class="meta"><span>' + esc(faDate(article.publishedAt)) + '</span>' +
      (article.readingTime ? '<span>' + faNum(article.readingTime) + ' دقیقه مطالعه</span>' : '') +
      '</span></div></a>' + tagsHtml + '</div>';
  }

  function renderChips() {
    chips.innerHTML = CATEGORIES.map(function (item) {
      return '<button type="button" class="chip" data-category="' + esc(item.value) + '" aria-pressed="' +
        (item.value === state.category ? 'true' : 'false') + '">' + esc(item.label) + '</button>';
    }).join('');
  }

  function load(reset) {
    if (state.loading) return;
    state.loading = true;
    if (reset) {
      state.page = 1;
      /* کارت‌های صفحهٔ اول را سرور می‌سازد؛ تا آمدن دادهٔ تازه، اسکلت لازم نیست */
      if (!grid.querySelector('.card')) {
        grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      }
      moreBtn.hidden = true;
    }
    var params = { limit: PAGE_SIZE, page: state.page, sort: state.sort };
    if (state.category) params.category = state.category;
    if (state.query) params.q = state.query;

    api('/api/news', params).then(function (data) {
      var articles = data.articles || [];
      state.total = Number(data.total || 0);
      var html = articles.map(cardHtml).join('');
      if (reset) grid.innerHTML = html || '<p class="state">هنوز خبری با این فیلتر پیدا نشد.</p>';
      else grid.insertAdjacentHTML('beforeend', html);
      var loaded = (state.page - 1) * PAGE_SIZE + articles.length;
      moreBtn.hidden = !articles.length || loaded >= state.total;
      state.loading = false;
    }).catch(function () {
      state.loading = false;
      if (reset) {
        grid.innerHTML = '<p class="state">دریافت اخبار ممکن نشد. لطفاً چند لحظه بعد صفحه را دوباره باز کنید.</p>';
      }
    });
  }

  /* ---------- نمای یک خبر ---------- */
  function articleView(slug) {
    listWrap.hidden = true;
    articleWrap.hidden = false;
    var hero = document.querySelector('.hero');
    if (hero) hero.hidden = true;
    articleWrap.innerHTML = '<p class="state">در حال بارگذاری خبر…</p>';

    api('/api/news/' + encodeURIComponent(slug)).then(function (data) {
      var article = data.article || {};
      var related = data.related || [];
      var cover = assetUrl(article.coverUrl);
      var canonical = 'https://otrish-iran.ir/news/' + encodeURIComponent(slug);
      try { history.replaceState(null, '', articleHref(slug)); } catch (error) {}

      document.title = (article.title || 'خبر') + ' | اخبار اتریش';
      var meta = document.querySelector('meta[name="description"]');
      if (meta && article.excerpt) meta.setAttribute('content', article.excerpt);
      var link = document.querySelector('link[rel="canonical"]');
      if (link) link.setAttribute('href', canonical);

      var crumbs = document.querySelector('.crumbs');
      if (crumbs) {
        crumbs.innerHTML = '<a href="/">صفحه اصلی</a><span>/</span><a href="/news">اخبار اتریش</a><span>/</span>' +
          '<span>' + esc(article.title || '') + '</span>';
      }

      var officialRelated = article.relatedOfficialSource || (article.sourceUrl && article.officialSources && article.officialSources.length ? article.officialSources[0] : null);
      articleWrap.innerHTML =
        '<a class="back" href="/news">← بازگشت به همهٔ اخبار</a>' +
        '<article class="article-head">' +
        '<span class="cat">' + esc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
        '<h1>' + esc(article.title || '') + '</h1>' +
        '<span class="meta"><span>' + esc(faDate(article.publishedAt)) + '</span>' +
        (article.readingTime ? '<span>' + faNum(article.readingTime) + ' دقیقه مطالعه</span>' : '') +
        (article.views ? '<span>' + faNum(article.views) + ' بازدید</span>' : '') +
        '</span></article>' +
        (cover ? '<img class="article-cover" src="' + esc(cover) + '" alt="' + esc(article.title || '') + '" data-cdn="1">' : '') +
        '<div class="article-body">' + (article.content || '<p>' + esc(article.excerpt || '') + '</p>') + '</div>' +
        '<p class="source">منبع: ' +
        (article.sourceUrl
          ? '<a href="' + esc(article.sourceUrl) + '" target="_blank" rel="noopener nofollow">' + esc(article.sourceName || 'منبع خبر') + '</a>'
          : esc(article.sourceName || 'سامانه خبری اتریش‌نشین')) +
        (officialRelated && officialRelated.url
          ? ' · <a href="' + esc(officialRelated.url) + '" target="_blank" rel="noopener">منبع رسمی مرتبط: ' + esc(officialRelated.name || 'منبع رسمی اتریش') + '</a>'
          : '') +
        ' — گردآوری و بازنویسی: سامانه خبری خودکار اتریش‌نشین</p>' +
        ((article.officialSources && article.officialSources.length)
          ? '<section class="news-official-sources" aria-label="منابع رسمی" style="margin:22px 0;padding:14px 16px;border:1px solid #eadfce;border-radius:14px;background:#fbf7ef"><h2 style="margin:0 0 8px;font-size:16px">منابع رسمی</h2><p style="margin:0 0 8px;font-size:13px;line-height:2;color:#33484c">منابع رسمی و دولتی اتریش دربارهٔ این موضوع را ببینید:</p><ul style="margin:0;padding-right:18px;font-size:13px;line-height:2">' +
            article.officialSources.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a></li>'; }).join('') +
            '</ul></section>'
          : '') +
        (related.length
          ? '<section class="related"><h2>اخبار مرتبط</h2><div class="grid">' + related.map(cardHtml).join('') + '</div></section>'
          : '');

      /* تصاویر داخل متن هم اگر با دامنهٔ محلی آمده باشند اصلاح می‌شوند. */
      var body = articleWrap.querySelector('.article-body');
      if (body) {
        [].forEach.call(body.querySelectorAll('img'), function (img) {
          img.setAttribute('src', assetUrl(img.getAttribute('src')));
          img.setAttribute('loading', 'lazy');
          img.setAttribute('alt', img.getAttribute('alt') || article.title || '');
        });
        [].forEach.call(body.querySelectorAll('a[href]'), function (a) {
          var href = a.getAttribute('href') || '';
          if (/^https?:\/\/localhost|^http:\/\/127\.0\.0\.1/.test(href)) a.setAttribute('href', assetUrl(href));
        });
      }

      var ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title,
        description: article.excerpt,
        datePublished: article.publishedAt,
        inLanguage: 'fa-IR',
        mainEntityOfPage: canonical,
        image: cover ? [cover] : undefined,
        publisher: { '@type': 'Organization', name: 'اتریش‌نشین', url: 'https://otrish-iran.ir/' },
        citation: (function () {
          var cites = (article.officialSources && article.officialSources.length) ? article.officialSources.map(function (s) { return s.url; }) : [];
          if (officialRelated && officialRelated.url && cites.indexOf(officialRelated.url) === -1) cites.push(officialRelated.url);
          return cites.length ? cites : undefined;
        })(),
        isBasedOn: article.sourceUrl || undefined
      });
      document.head.appendChild(ld);
    }).catch(function () {
      articleWrap.innerHTML = '<a class="back" href="/news">← بازگشت به همهٔ اخبار</a>' +
        '<p class="state">این خبر پیدا نشد یا در دسترس نیست.</p>';
    });
  }

  /* ---------- راه‌اندازی ---------- */
  renderChips();
  chips.addEventListener('click', function (event) {
    var button = event.target.closest('.chip');
    if (!button) return;
    state.category = button.getAttribute('data-category') || '';
    renderChips();
    load(true);
  });

  /* دکمه‌های ترتیب: تازه‌ترین (پیش‌فرض) یا پربازدیدترین خبرهای منتشرشده.
     ترتیب از خود سامانهٔ خبری گرفته می‌شود تا در همهٔ صفحه‌ها یکدست بماند. */
  if (sortBar) {
    sortBar.addEventListener('click', function (event) {
      var button = event.target.closest('.sortbtn');
      if (!button) return;
      var next = button.getAttribute('data-sort') || 'new';
      if (next === state.sort) return;
      state.sort = next;
      [].forEach.call(sortBar.querySelectorAll('.sortbtn'), function (item) {
        item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
      });
      load(true);
    });
  }

  var debounce = null;
  search.addEventListener('input', function () {
    var value = search.value.trim();
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(function () {
      state.query = value;
      load(true);
    }, 350);
  });

  moreBtn.addEventListener('click', function () {
    state.page += 1;
    load(false);
  });

  /* نشانی هر خبر: /news/<نام-خبر> — نشانی قدیمی ?slug= هم پشتیبانی می‌شود */
  var pathSlug = (location.pathname.match(/^\/news\/(.+?)\/?$/) || [])[1];
  if (pathSlug) {
    try { pathSlug = decodeURIComponent(pathSlug); } catch (error) {}
  }
  var querySlug = new URLSearchParams(location.search).get('slug');
  var slug = pathSlug || querySlug;
  var prerendered = articleWrap.getAttribute('data-prerendered') === '1';

  if (slug && !pathSlug) {
    try { history.replaceState(null, '', articleHref(slug)); } catch (error) {}
  }

  if (slug) {
    /* صفحهٔ خبر را سرور آماده می‌کند؛ فقط اگر خالی بود، مرورگر می‌سازد. */
    if (!prerendered) articleView(slug);
  } else {
    load(true);

    /* هر ۵ دقیقه، وقتی کاربر در صفحه است، فهرست بی‌صدا تازه می‌شود تا خبر
       تازه‌ای که سامانه منتشر کرده بدون بازخوانی صفحه دیده شود. */
    setInterval(function () {
      if (document.visibilityState !== 'visible' || state.loading) return;
      if (state.page !== 1 || state.query) return;
      var refreshParams = { limit: PAGE_SIZE, page: 1, sort: state.sort };
      if (state.category) refreshParams.category = state.category;
      api('/api/news', refreshParams)
        .then(function (data) {
          var articles = data.articles || [];
          state.total = Number(data.total || 0);
          if (!articles.length) return;
          var firstNew = grid.querySelector('.card h2');
          var currentTop = firstNew ? firstNew.textContent : '';
          if (currentTop && articles[0].title === currentTop) return;
          grid.innerHTML = articles.map(cardHtml).join('');
          moreBtn.hidden = articles.length >= state.total;
        })
        .catch(function () {});
    }, 300000);
  }
})();
