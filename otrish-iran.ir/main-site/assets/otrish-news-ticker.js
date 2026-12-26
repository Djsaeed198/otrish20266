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
