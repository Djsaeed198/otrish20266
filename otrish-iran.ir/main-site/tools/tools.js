/* جعبه‌ابزار اتریش — نمایش فهرست و اجرای محاسبه‌ها */
(function () {
  'use strict';

  var R = window.OTR_TOOLS;
  if (!R) return;
  var TOOLS = R.list;
  var bySlug = {};
  TOOLS.forEach(function (t) { bySlug[t.slug] = t; });

  var ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    star: '<path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8L12 3Z"/>',
    cap: '<path d="M3 9l9-4 9 4-9 4-9-4Z"/><path d="M7 11v5c0 1 2.2 2 5 2s5-1 5-2v-5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    shield: '<path d="M12 3l7 3v6c0 4.2-3 7.4-7 9-4-1.6-7-4.8-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z"/>',
    cash: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',
    family: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.2"/><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3A4.5 4.5 0 0 1 15 18.5V20"/><path d="M17 15.5a3.5 3.5 0 0 1 4 3.5v1"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 12h18"/>',
    home: '<path d="m3 10 9-7 9 7v9.5H14v-5.5h-4v5.5H3V10Z"/>',
    car: '<path d="M4 16v-3l2-5h12l2 5v3"/><rect x="3" y="16" width="18" height="4" rx="1.6"/><path d="M7 20v1.5M17 20v1.5"/>',
    chart: '<path d="M4 19V5M4 19h16"/><path d="M8 15V10M13 15V7M18 15v-4"/>',
    key: '<circle cx="8" cy="8" r="4"/><path d="M11 11l8 8M17 17l2-2M19 15l2-2"/>',
    gift: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 12h18M12 8v12"/><path d="M12 8S10.5 3.5 8 4.5 9 8 12 8Zm0 0s1.5-4.5 4-3.5S15 8 12 8Z"/>',
    route: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H14a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h6.5"/>',
    book: '<path d="M4 5.5A3 3 0 0 1 7 2.5h13v17H7A3 3 0 0 0 4 22V5.5Z"/><path d="M4 19a3 3 0 0 1 3-3h13"/>',
    bus: '<rect x="4" y="4" width="16" height="13" rx="2.5"/><path d="M4 11h16M8 17v2M16 17v2"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.star) + '</svg>';
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  /* واژه‌ها و پرانتزهای لاتین (RWR، Familienbonus، Richtwert) در متن راست‌به‌چپ
     جابه‌جا نمایش داده می‌شدند؛ داخل bdi قرار می‌گیرند تا ترتیب درست بماند. */
  /* یک‌گذر: هر گروه داخل پرانتز که لاتین دارد و هر واژهٔ لاتین جداگانه داخل bdi
     می‌رود تا پرانتزها و ترتیب واژه‌ها در متن راست‌به‌چپ جابه‌جا نشوند. */
  var TIDY_RE = /\(([^()]*[A-Za-zÀ-ÖØ-öø-ÿ][^()]*)\)|[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9 .,'’\/&+\-]*/g;
  function tidy(s) {
    var str = String(s == null ? '' : s);
    var out = '', last = 0, m;
    TIDY_RE.lastIndex = 0;
    while ((m = TIDY_RE.exec(str))) {
      out += esc(str.slice(last, m.index)) + '<bdi>' + esc(m[0]) + '</bdi>';
      last = m.index + m[0].length;
    }
    return out + esc(str.slice(last));
  }

  /* صفحه‌های مرتبط سایت برای هر دسته (لینک داخلی) */
  var CAT_LINKS = {
    'اقامت و ویزا': [['/immigration-tools', 'میز ابزار مهاجرت'], ['/service/کارت-rwr-اتریش', 'کارت RWR اتریش'], ['/arrival/aufenthaltstitel', 'راهنمای اقامت'], ['/guide/residence', 'مسیر اقامت']],
    'مالیات و حقوق': [['/service/حقوق-مالیات-و-آموزش-waff', 'حقوق و مالیات'], ['/arrival/bankkonto', 'حساب بانکی'], ['/guide/work', 'راهنمای کار']],
    'مسکن و زندگی': [['/service/مسکن-و-اجاره-نامه-اتریش', 'مسکن و اجاره‌نامه'], ['/arrival/mietvertrag', 'قرارداد اجاره'], ['/guide/living', 'زندگی در اتریش']],
    'کار و بیمه': [['/arrival/krankenversicherung-ogk', 'بیمهٔ درمانی'], ['/guide/work', 'راهنمای کار'], ['/service/مهاجرت-پرستاران-اتریش', 'مشاغل درمانی']],
    'زبان آلمانی': [['/arrival/deutschkurse', 'دورهٔ زبان آلمانی'], ['/guide/study', 'تحصیل در اتریش']],
    'حمل‌و‌نقل': [['/arrival', 'خدمات پس از ورود'], ['/guide/living', 'زندگی روزمره']],
    'ابزارهای متنی': [['/immigration-glossary', 'واژه‌نامهٔ حقوقی'], ['/immigration-compare', 'مقایسهٔ مسیرها'], ['/articles', 'مقاله‌های مهاجرت']]
  };
  function linkChips(cat) {
    var list = CAT_LINKS[cat] || [];
    return list.map(function (l) {
      return '<a class="otr-lnk" href="' + l[0] + '">' + esc(l[1]) + '</a>';
    }).join('');
  }

  /* ---------------- صفحهٔ فهرست ---------------- */
  function buildHub(host) {
    var state = { cat: 'همه', q: '' };
    var chips = el('div', 'otr-cats');
    var search = el('div', 'otr-search',
      '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" placeholder="جست‌وجو: مثل اقامت، مالیات، بیمه…" aria-label="جست‌وجوی ابزار">');
    var count = el('div', 'otr-count');
    var grid = el('div', 'otr-grid');
    host.append(chips, search, count, grid);

    function renderChips() {
      chips.innerHTML = '';
      ['همه'].concat(R.cats).forEach(function (c) {
        var b = el('button', 'otr-cat', c);
        b.type = 'button';
        b.setAttribute('aria-pressed', state.cat === c ? 'true' : 'false');
        b.addEventListener('click', function () { state.cat = c; renderChips(); renderCards(); });
        chips.appendChild(b);
      });
    }

    function cardFor(t) {
      var card = el('article', 'otr-card');
      card.setAttribute('data-cat', t.cat);
      card.innerHTML =
        (t.img ? '<a class="otr-card__media" href="/tools/' + encodeURI(t.path || t.slug) + '" tabindex="-1" aria-hidden="true">' +
          '<img src="' + esc(t.img) + '" alt="" width="600" height="315" loading="lazy" decoding="async"></a>' : '') +
        '<div class="otr-card__top"><span class="otr-chip">' + esc(t.cat) + '</span>' +
        '<span class="otr-card__ic">' + icon(t.icon) + '</span></div>' +
        '<h3>' + tidy(t.title) + '</h3><p>' + tidy(t.desc) + '</p>' +
        '<a class="otr-btn" href="/tools/' + encodeURI(t.path || t.slug) + '">ورود به صفحهٔ ابزار' +
        '<svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></a>' +
        '<a class="otr-card__guide" href="/tools/' + encodeURI(t.path || t.slug) + '#guide">راهنمای استفاده ◄</a>';
      return card;
    }

    function renderCards() {
      var q = state.q.trim().toLowerCase();
      var list = TOOLS.filter(function (t) {
        var okCat = state.cat === 'همه' || t.cat === state.cat;
        var okQ = !q || (t.title + ' ' + t.desc + ' ' + t.cat).toLowerCase().indexOf(q) > -1;
        return okCat && okQ;
      });
      count.textContent = list.length.toLocaleString('fa-IR') + ' ابزار در دسترس';
      grid.innerHTML = '';
      grid.className = 'otr-groups';
      if (!list.length) {
        grid.innerHTML = '<p style="color:#5c6b63;font-size:13px">ابزاری با این عبارت پیدا نشد.</p>';
        return;
      }
      /* وقتی «همه» انتخاب است، ابزارها زیر عنوان فارسی هر دسته می‌آیند؛ با
         انتخاب یک دسته فقط همان فهرست نمایش داده می‌شود. */
      var cats = state.cat === 'همه' ? R.cats.filter(function (c) {
        return list.some(function (t) { return t.cat === c; });
      }) : [state.cat];
      cats.forEach(function (cat) {
        var items = list.filter(function (t) { return t.cat === cat; });
        if (!items.length) return;
        var head = el('div', 'otr-group-head', '<h2>' + esc(cat) + '</h2><span>' +
          items.length.toLocaleString('fa-IR') + ' ابزار</span>');
        grid.appendChild(head);
        var row = el('div', 'otr-grid');
        items.forEach(function (t) { row.appendChild(cardFor(t)); });
        grid.appendChild(row);
      });
    }

    search.querySelector('input').addEventListener('input', function (e) {
      state.q = e.target.value;
      renderCards();
    });
    renderChips();
    renderCards();
    /* فهرست متنی داخل HTML فقط برای خزنده‌ها و وقتی جاوااسکریپت لود نشده است؛
       با رندر شدن گرید تعاملی، نسخهٔ تکراری حذف می‌شود. */
    var fb = document.getElementById('otr-fallback');
    if (fb) fb.remove();
    var hl = document.getElementById('otr-hub-links');
    if (hl) {
      hl.innerHTML = [['/immigration-tools', 'میز ابزار مهاجرت'], ['/service/کارت-rwr-اتریش', 'کارت RWR'], ['/arrival', 'خدمات پس از ورود'], ['/guide', 'راهنماهای اتریش'], ['/immigration-compare', 'مقایسهٔ مسیرها'], ['/articles', 'مقاله‌ها']]
        .map(function (l) { return '<a class="otr-lnk" href="' + l[0] + '">' + esc(l[1]) + '</a>'; }).join('');
    }
  }

  /* ---------------- صفحهٔ یک ابزار ---------------- */
  function buildTool(host, slug) {
    var tool = bySlug[slug];
    if (!tool) { host.textContent = 'ابزار پیدا نشد.'; return; }

    var storeKey = 'otr-tool-' + slug;
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch (e) { saved = {}; }

    var form = el('div', 'otr-fields');
    var out = el('div', 'otr-out');
    var values = {};

    tool.fields.forEach(function (f) {
      var wrap = el('div', 'otr-field');
      var id = 'f-' + f.key;
      var label = '<label for="' + id + '">' + esc(f.label) + '</label>';
      var input;
      if (f.type === 'select') {
        input = document.createElement('select');
        f.options.forEach(function (o) {
          var op = document.createElement('option');
          op.value = o[0]; op.textContent = o[1];
          input.appendChild(op);
        });
        input.value = f.value;
      } else {
        input = document.createElement('input');
        input.type = f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text';
        if (f.min != null) input.min = f.min;
        if (f.max != null) input.max = f.max;
        if (f.step != null) input.step = f.step;
        input.value = f.value == null ? '' : f.value;
      }
      input.id = id;
      values[f.key] = input.value;
      input.addEventListener('input', function () { values[f.key] = input.value; compute(); });
      input.addEventListener('change', function () { values[f.key] = input.value; compute(); });
      wrap.innerHTML = label;
      wrap.appendChild(input);
      form.appendChild(wrap);
    });

    function saveChecks() {
      try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch (e) {}
    }

    function compute() {
      var res = {};
      try { res = tool.run(values) || {}; } catch (e) { res = { note: 'محاسبه با این مقادیر ممکن نشد.' }; }
      out.innerHTML = '';

      if (res.headline) {
        out.appendChild(el('div', 'otr-out__head', '<b>' + esc(res.headline) + '</b>' +
          (res.verdict ? '<span>' + esc(res.verdict) + '</span>' : '')));
      } else if (res.verdict) {
        out.appendChild(el('div', 'otr-verdict ' + (res.ok ? 'otr-verdict--ok' : 'otr-verdict--no'), esc(res.verdict)));
      }

      if (res.rows && res.rows.length) {
        var rows = el('div', 'otr-rows');
        res.rows.forEach(function (r) {
          rows.appendChild(el('div', 'otr-row', '<span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b>'));
        });
        out.appendChild(rows);
      }

      if (res.table && res.table.length) {
        var t = el('table', 'otr-table');
        t.innerHTML = '<thead><tr><th>گزینه</th><th>هزینهٔ ماهانه (€)</th></tr></thead><tbody>' +
          res.table.map(function (r) {
            return '<tr><td>' + esc(r.city) + '</td><td>' + Math.round(r.total).toLocaleString('fa-IR') + '</td></tr>';
          }).join('') + '</tbody>';
        out.appendChild(t);
      }

      if (res.list && res.list.length) {
        var ul = el('ul', 'otr-list');
        res.list.forEach(function (x) { ul.appendChild(el('li', null, esc(x))); });
        out.appendChild(ul);
      }

      if (res.checklist && res.checklist.length) {
        var done = res.checklist.filter(function (x) { return saved[x]; }).length;
        var bar = el('div', 'otr-progress', '<i style="width:' + Math.round((done / res.checklist.length) * 100) + '%"></i>');
        out.appendChild(el('div', 'otr-count', done.toLocaleString('fa-IR') + ' از ' + res.checklist.length.toLocaleString('fa-IR') + ' مورد انجام شده'));
        out.appendChild(bar);
        var box = el('div');
        res.checklist.forEach(function (x) {
          var row = el('label', 'otr-check');
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!saved[x];
          var sp = el('span', saved[x] ? 'done' : '', esc(x));
          cb.addEventListener('change', function () {
            if (cb.checked) saved[x] = 1; else delete saved[x];
            sp.className = cb.checked ? 'done' : '';
            saveChecks();
            compute();
          });
          row.appendChild(cb); row.appendChild(sp);
          box.appendChild(row);
        });
        out.appendChild(box);
        var tools = el('div', 'otr-copy');
        var pr = el('button', null, 'چاپ فهرست');
        pr.type = 'button';
        pr.addEventListener('click', function () { window.print(); });
        tools.appendChild(pr);
        out.appendChild(tools);
      }

      if (res.letter) {
        var ta = document.createElement('textarea');
        ta.rows = 11; ta.value = res.letter; ta.readOnly = true;
        ta.style.cssText = 'margin-top:10px;font-size:13px;line-height:2;background:#fbf7f1';
        out.appendChild(ta);
        var bar2 = el('div', 'otr-copy');
        var cp = el('button', null, 'کپی متن');
        cp.type = 'button';
        cp.addEventListener('click', function () {
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ta.value).then(function () { cp.textContent = 'کپی شد ✓'; }, function () {});
          }
          if (ok) cp.textContent = 'کپی شد ✓';
        });
        bar2.appendChild(cp);
        out.appendChild(bar2);
      }

      if (res.note) out.appendChild(el('div', 'otr-note', esc(res.note)));
      if (res.warn) out.appendChild(el('div', 'otr-warn', esc(res.warn)));
    }

    host.appendChild(form);
    host.appendChild(out);
    compute();

    /* صفحه‌های مرتبط سایت */
    var links = document.getElementById('otr-links');
    if (links) links.innerHTML = linkChips(tool.cat);

    /* ابزارهای مرتبط */
    var more = document.getElementById('otr-more');
    if (more) {
      var sibs = TOOLS.filter(function (t) { return t.slug !== slug && t.cat === tool.cat; }).slice(0, 3);
      if (sibs.length < 3) sibs = sibs.concat(TOOLS.filter(function (t) { return t.slug !== slug && t.cat !== tool.cat; }).slice(0, 3 - sibs.length));
      more.innerHTML = sibs.map(function (t) {
        return '<a href="/tools/' + encodeURI(t.path || t.slug) + '">' +
          (t.img ? '<img class="otr-more__img" src="' + esc(t.img) + '" alt="" width="600" height="315" loading="lazy" decoding="async">' : '') +
          '<span>' + tidy(t.title) + '<small>' + esc(t.cat) + '</small></span></a>';
      }).join('');
    }
  }

  function boot() {
    var hub = document.getElementById('otr-hub');
    if (hub) buildHub(hub);
    var tool = document.getElementById('otr-tool');
    if (tool) buildTool(tool, tool.getAttribute('data-slug'));
    var num = document.getElementById('otr-count-all');
    if (num) num.textContent = TOOLS.length.toLocaleString('fa-IR');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
