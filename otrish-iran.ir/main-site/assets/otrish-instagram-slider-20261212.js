/* اسلایدر پست اینستاگرام برای مقالهٔ «فرانچایز ساب‌وی در اتریش».
   بعد از بارگذاری صفحه، داخل بخش #instagram یک اسلایدر می‌سازد:
   کشیدن با انگشت، فلش‌ها، نقطه‌ها و کلیک روی هر اسلاید → پست اینستاگرام. */
(function () {
  'use strict';
  var POST = 'https://www.instagram.com/reel/Dg2lBQ1okl-/';
  var COVER = '/assets/subway-instagram-cover-2026.webp';
  var SLIDES = [
    { type: 'image', src: COVER, alt: 'اسلاید نخست پست اینستاگرام فرانچایزهای اتریش' },
    {
      type: 'text', kicker: 'هزینه‌ها', title: 'چه چیزی باید کنار بگذارید؟',
      lines: ['حق امتیاز اولیه: حدود ۱۰٬۰۰۰ یورو', 'سرمایه‌گذاری کل: ۹۰ تا ۱۵۰ هزار یورو', 'سرمایهٔ شخصی: حدود ۲۵٪', 'حق امتیاز: ۸٪ فروش خالص', 'تبلیغات: ۴٫۵٪ فروش خالص']
    },
    {
      type: 'text', kicker: 'شرایط', title: 'چه کسی پذیرفته می‌شود؟',
      lines: ['ذوق تجاری و مدیریت مالی', 'رهبری تیمی حدوداً ۱۰ نفره', 'حضور فعال در شعبه، به‌ویژه ماه‌های اول', 'تجربهٔ رستوران لازم نیست']
    },
    {
      type: 'text', kicker: 'خبر ۲۰۲۶', title: 'قرارداد مستر فرانچایز',
      lines: ['Emerging Bites Holding GmbH، دفتر وین', '۳۰۰ رستوران تازه در ۱۰ سال', 'اتریش، مجارستان، اسلواکی، اسلوونی، چک', 'مسیر همکاری: اپراتورهای چندشعبه‌ای']
    },
    {
      type: 'text', kicker: 'ریسک‌ها', title: 'پیش از امضا بدانید',
      lines: ['اجارهٔ بالا در مرکز شهرها', 'سختی پیدا کردن نیروی کار', 'حاشیهٔ سود کم بعد از ۸٪ و ۴٫۵٪', 'رقابت برگر، کباب و سوپرمارکت']
    },
    {
      type: 'text', kicker: 'شروع', title: 'شش گام تا شعبهٔ اول',
      lines: ['پرسیدن شرایط از دفتر منطقه', 'انتخاب محل و بررسی اجاره', 'طرح مالی سه‌ساله', 'ثبت شرکت و مجوزها', 'خواندن قرارداد با مشاور حقوقی', 'استخدام و آموزش تیم']
    },
    { type: 'cta', title: 'پست کامل را در اینستاگرام ببینید', sub: '@otrish__iran' }
  ];

  var CSS = [
    '#otr-ig-slider{max-width:420px;margin:26px auto 8px;font-family:inherit}',
    '#otr-ig-slider .otr-ig-frame{position:relative;border:1px solid #e3ebed;border-radius:16px;overflow:hidden;background:#0b2933}',
    '#otr-ig-slider .otr-ig-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#fff;border-bottom:1px solid #eef3f4}',
    '#otr-ig-slider .otr-ig-avatar{width:34px;height:34px;border-radius:50%;background:#0e5568;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800}',
    '#otr-ig-slider .otr-ig-user{font-size:13px;font-weight:800;color:#102a2e;line-height:1.4}',
    '#otr-ig-slider .otr-ig-place{font-size:11px;color:#7b8a8e}',
    '#otr-ig-slider .otr-ig-count{margin-inline-start:auto;font-size:11px;color:#7b8a8e;background:#f2f7f8;border-radius:999px;padding:3px 9px}',
    '#otr-ig-slider .otr-ig-viewport{overflow:hidden;touch-action:pan-y}',
    '#otr-ig-slider .otr-ig-track{display:flex;transition:transform .32s ease;will-change:transform}',
    '#otr-ig-slider .otr-ig-slide{flex:0 0 100%;display:block;text-decoration:none;color:#fff;position:relative;aspect-ratio:4/5;background:#0b2933}',
    '#otr-ig-slider .otr-ig-slide img{width:100%;height:100%;object-fit:cover;display:block}',
    '#otr-ig-slider .otr-ig-text{height:100%;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:26px 22px;background:linear-gradient(150deg,#0b2933,#144f62 55%,#081e26)}',
    '#otr-ig-slider .otr-ig-kicker{font-size:12px;letter-spacing:.4px;color:#f5a623;font-weight:800}',
    '#otr-ig-slider .otr-ig-title{font-size:20px;font-weight:800;line-height:1.6;margin:0}',
    '#otr-ig-slider .otr-ig-lines{margin:0;padding:0;list-style:none;display:grid;gap:8px}',
    '#otr-ig-slider .otr-ig-lines li{font-size:13.5px;line-height:1.8;padding-inline-start:16px;position:relative;color:#eaf3f5}',
    '#otr-ig-slider .otr-ig-lines li:before{content:"";position:absolute;inset-inline-start:0;top:9px;width:6px;height:6px;border-radius:50%;background:#f5a623}',
    '#otr-ig-slider .otr-ig-cta{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:26px;text-align:center;background:linear-gradient(150deg,#0e5568,#0b2933)}',
    '#otr-ig-slider .otr-ig-cta b{font-size:19px;line-height:1.7}',
    '#otr-ig-slider .otr-ig-cta span{font-size:13px;color:#cfe3e7}',
    '#otr-ig-slider .otr-ig-cta em{font-style:normal;background:#f5a623;color:#102a2e;font-weight:800;font-size:13px;padding:9px 16px;border-radius:999px}',
    '#otr-ig-slider .otr-ig-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;background:rgba(11,41,51,.72);color:#fff;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:3}',
    '#otr-ig-slider .otr-ig-prev{inset-inline-start:8px}',
    '#otr-ig-slider .otr-ig-next{inset-inline-end:8px}',
    '#otr-ig-slider .otr-ig-nav:hover,#otr-ig-slider .otr-ig-nav:focus{background:#f5a623;color:#102a2e}',
    '#otr-ig-slider .otr-ig-dots{display:flex;justify-content:center;gap:6px;padding:10px 0 2px;background:#fff}',
    '#otr-ig-slider .otr-ig-dot{width:7px;height:7px;border-radius:50%;border:0;background:#cfdfe3;padding:0;cursor:pointer}',
    '#otr-ig-slider .otr-ig-dot[aria-current="true"]{background:#0e5568;width:18px;border-radius:999px}',
    '#otr-ig-slider .otr-ig-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px 12px;background:#fff;font-size:12px;color:#5a6c70}',
    '#otr-ig-slider .otr-ig-foot a{color:#0e5568;font-weight:700;text-decoration:none}',
    '@media (max-width:480px){#otr-ig-slider{margin:22px 0 6px}#otr-ig-slider .otr-ig-title{font-size:18px}}'
  ].join('');

  function el(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  }

  function build() {
    try {
      return buildOnce();
    } catch (error) {
      if (window.console) console.warn('[ig-slider]', error && error.message);
      return false;
    }
  }

  function buildOnce() {
    var section = document.getElementById('instagram');
    if (!section || section.querySelector('#otr-ig-slider')) return false;

    if (!document.getElementById('otr-ig-style')) {
      var style = document.createElement('style');
      style.id = 'otr-ig-style';
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    var wrap = el('div');
    wrap.id = 'otr-ig-slider';
    var frame = el('div', 'otr-ig-frame');

    frame.appendChild(el('div', 'otr-ig-head',
      '<span class="otr-ig-avatar">ON</span>' +
      '<span><span class="otr-ig-user">otrish__iran</span><br><span class="otr-ig-place">Vienna – Austria</span></span>' +
      '<span class="otr-ig-count" id="otr-ig-count">۱/' + SLIDES.length + '</span>'));

    var viewport = el('div', 'otr-ig-viewport');
    var track = el('div', 'otr-ig-track');
    SLIDES.forEach(function (slide, index) {
      var a = el('a', 'otr-ig-slide');
      a.href = POST;
      a.target = '_blank';
      a.rel = 'noopener nofollow';
      a.setAttribute('aria-label', 'اسلاید ' + (index + 1) + ' — دیدن پست در اینستاگرام');
      if (slide.type === 'image') {
        var img = el('img');
        img.src = slide.src;
        img.alt = slide.alt;
        img.loading = 'lazy';
        img.decoding = 'async';
        a.appendChild(img);
      } else if (slide.type === 'cta') {
        a.appendChild(el('div', 'otr-ig-cta',
          '<b>' + slide.title + '</b><span>' + slide.sub + '</span><em>دیدن پست در اینستاگرام ←</em>'));
      } else {
        a.appendChild(el('div', 'otr-ig-text',
          '<span class="otr-ig-kicker">' + slide.kicker + '</span>' +
          '<h3 class="otr-ig-title">' + slide.title + '</h3>' +
          '<ul class="otr-ig-lines">' + slide.lines.map(function (line) { return '<li>' + line + '</li>'; }).join('') + '</ul>'));
      }
      track.appendChild(a);
    });
    viewport.appendChild(track);

    var prev = el('button', 'otr-ig-nav otr-ig-prev', '›');
    var next = el('button', 'otr-ig-nav otr-ig-next', '‹');
    prev.type = 'button';
    next.type = 'button';
    prev.setAttribute('aria-label', 'اسلاید قبلی');
    next.setAttribute('aria-label', 'اسلاید بعدی');

    frame.appendChild(viewport);
    frame.appendChild(prev);
    frame.appendChild(next);

    var dots = el('div', 'otr-ig-dots');
    var dotButtons = SLIDES.map(function (_, index) {
      var dot = el('button', 'otr-ig-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'رفتن به اسلاید ' + (index + 1));
      dot.addEventListener('click', function () { go(index); });
      dots.appendChild(dot);
      return dot;
    });
    frame.appendChild(dots);
    frame.appendChild(el('div', 'otr-ig-foot',
      '<span>پست اینستاگرام اتریش‌نشین</span><a href="' + POST + '" target="_blank" rel="noopener nofollow">دیدن در اینستاگرام ←</a>'));

    wrap.appendChild(frame);
    section.appendChild(wrap);

    var index = 0;
    var count = document.getElementById('otr-ig-count');
    var faDigits = function (n) { return String(n).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; }); };

    function go(nextIndex) {
      index = Math.max(0, Math.min(SLIDES.length - 1, nextIndex));
      track.style.transform = 'translateX(' + (index * 100) + '%)';
      count.textContent = faDigits(index + 1) + '/' + faDigits(SLIDES.length);
      dotButtons.forEach(function (dot, i) { dot.setAttribute('aria-current', i === index ? 'true' : 'false'); });
    }

    prev.addEventListener('click', function () { go(index - 1); });
    next.addEventListener('click', function () { go(index + 1); });

    var startX = 0, startY = 0, dragging = false, moved = false;
    viewport.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      dragging = true; moved = false; startX = event.clientX; startY = event.clientY;
    });
    viewport.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      if (Math.abs(event.clientX - startX) > 8) moved = true;
    });
    viewport.addEventListener('pointerup', function (event) {
      if (!dragging) return;
      dragging = false;
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
    });
    viewport.addEventListener('pointercancel', function () { dragging = false; });
    viewport.addEventListener('click', function (event) {
      if (moved) { event.preventDefault(); event.stopPropagation(); moved = false; }
    }, true);
    viewport.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') go(index + 1);
      if (event.key === 'ArrowRight') go(index - 1);
    });

    go(0);
    return true;
  }

  /* صفحه با ری‌اکت ساخته می‌شود: ممکن است بخش دیرتر برسد یا ری‌اکت
     محتوای بخش را دوباره بسازد و اسلایدر را بردارد. پس نگهبان دوره‌ای
     می‌گذاریم: اگر نبود می‌سازد و وقتی چند ثانیه پایدار ماند، می‌ایستد. */
  function start() {
    if (window.__otrIgSliderStarted) return;
    window.__otrIgSliderStarted = true;
    build();
    var stable = 0;
    var ticks = 0;
    var timer = setInterval(function () {
      ticks += 1;
      if (document.getElementById('otr-ig-slider')) {
        stable += 1;
      } else {
        stable = 0;
        build();
      }
      if (stable >= 10 || ticks > 300) clearInterval(timer);
    }, 500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
