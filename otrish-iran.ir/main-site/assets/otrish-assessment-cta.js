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
