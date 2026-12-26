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
