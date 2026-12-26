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
