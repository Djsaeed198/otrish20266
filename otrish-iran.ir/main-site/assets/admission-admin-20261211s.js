/* Otrish AI Admission — Phase 1 module for the admin panel */
(function () {
  'use strict';
  if (!document.querySelector('.admin-tabs')) return;

  var DATA = window.ADMISSION_DATA;
  if (!DATA) return;
  var U = DATA.universities, P = DATA.programs, K = DATA.keywords;
  var LEVELS = { diploma: 0, bachelor: 1, master: 2, phd: 3 };
  var LEVEL_FA = { diploma: 'دیپلم', bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکتری' };
  var DEGREE_FA = { bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکتری', diploma: 'دیپلوم طولانی', other: 'سایر' };
  var LANG_FA = { de: 'آلمانی', en: 'انگلیسی' };
  var CEFR = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  var SCOPE_FA = { p: 'صفحهٔ رسمی رشته', i: 'صفحهٔ پذیرش دانشگاه' };
  var FOLLOW_FA = { new: 'جدید', progress: 'در حال پیگیری', done: 'پاسخ داده شد' };
  var FIELDS_FA = {
    computer: 'کامپیوتر و فناوری اطلاعات', engineering: 'مهندسی', architecture: 'معماری و شهرسازی',
    economics: 'اقتصاد و مدیریت', business: 'بازرگانی و گردشگری', law: 'حقوق', medicine: 'پزشکی و سلامت',
    psychology: 'روان‌شناسی', social: 'علوم اجتماعی و ارتباطات', humanities: 'علوم انسانی',
    natural: 'علوم پایه', art: 'هنر و موسیقی', teaching: 'تربیت معلم', agriculture: 'کشاورزی و منابع طبیعی'
  };
  var TYPE_FA = {
    'Universität': 'دانشگاه دولتی',
    'Fachhochschule': 'دانشگاه علوم کاربردی (FH)',
    'Privatuniversität': 'دانشگاه خصوصی',
    'Privathochschule': 'مؤسسهٔ عالی خصوصی',
    'Pädagogische Hochschule': 'دانشگاه تربیت معلم',
    '': 'نامشخص'
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var money = function (v) { return v == null ? '—' : fa(Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')) + ' €'; };

  /* ---------- dates & deadline warning ---------- */
  function firstIso(dl) {
    if (!dl) return null;
    var m = String(dl).match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function daysLeft(d) {
    var t = new Date();
    t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 86400000);
  }
  function deadlineInfo(dl) {
    var d = firstIso(dl);
    if (!d) return null;
    var n = daysLeft(d);
    var cls = n < 0 ? 'past' : n <= 14 ? 'hot' : n <= 45 ? 'soon' : 'calm';
    var label = n < 0 ? 'مهلت گذشت (' + fa(Math.abs(n)) + ' روز)' : n === 0 ? 'مهلت امروز' : fa(n) + ' روز مانده';
    return { days: n, cls: cls, label: label, iso: String(dl) };
  }
  function nearestDeadline(results) {
    var best = null;
    (results || []).forEach(function (r) {
      var i = deadlineInfo(r.deadline);
      if (!i || i.days < 0) return;
      if (!best || i.days < best.days) best = i;
    });
    return best;
  }

  /* ---------- file downloads ---------- */
  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function csvText(rows) {
    return rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
  }

  /* ---------- minimal XLSX writer (no dependency) ---------- */
  var CRC_TABLE = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function colName(i) {
    var s = '';
    i += 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function sheetXml(rows) {
    var out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'];
    rows.forEach(function (row, ri) {
      out.push('<row r="' + (ri + 1) + '">');
      row.forEach(function (cell, ci) {
        var ref = colName(ci) + (ri + 1);
        var v = cell == null ? '' : String(cell);
        var num = v !== '' && /^-?\d+(\.\d+)?$/.test(v);
        out.push(num
          ? '<c r="' + ref + '"' + (ri === 0 ? ' s="1"' : '') + '><v>' + v + '</v></c>'
          : '<c r="' + ref + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>');
      });
      out.push('</row>');
    });
    out.push('</sheetData></worksheet>');
    return out.join('');
  }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, now = new Date();
    var time = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
    var date = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      var crc = crc32(data);
      var head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
      head.setUint16(8, 0, true); head.setUint16(10, time, true); head.setUint16(12, date, true);
      head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true);
      head.setUint16(26, name.length, true); head.setUint16(28, 0, true);
      parts.push(new Uint8Array(head.buffer), name, data);
      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true); cd.setUint16(12, time, true); cd.setUint16(14, date, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
      cd.setUint16(28, name.length, true); cd.setUint16(30, 0, true); cd.setUint16(32, 0, true);
      cd.setUint16(34, 0, true); cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (n, p) { return n + p.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xlsxBlob(rows, sheetName) {
    var name = xmlEsc(sheetName || 'Sheet1').slice(0, 28);
    return zipStore([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + name + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      { name: 'xl/worksheets/sheet1.xml', data: sheetXml(rows) }
    ]);
  }

  /* ---------- print / PDF sheet ---------- */
  var PRINT_CSS = [
    '@page{size:A4;margin:12mm 10mm}',
    '*{box-sizing:border-box}',
    'html,body{margin:0;padding:0;background:#fff;color:#0b2933;font-family:"Vazirmatn",Tahoma,Arial,sans-serif;font-size:10.5px;line-height:1.7;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.p-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:2px solid #0b2933;padding-bottom:7px;margin-bottom:10px}',
    '.p-brand b{display:block;font-size:13px}',
    '.p-brand span{font-size:9px;color:#5d7783}',
    '.p-title{text-align:left}',
    '.p-title h1{margin:0;font-size:15px}',
    '.p-title span{font-size:9.5px;color:#5d7783;display:block}',
    'h2{font-size:11.5px;margin:12px 0 4px;color:#123a47}',
    'table{width:100%;border-collapse:collapse;margin:4px 0 8px;font-size:9.5px;table-layout:fixed}',
    'th,td{border:1px solid #d7e2e8;padding:3px 4px;text-align:right;vertical-align:top;word-break:break-word;overflow-wrap:anywhere}',
    'thead th{background:#eef4f7;font-weight:700;font-size:9px}',
    'thead{display:table-header-group}',
    'tr{page-break-inside:avoid}',
    'tbody tr:nth-child(even) td{background:#fafcfd}',
    '.p-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:8px}',
    '.p-grid>div{border:1px solid #d7e2e8;border-radius:5px;padding:3px 6px}',
    '.p-grid span{display:block;font-size:8.5px;color:#708b96}',
    '.p-grid b{font-size:10px;font-weight:600}',
    '.p-ck{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 14px}',
    '.p-ckg{page-break-inside:avoid}',
    '.p-ckg>b{display:block;font-size:10px;color:#123a47;margin-bottom:2px}',
    '.p-ckrow{display:block;font-size:9.5px;color:#33505c}',
    '.bx{display:inline-block;width:8.5px;height:8.5px;border:1px solid #8aa0aa;border-radius:2px;margin-left:5px;position:relative}',
    '.bx.on{background:#0f8a5f;border-color:#0f8a5f}',
    '.bx.on::after{content:"";position:absolute;left:2px;top:0;width:4px;height:6px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}',
    '.p-url{font-size:8px;direction:ltr;text-align:left;word-break:break-all;display:block;color:#0b6fa4}',
    '.p-src{font-size:8px;color:#708b96;display:block}'
    ,'.p-nw{white-space:nowrap}',
    '.p-note{font-size:9px;color:#6b828c;margin:4px 0}',
    '.p-badge{display:inline-block;border:1px solid #cfe8db;background:#eef8f3;color:#0f6b4a;border-radius:999px;padding:1px 7px;font-size:9px;font-weight:700}',
    '.p-foot{border-top:1px solid #d7e2e8;margin-top:10px;padding-top:5px;font-size:8.5px;color:#708b96;line-height:1.8}'
  ].join('\n');

  function langFa(v) {
    return (v || '').split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join(' / ') || 'نامشخص';
  }
  function pBox(on) { return '<span class="bx' + (on ? ' on' : '') + '"></span>'; }
  function sheetTable(head, rows, cols) {
    var cg = cols ? '<colgroup>' + cols.map(function (w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup>' : '';
    return '<table>' + cg + '<thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c) { return '<td>' + (c && c.html ? c.html : esc(c)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }
  function sheetGrid(rows) {
    return '<div class="p-grid">' + rows.map(function (x) {
      return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>';
    }).join('') + '</div>';
  }
  function sheetDoc(title, sub, body) {
    var host = location.origin;
    return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
      '<style>@font-face{font-family:"Vazirmatn";src:url("' + host + '/assets/fonts/iranyekan/iranyekan-400.woff2") format("woff2");font-weight:100 900;font-display:block}' + PRINT_CSS + '</style></head><body>' +
      '<div class="p-head"><div class="p-brand"><b>اتریش‌نشین · Otrish</b><span>پذیرش تحصیلی اتریش — otrish-iran.ir</span></div>' +
      '<div class="p-title"><h1>' + esc(title) + '</h1><span>' + esc(sub) + '</span></div></div>' + body +
      '<div class="p-foot"><b>راهنمای تصمیم، نه تضمین پذیرش.</b> شرایط و ددلاین هر رشته را از صفحهٔ رسمی همان رشته بگیرید. دادهٔ بانک: Studienwahl.at (وزارت علوم اتریش)' +
      (DATA.meta && DATA.meta.crawledAt ? ' — استخراج ' + esc(DATA.meta.crawledAt) : '') +
      ' · تاریخ چاپ: ' + fa(new Date().toLocaleDateString('fa-IR')) + '</div></body></html>';
  }

  function filePrintHtml(f) {
    var rows = filePrograms(f);
    var prof = [
      ['نام متقاضی', f.name], ['کد پرونده', f.code],
      ['تماس', [f.email, f.phone].filter(Boolean).join(' · ') || '—'],
      ['مسیر تحصیلی', (DEGREE_FA[f.level] || '—') + ' → ' + (DEGREE_FA[f.target] || '—')],
      ['رشتهٔ تحصیلی', FIELDS_FA[f.field] || f.field || '—'], ['معدل', fa(f.gpa) + ' از ۲۰'],
      ['زبان', 'آلمانی ' + fa(f.de) + ' · انگلیسی ' + fa(f.en)], ['بودجهٔ سالانه', money(f.budget)],
      ['شهر و نوع دانشگاه', [f.city, TYPE_FA[f.utype] || f.utype].filter(Boolean).join(' · ') || '—'],
      ['وضعیت پیگیری', FOLLOW_FA[f.follow] || '—'],
      ['تاریخ ثبت', f.createdAt ? fa(new Date(f.createdAt).toLocaleDateString('fa-IR')) : '—'],
      ['وضعیت نهایی', f.finalAt ? 'نهایی شد — ' + fa(new Date(f.finalAt).toLocaleDateString('fa-IR')) : 'نهایی نشده']
    ];
    var body = sheetGrid(prof);
    body += '<h2>رشته‌های پیشنهادی و مهلت‌ها</h2>' + sheetTable(
      ['رشته', 'دانشگاه', 'امتیاز', 'ددلاین', 'مانده', 'اپلای'],
      rows.map(function (r) {
        var link = applyUrl(r.univ, r.url);
        var host = '';
        try { host = link ? new URL(link).hostname.replace(/^www\./, '') : ''; } catch (e) { host = ''; }
        var dl = (r.deadline ? dateFa(r.deadline) : 'نامشخص') +
          (r.source && r.source !== '—' ? '<span class="p-src">منبع: ' + esc(r.source) + '</span>' : '');
        return [r.name + (r.level ? ' (' + r.level + ')' : ''), r.univ,
          { html: '<span class="p-nw">' + fa(r.score) + '٪</span>' }, { html: dl },
          { html: '<span class="p-nw">' + (r.info ? (r.info.days < 0 ? 'گذشته' : fa(r.info.days) + ' روز') : '—') + '</span>' },
          { html: link ? '<a class="p-url" href="' + esc(link) + '">' + esc(host || 'لینک اپلای') + '</a>' : '—' }];
      }), ['26', '22', '8', '18', '11', '15']);
    var done = f.checklist || [];
    var items = checkItems();
    body += '<h2>چک‌لیست پرونده — ' + fa(done.length) + ' از ' + fa(items.length) + ' مورد</h2><div class="p-ck">' +
      D.checklist.map(function (g, gi) {
        return '<div class="p-ckg"><b>' + esc(g.g) + '</b>' + g.items.map(function (it, ii) {
          return '<span class="p-ckrow">' + pBox(done.indexOf('c' + gi + '-' + ii) >= 0) + esc(it) + '</span>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    if (f.check && f.check.at) {
      body += '<p class="p-note">آخرین بررسی خودکار: ' + fa(new Date(f.check.at).toLocaleDateString('fa-IR')) +
        (f.check.overdue ? ' · ' + fa(f.check.overdue) + ' مهلت گذشته' : '') +
        (f.check.nearest != null ? ' · نزدیک‌ترین مهلت ' + fa(f.check.nearest) + ' روز' : '') + '</p>';
    }
    if (f.note) body += '<p class="p-note">یادداشت کارشناس: ' + esc(f.note) + '</p>';
    return sheetDoc('پروندهٔ پذیرش تحصیلی', f.code + (f.finalAt ? ' · نهایی‌شده' : ''), body);
  }

  function resultPrintHtml(res, a) {
    var counts = { yes: 0, cond: 0, no: 0 };
    res.forEach(function (r) { counts[r.status]++; });
    var cap = 60, shown = res.slice(0, cap);
    var body = sheetGrid([
      ['آخرین مدرک', DEGREE_FA[a.level] || '—'], ['رشتهٔ تحصیلی', FIELDS_FA[a.field] || a.field || '—'],
      ['مقطع هدف', DEGREE_FA[a.target] || '—'], ['معدل', fa(a.gpa) + ' از ۲۰'],
      ['زبان آلمانی', fa(a.de)], ['زبان انگلیسی', fa(a.en)],
      ['بودجهٔ سالانه', money(a.budget)], ['شهر ترجیحی', a.city || 'فرقی ندارد'],
      ['نوع دانشگاه', TYPE_FA[a.utype] || 'همه']
    ]);
    body += '<p class="p-note">' + fa(res.length) + ' رشتهٔ مرتبط: ' + fa(counts.yes) + ' قابل اقدام · ' +
      fa(counts.cond) + ' نیازمند بررسی · ' + fa(counts.no) + ' رد شرایط. فهرست بر اساس امتیاز مرتب شده است.</p>';
    body += sheetTable(['رشته', 'دانشگاه و شهر', 'مقطع', 'امتیاز', 'وضعیت', 'مانع اصلی'],
      shown.map(function (r) {
        return [r.p[1], r.u.name + ' · ' + r.p[3], DEGREE_FA[r.p[4]] || r.p[4], fa(r.score) + '٪',
          { yes: 'قابل اقدام', cond: 'نیازمند بررسی', no: 'رد شرایط' }[r.status], r.hard.join(' · ') || '—'];
      }), ['30', '24', '9', '8', '12', '17']);
    if (res.length > cap) body += '<p class="p-note">' + fa(cap) + ' رشته از ' + fa(res.length) + ' در این نسخه آمده؛ فهرست کامل را از خروجی CSV بگیرید.</p>';
    return sheetDoc('گزارش ارزیابی پذیرش', fa(res.length) + ' رشتهٔ مرتبط', body);
  }

  function bankPrintHtml() {
    var list = bankList();
    var cap = 500, shown = list.slice(0, cap);
    var filters = [];
    if (bankState.q) filters.push('جست‌وجو: ' + bankState.q);
    if (bankState.degree) filters.push('مقطع: ' + (DEGREE_FA[bankState.degree] || bankState.degree));
    if (bankState.type) filters.push('نوع: ' + (TYPE_FA[bankState.type] || bankState.type));
    if (bankState.lang) filters.push('زبان: ' + (LANG_FA[bankState.lang] || bankState.lang));
    var body = '<p class="p-note">' + fa(list.length) + ' رشته · ' + (filters.length ? esc(filters.join(' · ')) : 'همهٔ رشته‌ها و مؤسسه‌ها') + '</p>';
    body += sheetTable(['دانشگاه', 'شهر', 'رشته', 'مقطع', 'زبان', 'شهریهٔ ترم', 'سطح زبان', 'ددلاین'],
      shown.map(function (p) {
        var u = U[p[2]];
        return [u.name, p[3], p[1], DEGREE_FA[p[4]] || p[4], langFa(p[6]), p[7] == null ? 'نامشخص' : money(p[7]),
          p[12] || 'نامشخص', p[14] ? dateFa(p[14]) : 'نامشخص'];
      }), ['19', '7', '23', '9', '8', '9', '9', '16']);
    if (list.length > cap) body += '<p class="p-note">' + fa(cap) + ' رشته از ' + fa(list.length) + ' در این نسخه آمده؛ برای فهرست کامل فیلتر را باریک‌تر کنید یا اکسل بگیرید.</p>';
    return sheetDoc('بانک رشته‌های اتریش', fa(list.length) + ' رشته', body);
  }

  var sheetFrame = null, sheetUrl = '';
  function pdfHint(msg) {
    var t = document.getElementById('adm-pdf-hint');
    if (!t) {
      t = document.createElement('div');
      t.id = 'adm-pdf-hint';
      t.className = 'adm-pdf-hint';
      wrap.appendChild(t);
    }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(pdfHint.timer);
    pdfHint.timer = setTimeout(function () { t.hidden = true; }, 9000);
  }
  function printSheet(html) {
    if (sheetFrame) { sheetFrame.remove(); sheetFrame = null; }
    if (sheetUrl) { URL.revokeObjectURL(sheetUrl); sheetUrl = ''; }
    sheetUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    var frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;top:0;left:-10000px;width:720px;height:1000px;border:0;opacity:0;pointer-events:none';
    frame.onload = function () {
      pdfHint('پنجرهٔ چاپ باز شد. در بخش «مقصد» گزینهٔ «ذخیره به PDF» را انتخاب کنید.');
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (e) {
        window.open(sheetUrl, '_blank');
        pdfHint('فایل چاپ در تب تازه باز شد؛ از آنجا چاپ یا ذخیره کنید.');
      }
    };
    frame.src = sheetUrl;
    document.body.appendChild(frame);
    sheetFrame = frame;
  }

  /* ---------- shell ---------- */
  var tabBtn = document.createElement('button');
  tabBtn.type = 'button';
  tabBtn.className = 'adm-tab-btn';
  tabBtn.innerHTML = 'پذیرش تحصیلی <span>جدید</span>';
  var tabs = $('.admin-tabs');
  tabs.appendChild(tabBtn);

  var wrap = document.createElement('section');
  wrap.id = 'admission-panel';
  wrap.className = 'adm is-dash';
  wrap.hidden = true;
  wrap.innerHTML = [
    '<div class="adm-head">',
    '  <div><span class="adm-kicker">OTRISH AI ADMISSION</span><h2>ارزیابی هوشمند پذیرش تحصیلی اتریش</h2>',
    '  <p>بانک رسمی رشته‌های اتریش + موتور تطبیق. داده از Studienwahl.at (وزارت علوم اتریش) گرفته شده است.</p></div>',
    '  <div class="adm-head__stats" id="adm-stats"></div>',
    '</div>',
    '<div class="adm-switch" role="tablist">',
    '  <button type="button" class="is-active" data-adm-view="dashboard">داشبورد</button>',
    '  <button type="button" data-adm-view="match">ارزیابی متقاضی</button>',
    '  <button type="button" data-adm-view="bank">بانک دانشگاه‌ها و رشته‌ها</button>',
    '  <button type="button" data-adm-view="files">پرونده‌های ذخیره‌شده</button>',
    '  <button type="button" data-adm-view="guide">راهنمای مؤسسه‌ها</button>',
    '  <button type="button" data-adm-view="docs">مدارک و چک‌لیست</button>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="dashboard">',
    '  <div class="oadm" id="oadm-root"><div class="adm-empty" style="grid-column:1/-1">در حال آماده‌سازی داشبورد…</div></div>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="match" hidden>',
    '  <form class="adm-form" id="adm-form">',
    '    <div class="adm-form__grid">',
    '      <label><span>آخرین مدرک</span><select name="level"><option value="diploma">دیپلم</option><option value="bachelor" selected>کارشناسی</option><option value="master">کارشناسی ارشد</option><option value="phd">دکتری</option></select></label>',
    '      <label><span>رشتهٔ تحصیلی</span><select name="field"></select></label>',
    '      <label><span>مقطع هدف</span><select name="target"><option value="bachelor">کارشناسی</option><option value="master" selected>کارشناسی ارشد</option><option value="phd">دکتری</option></select></label>',
    '      <label><span>معدل (از ۲۰)</span><input name="gpa" type="number" min="0" max="20" step="0.1" value="15" dir="ltr"></label>',
    '      <label><span>زبان آلمانی</span><select name="de"><option value="0">ندارد</option><option value="1">A1</option><option value="2">A2</option><option value="3" selected>B1</option><option value="4">B2</option><option value="5">C1</option><option value="6">C2</option></select></label>',
    '      <label><span>زبان انگلیسی</span><select name="en"><option value="0">ندارد</option><option value="1">A1</option><option value="2">A2</option><option value="3">B1</option><option value="4" selected>B2</option><option value="5">C1 / IELTS 7</option><option value="6">C2</option></select></label>',
    '      <label><span>بودجهٔ سالانه (یورو)</span><input name="budget" type="number" min="0" step="500" value="12000" dir="ltr"></label>',
    '      <label><span>شهر ترجیحی</span><select name="city"><option value="">فرقی ندارد</option></select></label>',
    '      <label><span>نوع دانشگاه</span><select name="utype"><option value="">همه</option></select></label>',
    '    </div>',
    '    <div class="adm-form__foot">',
    '      <button class="btn" type="submit">اجرای ارزیابی</button>',
    '      <button class="btn btn--ghost" type="button" id="adm-export" disabled>خروجی CSV نتایج</button>',
    '      <button class="btn btn--ghost" type="button" id="adm-export-pdf" disabled>خروجی PDF نتایج</button>',
    '      <span class="adm-hint" id="adm-form-note">ارزیابی روی ۲٫۵۱۵ رشتهٔ رسمی انجام می‌شود.</span>',
    '    </div>',
    '  </form>',
    '  <div id="adm-results"></div>',
    '  <div class="adm-save" id="adm-save">',
    '    <h3>ذخیرهٔ پروندهٔ متقاضی</h3>',
    '    <p class="adm-save__hint">فرم را پر کنید تا این متقاضی و نتیجهٔ ارزیابی در پنل ذخیره شود.</p>',
    '    <div class="adm-form__grid">',
    '      <label><span>نام و نام خانوادگی *</span><input name="name" type="text" maxlength="120" required></label>',
    '      <label><span>ایمیل</span><input name="email" type="email" maxlength="160" dir="ltr"></label>',
    '      <label><span>تلفن / واتس‌اپ</span><input name="phone" type="tel" maxlength="40" dir="ltr"></label>',
    '      <label><span>یادداشت کارشناس</span><input name="note" type="text" maxlength="300"></label>',
    '    </div>',
    '    <div class="adm-form__foot">',
    '      <button class="btn" type="button" id="adm-save-btn" disabled>ذخیرهٔ پرونده</button>',
    '      <span class="adm-hint" id="adm-save-msg">اول ارزیابی را اجرا کنید.</span>',
    '    </div>',
    '  </div>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="bank" hidden>',
    '  <div class="adm-bank-bar">',
    '    <input id="adm-bank-q" type="search" placeholder="جست‌وجوی رشته، دانشگاه یا شهر…">',
    '    <select id="adm-bank-degree"><option value="">همهٔ مقاطع</option><option value="bachelor">کارشناسی</option><option value="master">کارشناسی ارشد</option><option value="phd">دکتری</option><option value="diploma">دیپلوم</option></select>',
    '    <select id="adm-bank-type"><option value="">همهٔ انواع دانشگاه</option></select>',
    '    <select id="adm-bank-lang"><option value="">همهٔ زبان‌ها</option><option value="de">آلمانی</option><option value="en">انگلیسی</option></select>',
    '    <button class="btn btn--ghost" type="button" id="adm-bank-xlsx">خروجی اکسل بانک پذیرش</button>',
    '    <button class="btn btn--ghost" type="button" id="adm-bank-pdf">خروجی PDF بانک</button>',
    '    <span class="adm-bank-count" id="adm-bank-count"></span>',
    '  </div>',
    '  <div id="adm-bank-list" class="adm-bank"></div>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="files" hidden>',
    '  <div class="adm-trackbar" id="adm-trackbar"></div>',
    '  <div class="adm-trackbar" id="adm-subtrack" style="display:none"></div>',
    '  <div class="adm-bank-bar">',
    '    <button class="btn btn--ghost" type="button" id="adm-files-back" data-adm-view="dashboard">بازگشت به داشبورد</button>',
    '    <input id="adm-files-q" type="search" placeholder="جست‌وجوی نام، ایمیل یا کد پرونده…">',
    '    <button class="btn btn--ghost" type="button" id="adm-files-reload">به‌روزرسانی</button>',
    '    <button class="btn btn--ghost" type="button" id="adm-files-csv" disabled>خروجی CSV پرونده‌ها</button>',
    '    <span class="adm-bank-count" id="adm-files-count"></span>',
    '  </div>',
    '  <div class="adm-bank-bar adm-filterbar">',
    '    <select id="adm-files-path" aria-label="فیلتر مسیر" data-all="همهٔ مسیرها"></select>',
    '    <select id="adm-files-target" aria-label="فیلتر مقطع هدف" data-all="همهٔ مقاطع هدف"></select>',
    '    <select id="adm-files-field" aria-label="فیلتر رشته" data-all="همهٔ رشته‌ها"></select>',
    '    <select id="adm-files-follow" aria-label="فیلتر وضعیت" data-all="همهٔ وضعیت‌ها"></select>',
    '    <select id="adm-files-group" aria-label="دسته‌بندی">',
    '      <option value="none">بدون دسته‌بندی</option>',
    '      <option value="path">دسته‌بندی: مسیر</option>',
    '      <option value="target">دسته‌بندی: مقطع هدف</option>',
    '      <option value="field">دسته‌بندی: رشته</option>',
    '      <option value="follow">دسته‌بندی: وضعیت پیگیری</option>',
    '    </select>',
    '    <select id="adm-files-sort" aria-label="ترتیب نمایش">',
    '      <option value="newest">ترتیب: جدیدترین</option>',
    '      <option value="oldest">ترتیب: قدیمی‌ترین</option>',
    '      <option value="name">ترتیب: نام (الف تا ی)</option>',
    '      <option value="gpa">ترتیب: معدل (بیشترین)</option>',
    '      <option value="score">ترتیب: بهترین امتیاز رشته</option>',
    '      <option value="matches">ترتیب: تعداد رشتهٔ منطبق</option>',
    '      <option value="deadline">ترتیب: مهلت نزدیک‌ترین</option>',
    '    </select>',
    '    <button class="btn btn--ghost" type="button" id="adm-files-clear">پاک کردن فیلترها</button>',
    '  </div>',
    '  <div id="adm-files-warn" class="adm-warnbar" hidden></div>',
    '  <div id="adm-files-list" class="adm-bank"></div>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="guide" hidden>',
    '  <div id="adm-guide-big"></div>',
    '  <div id="adm-guide-general" class="adm-guide-general"></div>',
    '  <div class="adm-bank-bar adm-guide-bar">',
    '    <input id="adm-guide-q" type="search" placeholder="جست‌وجوی دانشگاه، شهر یا رشته…">',
    '    <button type="button" class="adm-chip is-active" data-adm-group="">همه</button>',
    '    <button type="button" class="adm-chip" data-adm-group="public">دانشگاه دولتی</button>',
    '    <button type="button" class="adm-chip" data-adm-group="fh">علوم کاربردی (FH)</button>',
    '    <button type="button" class="adm-chip" data-adm-group="private">خصوصی</button>',
    '    <span class="adm-bank-count" id="adm-guide-count"></span>',
    '  </div>',
    '  <div id="adm-guide-list" class="adm-guide"></div>',
    '</div>',
    '<div class="adm-view" data-adm-view-panel="docs" hidden>',
    '  <div id="adm-docs"></div>',
    '</div>',
    '<p class="adm-note">این ابزار «راهنمای تصمیم» است، نه تضمین پذیرش. شرایط دقیق هر رشته (سطح زبان، پیش‌نیاز درسی، ددلاین) را باید از صفحهٔ رسمی همان رشته گرفت. منابع: Studienwahl.at؛ آخرین استخراج: ' + esc(DATA.meta.crawledAt) + '</p>'
  ].join('\n');
  var panelHost = $('#panel');
  panelHost.parentNode.insertBefore(wrap, panelHost.nextSibling);
  setTimeout(loadFileView, 0);

  /* ---------- stats ---------- */
  var byType = {};
  U.forEach(function (u) { byType[u.type] = (byType[u.type] || 0) + 1; });
  $('#adm-stats').innerHTML = [
    ['رشتهٔ ثبت‌شده', P.length],
    ['مؤسسهٔ آموزش عالی', U.length],
    ['دانشگاه دولتی', byType['Universität'] || 0],
    ['دانشگاه علوم کاربردی', byType['Fachhochschule'] || 0],
    ['دانشگاه خصوصی', (byType['Privatuniversität'] || 0) + (byType['Privathochschule'] || 0)]
  ].map(function (r) { return '<div><b>' + fa(r[1].toLocaleString('en-US')) + '</b><span>' + r[0] + '</span></div>'; }).join('');

  /* ---------- fill selects ---------- */
  var fieldSel = $('#adm-form [name=field]');
  [['computer', 'کامپیوتر و فناوری اطلاعات'], ['engineering', 'مهندسی'], ['architecture', 'معماری و شهرسازی'], ['economics', 'اقتصاد و مدیریت'], ['business', 'بازرگانی و گردشگری'], ['law', 'حقوق'], ['medicine', 'پزشکی و سلامت'], ['psychology', 'روان‌شناسی'], ['social', 'علوم اجتماعی و ارتباطات'], ['humanities', 'علوم انسانی'], ['natural', 'علوم پایه'], ['art', 'هنر و موسیقی'], ['teaching', 'تربیت معلم'], ['agriculture', 'کشاورزی و منابع طبیعی']].forEach(function (f) {
    var o = document.createElement('option'); o.value = f[0]; o.textContent = f[1]; fieldSel.appendChild(o);
  });
  var citySel = $('#adm-form [name=city]');
  Array.from(new Set(U.map(function (u) { return u.city; }))).filter(Boolean).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; citySel.appendChild(o);
  });
  var typeSel = $('#adm-form [name=utype]');
  var bankType = $('#adm-bank-type');
  Object.keys(byType).sort().forEach(function (t) {
    var o = document.createElement('option'); o.value = t; o.textContent = TYPE_FA[t] || t; typeSel.appendChild(o);
    var o2 = o.cloneNode(true); bankType.appendChild(o2);
  });

  /* ---------- show/hide ---------- */
  function showAdm(on) {
    wrap.hidden = !on;
    panelHost.hidden = on;
    if (on) tabBtn.classList.add('is-active'); else tabBtn.classList.remove('is-active');
    if (on) loadFiles(false).then(renderDash);
  }
  tabBtn.addEventListener('click', function () {
    var on = wrap.hidden;
    showAdm(on);
    $$inactive();
    if (on) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function $$inactive() {
    $$('[data-admin-tab]').forEach(function (b) { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-admin-tab]');
    if (t && !wrap.hidden) showAdm(false);
  }, true);
  wrap.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-adm-view]');
    if (!b || !wrap.contains(b)) return;
    setAdmView(b.getAttribute('data-adm-view'));
  });

  function setAdmView(name) {
    wrap.querySelectorAll('[data-adm-view]').forEach(function (x) {
      var on = x.getAttribute('data-adm-view') === name;
      x.classList.toggle('is-active', on);
    });
    wrap.querySelectorAll('[data-adm-view-panel]').forEach(function (v) {
      v.hidden = v.getAttribute('data-adm-view-panel') !== name;
    });
    wrap.classList.toggle('is-dash', name === 'dashboard');
    if (name === 'files') loadFiles(false);
    if (name === 'dashboard') { renderDash(); loadFiles(false).then(renderDash); }
    if (name === 'guide') renderGuide();
    if (name === 'docs') renderDocs();
  }

  /* ---------- ورود سریع از فرم ارزیابی تحصیلی ---------- */
  var jumpRequest = '';
  try { jumpRequest = (new URLSearchParams(location.search)).get('adm') || ''; } catch (e) { jumpRequest = ''; }

  var REQ_FIELD_TERMS = {
    computer: ['کامپیوتر', 'نرم افزار', 'نرم‌افزار', 'فناوری اطلاعات', 'برنامه نویسی', 'برنامه‌نویسی', 'هوش مصنوعی', 'امنیت', 'شبکه', 'داده', 'it'],
    engineering: ['مهندسی', 'مکانیک', 'برق', 'الکترونیک', 'عمران', 'مواد', 'صنایع', 'هوافضا', 'معدن', 'انرژی'],
    architecture: ['معماری', 'شهرسازی', 'طراحی شهری'],
    economics: ['اقتصاد', 'مدیریت', 'حسابداری', 'مالی', 'mba'],
    business: ['بازرگانی', 'گردشگری', 'هتلداری', 'تجارت', 'کارآفرینی'],
    law: ['حقوق', 'وکالت', 'قانون'],
    medicine: ['پزشکی', 'پزشک', 'پرستاری', 'داروسازی', 'دندان', 'سلامت', 'توانبخشی', 'مامایی'],
    psychology: ['روانشناسی', 'روان‌شناسی', 'مشاوره'],
    social: ['علوم اجتماعی', 'جامعه شناسی', 'جامعه‌شناسی', 'ارتباطات', 'رسانه', 'علوم سیاسی', 'روابط بین الملل'],
    humanities: ['ادبیات', 'تاریخ', 'فلسفه', 'زبان', 'مترجمی', 'الهیات', 'انسان شناسی', 'باستان'],
    natural: ['فیزیک', 'شیمی', 'ریاضی', 'زیست', 'زمین شناسی', 'زمین‌شناسی', 'آمار', 'علوم پایه', 'محیط زیست'],
    art: ['هنر', 'موسیقی', 'گرافیک', 'طراحی', 'سینما', 'تئاتر', 'عکاسی', 'نقاشی', 'مجسمه'],
    teaching: ['تربیت معلم', 'آموزش', 'تعلیم'],
    agriculture: ['کشاورزی', 'منابع طبیعی', 'جنگل', 'دام', 'باغبانی', 'صنایع غذایی']
  };
  function reqNorm(v) {
    return String(v == null ? '' : v).toLowerCase()
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ')
      .replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
  }
  function reqFieldKey(text) {
    var t = reqNorm(text);
    if (!t) return '';
    var keys = Object.keys(REQ_FIELD_TERMS);
    for (var i = 0; i < keys.length; i++) {
      if (REQ_FIELD_TERMS[keys[i]].some(function (term) { return t.indexOf(reqNorm(term)) >= 0; })) return keys[i];
    }
    return '';
  }
  function prefillFromRequest(src) {
    var form = $('#adm-form');
    if (!form) return;
    var els = form.elements;
    var level = { diploma: 'diploma', vocational: 'diploma', bachelor: 'bachelor', master: 'master', phd: 'phd', none: 'diploma' }[src.education] || 'bachelor';
    if (els.level) els.level.value = level;
    if (els.target) els.target.value = /master|ارشد/i.test(src.studyLevel || '') ? 'master' : /phd|دکتر/i.test(src.studyLevel || '') ? 'phd' : 'bachelor';
    var fk = reqFieldKey(src.studyField || '');
    if (fk && els.field) els.field.value = fk;
    if (src.gpa && els.gpa) els.gpa.value = String(Number(String(src.gpa).replace(/[^\d.]/g, '')) || '');
    if (els.de) els.de.value = String({ none: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 }[src.german] || 0);
    if (els.en) els.en.value = String({ none: 0, A2: 2, B1: 3, B2: 4, C1: 5, test: 5 }[src.english] || 0);
    if (els.budget) els.budget.value = String({ 1: 4000, 2: 9000, 3: 20000, 4: 32000 }[src.funds] || 12000);
    var city = { 'وین': 'Wien', 'گراتس': 'Graz', 'لینتس': 'Linz', 'سالزبورگ': 'Salzburg', 'اینسبروک': 'Innsbruck' }[String(src.city || '').split(' ')[0]] || '';
    if (city && els.city) els.city.value = city;
    setAdmView('match');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    var nameInput = $('#adm-save [name=name]');
    var emailInput = $('#adm-save [name=email]');
    var phoneInput = $('#adm-save [name=phone]');
    var noteInput = $('#adm-save [name=note]');
    if (nameInput) nameInput.value = src.name || '';
    if (emailInput) emailInput.value = src.email || '';
    if (phoneInput) phoneInput.value = src.phone || '';
    if (noteInput) noteInput.value = 'از فرم ارزیابی ' + (src.requestCode || '');
    var note = $('#adm-form-note');
    if (note) note.textContent = 'فرم ارزیابی ' + (src.requestCode || '') + ' بارگذاری شد؛ نتیجه خودکار محاسبه شد.';
    try { wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) {}
  }
  function jumpToRequest() {
    if (!jumpRequest) return;
    showAdm(true);
    setAdmView('files');
    loadFiles(true).then(function () {
      var tag = '[فرم ' + jumpRequest.toUpperCase() + ']';
      var hit = filesCache.filter(function (f) { return String(f.note || '').toUpperCase().indexOf(tag) >= 0; })[0];
      if (hit) {
        openFile = hit.code;
        renderFiles();
        try { wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) {}
        return true;
      }
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem('otrish_adm_from_request') || 'null'); } catch (err) {}
      if (saved && saved.requestCode === jumpRequest) { prefillFromRequest(saved); return true; }
      return false;
    });
  }
  if (jumpRequest) {
    var jumpTries = 0;
    var jumpTimer = setInterval(function () {
      jumpTries++;
      if (jumpTries > 60) { clearInterval(jumpTimer); return; }
      var panelView = document.getElementById('panel-view');
      if (!panelView || panelView.hidden) return;
      clearInterval(jumpTimer);
      jumpToRequest();
    }, 1500);
  }

  /* ---------- matching ---------- */
  var lastResults = [];

  function fieldScore(program, fieldKey) {
    var terms = K[fieldKey] || [];
    var name = norm(program[1]);
    var group = norm(program[5] || '');
    var cat = norm(program[9] || '');
    var hitName = terms.some(function (t) { return name.indexOf(t) >= 0; });
    var hitGroup = terms.some(function (t) { return group.indexOf(t) >= 0 || cat.indexOf(t) >= 0; });
    if (hitName) return 40;
    if (hitGroup) return 22;
    return 0;
  }

  function evaluate(a) {
    var target = a.target;
    var needLvl = { bachelor: 0, master: 1, phd: 2, diploma: 0 }[target];
    var myLvl = LEVELS[a.level];
    var out = [];
    P.forEach(function (p) {
      if (p[4] !== target) return;
      var u = U[p[2]];
      if (a.utype && u.type !== a.utype) return;
      var fScore = fieldScore(p, a.field);
      if (fScore === 0) return; // unrelated field: skip
      var reasons = [], hard = [], soft = [];
      var score = fScore;

      // degree level
      if (myLvl < needLvl) { hard.push('مدرک فعلی برای مقطع ' + DEGREE_FA[target] + ' کافی نیست'); }
      else { score += 20; }

      // language — official level from the university page when available
      var langs = (p[6] || '').split(',').filter(Boolean).sort().join(',');
      var req = CEFR[p[12]] || 0;
      var reqFa = p[12] ? p[12] : 'نامشخص';
      var langState = 'unknown';
      if (langs === 'de') {
        if (req && a.de >= req) { langState = 'ok'; }
        else if (req && a.de === req - 1) { langState = 'cond'; hard.push('سطح آلمانی شما یک پله کمتر از ' + reqFa + ' است که صفحهٔ رسمی رشته می‌خواهد'); }
        else if (req) { langState = 'fail'; hard.push('این رشته آلمانی با سطح ' + reqFa + ' است و سطح آلمانی شما کافی نیست'); }
        else if (a.de >= 4) { langState = 'ok'; }
        else if (a.de === 3) { langState = 'cond'; hard.push('سطح آلمانی B1 است؛ سطح رسمی این رشته در صفحهٔ دانشگاه ثبت نشده و بیشتر رشته‌های آلمانی B2/C1 می‌خواهند'); }
        else { langState = 'fail'; hard.push('این رشته آلمانی است و سطح آلمانی کافی نیست'); }
      } else if (langs === 'en') {
        if (req && a.en >= req) { langState = 'ok'; }
        else if (req && a.en === req - 1) { langState = 'cond'; hard.push('سطح انگلیسی شما یک پله کمتر از ' + reqFa + ' است که صفحهٔ رسمی رشته می‌خواهد'); }
        else if (req) { langState = 'fail'; hard.push('این رشته انگلیسی با سطح ' + reqFa + ' است و سطح انگلیسی شما کافی نیست'); }
        else if (a.en >= 4) { langState = 'ok'; }
        else if (a.en === 3) { langState = 'cond'; hard.push('سطح انگلیسی B1 است؛ سطح رسمی این رشته ثبت نشده و معمولاً B2 لازم است'); }
        else { langState = 'fail'; hard.push('این رشته انگلیسی است و سطح انگلیسی کافی نیست'); }
      } else if (langs === 'de,en') {
        var need = req || 4;
        if (a.de >= need || a.en >= need) { langState = 'ok'; }
        else if (a.de === need - 1 || a.en === need - 1) { langState = 'cond'; hard.push('سطح زبان برای این رشتهٔ دوزبانه یک پله کمتر از سطح لازم است'); }
        else { langState = 'fail'; hard.push('هیچ‌کدام از دو زبان به سطح لازم نمی‌رسد'); }
      } else {
        langState = 'unknown';
        soft.push('زبان تدریس در منبع ثبت نشده؛ از صفحهٔ رسمی رشته بپرسید');
      }
      if (langState === 'ok') score += 15; else if (langState === 'cond' || langState === 'unknown') score += 8;

      // deadline
      if (p[14]) {
        var dlEnd = p[14].split('..').pop();
        var dlMs = Date.parse(dlEnd + 'T23:59:59');
        if (dlMs && dlMs < Date.now()) soft.push('ددلاین ثبت‌شده (' + p[14] + ') گذشته است؛ تاریخ دورهٔ بعدی را از صفحهٔ رسمی بگیرید');
        else soft.push('ددلاین رسمی: ' + p[14] + ' (' + (SCOPE_FA[p[15]] || 'منبع رسمی') + ')');
      } else {
        soft.push('ددلاین در صفحهٔ رسمی پیدا نشد؛ باید دستی بررسی شود');
      }

      // gpa
      if (a.gpa >= 16) score += 10; else if (a.gpa >= 14) score += 8; else if (a.gpa >= 12) score += 5; else score += 2;

      // budget: tuition per semester * 2 <= budget
      var yearly = (p[7] || 0) * 2;
      if (!yearly) { score += 6; soft.push('شهریه در منبع ثبت نشده'); }
      else if (yearly <= a.budget) score += 10;
      else if (yearly <= a.budget * 1.5) { score += 5; soft.push('شهریهٔ سالانه حدود ' + money(yearly) + ' است و به سقف بودجه نزدیک می‌شود'); }
      else { soft.push('شهریهٔ سالانه حدود ' + money(yearly) + ' است و از بودجهٔ اعلام‌شده بیشتر است'); }

      // city
      if (a.city && p[3] === a.city) { score += 5; } else if (a.city) { soft.push('شهر: ' + p[3] + ' (نه شهر ترجیحی)'); }

      // admission flags
      if (p[11]) soft.push('این رشته آزمون ورودی یا فرآیند پذیرش ویژه دارد (' + ({ E: 'آزمون استعداد', A: 'فرآیند پذیرش', Z: 'آزمون تکمیلی' }[p[11][0]] || 'شرایط ویژه') + ')');

      var status = hard.length ? (langState === 'fail' || myLvl < needLvl ? 'no' : 'cond') : (langState === 'unknown' || p[11] ? 'cond' : 'yes');
      out.push({ p: p, u: u, score: Math.min(100, score), status: status, hard: hard, soft: soft });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    return out;
  }

  function renderResults(res, a) {
    if (!res.length) {
      $('#adm-results').innerHTML = '<div class="adm-empty">برای این ترکیب رشته‌ای پیدا نشد. رشتهٔ تحصیلی یا مقطع هدف را تغییر دهید.</div>';
      return;
    }
    var counts = { yes: 0, cond: 0, no: 0 };
    res.forEach(function (r) { counts[r.status]++; });
    var top = res.slice(0, 40);
    var html = ['<div class="adm-sum"><b>' + fa(res.length) + '</b> رشتهٔ مرتبط پیدا شد: <span class="adm-badge yes">' + fa(counts.yes) + ' قابل اقدام</span> <span class="adm-badge cond">' + fa(counts.cond) + ' نیازمند بررسی</span> <span class="adm-badge no">' + fa(counts.no) + ' رد شرایط</span> <em>۴۰ نتیجهٔ اول بر اساس امتیاز</em></div>'];
    top.forEach(function (r) {
      var p = r.p, u = r.u;
      html.push('<article class="adm-card ' + r.status + '">',
        '<div class="adm-card__top"><div><h3>' + esc(p[1]) + '</h3><p>' + esc(u.name) + ' · ' + esc(p[3]) + ' · ' + esc(TYPE_FA[u.type] || u.type) + '</p></div>',
        '<div class="adm-ring" style="--v:' + r.score + '"><b>' + fa(r.score) + '</b><span>٪</span></div></div>',
        '<div class="adm-tags"><span>' + (DEGREE_FA[p[4]] || p[4]) + '</span>',
        p[6] ? '<span>' + p[6].split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join(' / ') + '</span>' : '<span>زبان نامشخص</span>',
        '<span>' + esc(p[5] || '') + '</span>',
        '<span>شهریهٔ ترم: ' + money(p[7]) + '</span>',
        p[8] ? '<span>' + esc(p[8]) + '</span>' : '',
        '<span class="' + (p[12] ? 'adm-tag--ok' : 'adm-tag--warn') + '">سطح زبان رسمی: ' + esc(p[12] || 'نامشخص') + (p[13] ? ' (' + esc(p[13]) + ')' : '') + '</span>',
        '<span class="' + (p[14] ? 'adm-tag--ok' : 'adm-tag--warn') + '">ددلاین: ' + esc(p[14] || 'نامشخص') + '</span>',
        '</div>',
        (r.hard.length ? '<p class="adm-line no"><b>مانع:</b> ' + r.hard.map(esc).join(' · ') + '</p>' : ''),
        (r.soft.length ? '<p class="adm-line soft"><b>نکته:</b> ' + r.soft.map(esc).join(' · ') + '</p>' : ''),
        '<p class="adm-line ok"><b>وضعیت:</b> ' + ({ yes: 'شرایط اصلی در داده موجود است — می‌توانید اقدام کنید', cond: 'نیازمند بررسی کارشناس یا مدرک بیشتر', no: 'حداقل یک شرط اصلی احراز نشده' }[r.status]) + '</p>',
        '<a class="adm-link" href="' + esc(p[10]) + '" target="_blank" rel="noopener">صفحهٔ رسمی این رشته در Studienwahl</a>',
        (p[16] ? ' · <a class="adm-link" href="' + esc(p[16]) + '" target="_blank" rel="noopener">منبع سطح زبان و ددلاین (' + esc(SCOPE_FA[p[15]] || 'صفحهٔ رسمی') + ')</a>' : ''),
        (p[17] ? '<p class="adm-line src">متن منبع: ' + esc(p[17]) + '</p>' : ''),
        '</article>');
    });
    $('#adm-results').innerHTML = html.join('');
  }

  $('#adm-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    var a = {
      level: f.level.value, field: f.field.value, target: f.target.value,
      gpa: parseFloat(f.gpa.value) || 0, de: +f.de.value, en: +f.en.value,
      budget: parseFloat(f.budget.value) || 0, city: f.city.value, utype: f.utype.value
    };
    try { localStorage.setItem('otrish_admission_applicant', JSON.stringify(a)); } catch (err) {}
    lastResults = evaluate(a);
    currentApplicant = a;
    renderResults(lastResults, a);
    $('#adm-export').disabled = !lastResults.length;
    $('#adm-export-pdf').disabled = !lastResults.length;
    $('#adm-save-btn').disabled = !lastResults.length;
    $('#adm-save-msg').textContent = lastResults.length ? 'نتیجه آماده است؛ نام متقاضی را بنویسید و پرونده را ذخیره کنید.' : 'رشته‌ای پیدا نشد.';
    $('#adm-form-note').textContent = 'ارزیابی انجام شد: ' + fa(lastResults.length) + ' رشتهٔ مرتبط با رشتهٔ ' + fieldSel.options[fieldSel.selectedIndex].text + '.';
    $('#adm-results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  try {
    var saved = JSON.parse(localStorage.getItem('otrish_admission_applicant') || 'null');
    if (saved) {
      var f = $('#adm-form');
      ['level', 'field', 'target', 'gpa', 'de', 'en', 'budget', 'city', 'utype'].forEach(function (k) { if (saved[k] != null && f[k]) f[k].value = saved[k]; });
    }
  } catch (err) {}

  $('#adm-export').addEventListener('click', function () {
    var rows = [['رشته', 'دانشگاه', 'شهر', 'نوع دانشگاه', 'مقطع', 'زبان', 'شهریه ترم', 'امتیاز', 'وضعیت', 'مانع', 'لینک']];
    lastResults.forEach(function (r) {
      rows.push([r.p[1], r.u.name, r.p[3], TYPE_FA[r.u.type] || r.u.type, DEGREE_FA[r.p[4]] || r.p[4], (r.p[6] || '').split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join('/'), r.p[7] == null ? '' : r.p[7], r.score, r.status, r.hard.join(' | '), r.p[10]]);
    });
    var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'otrish-admission-report.csv'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  });

  $('#adm-export-pdf').addEventListener('click', function () {
    if (!lastResults.length || !currentApplicant) return;
    printSheet(resultPrintHtml(lastResults, currentApplicant));
  });

  /* ---------- save applicant file ---------- */
  var currentApplicant = null;
  var API = '/api/admin/admission-applicants';

  function api(path, opts) {
    return fetch(path, Object.assign({ credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }

  function resultRows(res) {
    return res.slice(0, 20).map(function (r) {
      return {
        name: r.p[1], univ: r.u.name, city: r.p[3],
        degree: DEGREE_FA[r.p[4]] || r.p[4],
        lang: (r.p[6] || '').split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join('/'),
        level: r.p[12] || '', deadline: r.p[14] || '',
        tuition: r.p[7], score: r.score, status: r.status, url: r.p[10]
      };
    });
  }

  $('#adm-save-btn').addEventListener('click', function () {
    if (!currentApplicant) return;
    var box = $('#adm-save');
    var name = box.querySelector('[name=name]').value.trim();
    var msg = $('#adm-save-msg');
    if (!name) { msg.textContent = 'نام متقاضی را بنویسید.'; return; }
    var btn = $('#adm-save-btn');
    btn.disabled = true;
    msg.textContent = 'در حال ذخیره…';
    api(API, {
      method: 'POST',
      body: JSON.stringify({
        name: name,
        email: box.querySelector('[name=email]').value.trim(),
        phone: box.querySelector('[name=phone]').value.trim(),
        note: box.querySelector('[name=note]').value.trim(),
        level: currentApplicant.level, field: currentApplicant.field, target: currentApplicant.target,
        gpa: currentApplicant.gpa, de: currentApplicant.de, en: currentApplicant.en,
        budget: currentApplicant.budget, city: currentApplicant.city, utype: currentApplicant.utype,
        results: resultRows(lastResults)
      })
    }).then(function (r) {
      if (r.ok && r.data.code) {
        msg.textContent = 'پرونده ذخیره شد. کد پرونده: ' + r.data.code;
        box.querySelector('[name=name]').value = '';
        box.querySelector('[name=email]').value = '';
        box.querySelector('[name=phone]').value = '';
        box.querySelector('[name=note]').value = '';
        filesLoaded = false;
      } else {
        msg.textContent = r.status === 401 ? 'نشست مدیر منقضی شده؛ دوباره وارد شوید.' : 'ذخیره نشد. دوباره تلاش کنید.';
        btn.disabled = false;
      }
    }).catch(function () { msg.textContent = 'ارتباط با سرور برقرار نشد.'; btn.disabled = false; });
  });

  /* ---------- saved files ---------- */
  var filesLoaded = false;
  var filesCache = [];
  var weeklyAt = 0;

  function loadFiles(force) {
    if (filesLoaded && !force) return Promise.resolve();
    $('#adm-files-list').innerHTML = '<div class="adm-empty">در حال بارگذاری…</div>';
    return api(API).then(function (r) {
      if (!r.ok) {
        $('#adm-files-list').innerHTML = '<div class="adm-empty">' + (r.status === 401 ? 'نشست مدیر منقضی شده؛ دوباره وارد شوید.' : 'خواندن پرونده‌ها ناموفق بود.') + '</div>';
        return;
      }
      filesCache = r.data.applicants || [];
      weeklyAt = Number(r.data.weeklyCheckAt || 0);
      filesLoaded = true;
      $('#adm-files-csv').disabled = !filesCache.length;
      fillFileFilters();
      renderFiles();
      renderDash();
      syncFileViewFromServer();
    }).catch(function () {
      $('#adm-files-list').innerHTML = '<div class="adm-empty">ارتباط با سرور برقرار نشد.</div>';
    });
  }

  var ADM_TRACKS = [
    { id: 'study', label: 'تحصیلی' },
    { id: 'work', label: 'ویزای کاری' },
    { id: 'family', label: 'پیوست خانواده' },
    { id: 'finance', label: 'تمکن مالی و استارتاپ' }
  ];
  var TRACK_CHECKS = {
    work: [
      { g: 'کارفرما', items: ['پیشنهاد شغلی معتبر (Job Offer)', 'بررسی امتیاز RWR و رشتهٔ کمبود', 'قرارداد کاری امضا شده'] },
      { g: 'مدارک', items: ['ترجمهٔ رسمی مدارک و تاییدات', 'گواهی عدم سوءپیشینه'] },
      { g: 'زبان و بیمه', items: ['مدرک زبان آلمانی یا انگلیسی', 'بیمهٔ درمانی'] },
      { g: 'سفر', items: ['محل سکونت یا قرارداد اجاره', 'نوبت سفارت یا VFS'] },
      { g: 'جست‌وجوی کار (اگر این مسیر باشد)', items: ['امتیاز کافی برای ویزای جست‌وجوی کار', 'تمکن مالی دورهٔ جست‌وجو', 'تأییدیهٔ مدرک یا صلاحیت کاری'] }
    ],
    family: [
      { g: 'نسبت خانوادگی', items: ['سند ازدواج یا شناسنامهٔ فرزند', 'ترجمهٔ رسمی و تاییدیه'] },
      { g: 'حامی', items: ['وضعیت اقامت و درآمد حامی', 'تمکن مالی حامی'] },
      { g: 'زبان و بیمه', items: ['مدرک زبان آلمانی A1 همسر', 'بیمهٔ درمانی همهٔ اعضا'] },
      { g: 'سفر', items: ['محل سکونت کافی', 'وقت سفارت و فرم‌ها'] }
    ],
    finance: [
      { g: 'مالی', items: ['تمکن مالی یا درآمد ماهانه', 'قرارداد اجاره در اتریش'] },
      { g: 'کسب‌وکار', items: ['بیزینس‌پلن یا قرارداد سرمایه‌گذاری', 'ثبت شرکت، MVP یا تاییدیه شتابدهنده'] },
      { g: 'مدارک', items: ['گواهی عدم سوءپیشینه', 'ترجمهٔ مدارک و پاسپورت'] },
      { g: 'سفر', items: ['بیمهٔ درمانی', 'وقت سفارت و VFS'] }
    ]
  };
  var activeTrack = 'study';
  function trackOf(f) {
    var t = f && f.track ? String(f.track) : 'study';
    return ADM_TRACKS.some(function (x) { return x.id === t; }) ? t : 'study';
  }
  /* مسیر جست‌وجوی کار داخل زبانهٔ ویزای کاری است و با فیلتر زیرشاخه جدا می‌شود. */
  var activeSub = 'all';
  function isJobSearchFile(f) {
    var s = String(f && f.note || '')
      .replace(/[\u200c\u200e\u200f]/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
      .replace(/\s+/g, ' ').toLowerCase();
    return /جست\s*و?\s*ج\s*و?\s*ی?\s*کار|کاریابی|job.?seek/.test(s);
  }
  function trackFilesAll() {
    return (filesCache || []).filter(function (f) { return trackOf(f) === activeTrack; });
  }
  function trackFiles() {
    var list = trackFilesAll();
    if (activeTrack !== 'work') return list;
    if (activeSub === 'jobsearch') return list.filter(isJobSearchFile);
    if (activeSub === 'work') return list.filter(function (f) { return !isJobSearchFile(f); });
    return list;
  }
  function renderSubBar() {
    var bar = $('#adm-subtrack');
    if (!bar) return;
    if (activeTrack !== 'work') { bar.style.display = 'none'; bar.innerHTML = ''; return; }
    var all = trackFilesAll();
    var job = all.filter(isJobSearchFile).length;
    var opts = [
      { id: 'all', label: 'همهٔ پرونده‌های کاری', n: all.length },
      { id: 'work', label: 'RWR و اقامت کاری', n: all.length - job },
      { id: 'jobsearch', label: 'جست‌وجوی کار', n: job }
    ];
    bar.style.display = '';
    bar.innerHTML = opts.map(function (o) {
      return '<button type="button" class="adm-trackchip' + (o.id === activeSub ? ' is-active' : '') + '" data-adm-sub="' + o.id + '">' +
        esc(o.label) + ' <b>' + fa(o.n.toLocaleString('en-US')) + '</b></button>';
    }).join('');
  }
  function activeChecks() {
    if (activeTrack === 'study') return D ? D.checklist : [];
    return TRACK_CHECKS[activeTrack] || [];
  }
  function renderTrackBar() {
    var bar = $('#adm-trackbar');
    if (!bar) return;
    bar.innerHTML = ADM_TRACKS.map(function (t) {
      var n = (filesCache || []).filter(function (f) { return trackOf(f) === t.id; }).length;
      return '<button type="button" class="adm-trackchip' + (t.id === activeTrack ? ' is-active' : '') + '" data-adm-track="' + t.id + '">' +
        esc(t.label) + ' <b>' + fa(n.toLocaleString('en-US')) + '</b></button>';
    }).join('');
    renderSubBar();
  }
  function checkItems() {
    var out = [];
    if (!D) return out;
    activeChecks().forEach(function (g, gi) {
      g.items.forEach(function (it, ii) { out.push({ id: 'c' + gi + '-' + ii, g: g.g, text: it }); });
    });
    return out;
  }

  function checkBox(code, checked) {
    var done = (checked || []).filter(function (id) { return id; });
    var items = checkItems();
    var html = ['<div class="adm-filecheck" data-check-box="' + esc(code) + '" hidden><div class="adm-filecheck__head">' +
      '<b>' + fa(done.length) + ' از ' + fa(items.length) + ' مورد آماده</b><span>ذخیره خودکار روی پرونده</span></div>'];
    activeChecks().forEach(function (g, gi) {
      html.push('<div class="adm-check-group"><h4>' + esc(g.g) + '</h4>');
      g.items.forEach(function (it, ii) {
        var id = 'c' + gi + '-' + ii;
        html.push('<label class="adm-check"><input type="checkbox" data-file-check="' + esc(code) + '" data-check-id="' + id + '"' + (done.indexOf(id) >= 0 ? ' checked' : '') + '><span>' + esc(it) + '</span></label>');
      });
      html.push('</div>');
    });
    html.push('</div>');
    return html.join('');
  }

  /* ---------- single applicant file ---------- */
  var openFile = null;
  var bankDlMap = null;

  function bankDeadline(name, univ) {
    if (!bankDlMap) {
      bankDlMap = {};
      P.forEach(function (p) {
        var k = norm(p[1]) + '|' + norm(U[p[2]].name);
        if (!bankDlMap[k] || (!bankDlMap[k].dl && p[14])) bankDlMap[k] = { dl: p[14] || '', level: p[12] || '', url: p[10] || '' };
      });
    }
    return bankDlMap[norm(name) + '|' + norm(univ)] || null;
  }

  var applyMap = null;
  function applyUrl(univName, fallback) {
    if (!applyMap) {
      applyMap = {};
      var G2 = window.ADMISSION_GUIDE;
      if (G2 && G2.byIndex) {
        Object.keys(G2.byIndex).forEach(function (k) {
          var u = U[Number(k)];
          var g = G2.byIndex[k];
          if (u && g && g.url) applyMap[norm(u.name)] = g.url;
        });
      }
    }
    return applyMap[norm(univName)] || fallback || '';
  }

  function finalGroup() {
    if (!D || !D.checklist || !D.checklist.length) return null;
    var gi = D.checklist.length - 1;
    var g = D.checklist[gi];
    return { gi: gi, g: g, ids: g.items.map(function (_, ii) { return 'c' + gi + '-' + ii; }) };
  }

  function instDeadline(univName) {
    var G2 = window.ADMISSION_GUIDE;
    if (!G2 || !G2.byIndex) return null;
    var key = norm(univName);
    var hit = null;
    Object.keys(G2.byIndex).forEach(function (k) {
      var g = G2.byIndex[k];
      if (hit) return;
      var u = U[Number(k)];
      if (!u || norm(u.name) !== key) return;
      var dl = (g.dl || []).filter(function (d) { return d && d.d; })[0];
      if (dl) hit = { dl: dl.d, label: dl.t + (dl.w ? ' — ' + dl.w : '') };
    });
    return hit;
  }

  function filePrograms(f) {
    return (f.results || []).map(function (r) {
      var bank = bankDeadline(r.name, r.univ);
      var inst = (!bank || !bank.dl) ? instDeadline(r.univ) : null;
      var dl = (bank && bank.dl) || (inst && inst.dl) || r.deadline || '';
      return {
        name: r.name, univ: r.univ, score: r.score, status: r.status,
        deadline: dl, info: deadlineInfo(dl),
        source: bank && bank.dl ? 'بانک پذیرش' : (inst && inst.dl ? 'صفحهٔ دانشگاه' : (r.deadline ? 'پرونده' : '—')),
        note: inst && inst.label ? inst.label : '',
        level: (bank && bank.level) || r.level || '', url: (bank && bank.url) || r.url || ''
      };
    });
  }

  /* نزدیک‌ترین مهلت همین پرونده، با اولویت بانک پذیرش */
  function fileNearest(f) {
    var best = null;
    filePrograms(f).forEach(function (r) {
      if (!r.info || r.info.days < 0) return;
      if (!best || r.info.days < best.info.days) best = r;
    });
    return best;
  }

  function renderFileDetail(f) {
    var rows = filePrograms(f);
    var items = checkItems();
    var done = (f.checklist || []).length;
    var chk = f.check || null;
    var head = '<div class="adm-detail__head"><button type="button" class="btn btn--ghost" data-file-back="1">بازگشت به فهرست</button>' +
      '<div><h3>' + esc(f.name) + '</h3><span>' + esc(f.code) + '</span></div></div>';
    var prof = '<div class="adm-detail__grid">' + [
      ['تماس', [f.email, f.phone].filter(Boolean).join(' · ') || '—'],
      ['مسیر', (DEGREE_FA[f.level] || f.level || '—') + ' → ' + (DEGREE_FA[f.target] || f.target || '—')],
      ['رشته', FIELDS_FA[f.field] || f.field || '—'],
      ['معدل', fa(f.gpa)],
      ['زبان', 'آلمانی ' + fa(f.de) + ' / انگلیسی ' + fa(f.en)],
      ['بودجه', money(f.budget)],
      ['شهر و نوع', [f.city, f.utype].filter(Boolean).join(' · ') || '—'],
      ['وضعیت', FOLLOW_FA[f.follow] || f.follow || '—']
    ].map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>';
    var fieldPick = trackOf(f) !== 'study' ? '' : '<div class="adm-fieldpick"><label for="adm-detail-field">رشتهٔ پرونده</label>' +
      '<select id="adm-detail-field" data-file-field="' + esc(f.code) + '">' +
      '<option value=""' + (f.field ? '' : ' selected') + '>بدون رشته</option>' +
      Object.keys(FIELDS_FA).map(function (k) {
        return '<option value="' + esc(k) + '"' + (f.field === k ? ' selected' : '') + '>' + esc(FIELDS_FA[k]) + '</option>';
      }).join('') + '</select>' +
      '<span class="adm-hint">' + (f.field ? 'برای تغییر رشته، از فهرست انتخاب کنید.' : 'فرم رشته را ننوشته؛ از فهرست انتخاب کنید.') + '</span></div>';
    var table = trackOf(f) !== 'study' ? '' : '<table class="adm-table"><thead><tr><th>رشته</th><th>دانشگاه</th><th>امتیاز</th><th>ددلاین</th><th>روز مانده</th><th>منبع</th><th>اپلای</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + esc(r.name) + (r.level ? ' <span class="adm-lvl">' + esc(r.level) + '</span>' : '') + '</td><td>' + esc(r.univ) + '</td>' +
          '<td>' + fa(r.score) + '٪</td><td>' + (r.deadline ? esc(dateFa(r.deadline)) : 'نامشخص') +
          (r.note ? '<br><span class="adm-lvl">' + esc(r.note) + '</span>' : '') + '</td>' +
          '<td>' + (r.info ? '<span class="adm-dl ' + r.info.cls + '">' + esc(r.info.label) + '</span>' : '—') + '</td>' +
          '<td>' + esc(r.source) + '</td>' +
          '<td><a href="' + esc(applyUrl(r.univ, r.url)) + '" target="_blank" rel="noopener">اپلای</a></td></tr>';
      }).join('') + '</tbody></table>';
    var check = '<div class="adm-detail__check"><b>چک‌لیست: ' + fa(done) + ' از ' + fa(items.length) + '</b>' +
      '<div class="adm-progress" style="--p:' + (items.length ? Math.round(done * 100 / items.length) : 0) + '"></div>' +
      '<button type="button" class="btn btn--ghost" data-file-check-toggle="' + esc(f.code) + '">باز کردن چک‌لیست</button></div>';
    var fg = trackOf(f) === 'study' ? finalGroup() : null;
    var finalBlock = '';
    if (fg) {
      var doneIds = f.checklist || [];
      var fdone = fg.ids.filter(function (id) { return doneIds.indexOf(id) >= 0; }).length;
      var allDone = fdone === fg.ids.length;
      finalBlock = '<div class="adm-final"><div class="adm-final__head"><b>چک‌لیست نهایی: ' + fa(fdone) + ' از ' + fa(fg.ids.length) + '</b>' +
        (f.finalAt ? '<span class="adm-final-badge">نهایی شد — ' + fa(new Date(f.finalAt).toLocaleDateString('fa-IR')) + '</span>' : '') + '</div>' +
        fg.g.items.map(function (it, ii) {
          var id = 'c' + fg.gi + '-' + ii;
          return '<label class="adm-check"><input type="checkbox" data-file-check="' + esc(f.code) + '" data-check-id="' + id + '"' + (doneIds.indexOf(id) >= 0 ? ' checked' : '') + '><span>' + esc(it) + '</span></label>';
        }).join('') +
        '<div class="adm-final__act">' +
        (f.finalAt
          ? '<button type="button" class="btn btn--ghost" data-file-final="' + esc(f.code) + '" data-final-val="0">لغو نهایی</button>'
          : '<button type="button" class="btn" data-file-final="' + esc(f.code) + '" data-final-val="1"' + (allDone ? '' : ' disabled') + '>ثبت نهایی پرونده</button>') +
        '<span class="adm-hint">' + (allDone ? 'همهٔ موارد نهایی تیک خورده است.' : 'برای ثبت نهایی، هر ۸ مورد را تیک بزنید.') + '</span></div></div>';
    }
    var last = chk && chk.at
      ? 'آخرین بررسی: ' + fa(new Date(chk.at).toLocaleDateString('fa-IR')) +
        (chk.overdue ? ' · ' + fa(chk.overdue) + ' مهلت گذشته' : '') +
        (chk.nearest != null ? ' · نزدیک‌ترین مهلت ' + fa(chk.nearest) + ' روز' : '')
      : 'هنوز بررسی نشده';
    var act = '<div class="adm-detail__act"><span class="adm-hint">' + last + '</span>' +
      (trackOf(f) !== 'study' ? '' : '<button type="button" class="btn btn--ghost" data-file-checknow="' + esc(f.code) + '">بررسی الان</button>') +
      '<button type="button" class="btn" data-file-xlsx="' + esc(f.code) + '">خروجی اکسل این پرونده</button>' +
      '<button type="button" class="btn btn--ghost" data-file-pdf="' + esc(f.code) + '">خروجی PDF این پرونده</button></div>';
    return '<article class="adm-detail">' + head + prof + fieldPick +
      (trackOf(f) === 'study'
        ? '<h4>مهلت روی رشته</h4>' + table +
          '<p class="adm-line soft">ددلاین از بانک رسمی خوانده می‌شود؛ اگر رشته در بانک نبود، مقدار ذخیره‌شده در پرونده نمایش داده می‌شود.</p>'
        : '<h4>مدارک این مسیر</h4>') +
      check + finalBlock + act + checkBox(f.code, f.checklist) + '</article>';
  }

  function fileXlsx(f) {
    var rows = [['پروندهٔ متقاضی', f.code], ['نام', f.name], ['ایمیل', f.email || ''], ['تلفن', f.phone || ''],
      ['مسیر', (DEGREE_FA[f.level] || '') + ' → ' + (DEGREE_FA[f.target] || '')], ['رشته', FIELDS_FA[f.field] || f.field || ''],
      ['معدل', f.gpa], ['آلمانی', f.de], ['انگلیسی', f.en], ['بودجه', f.budget], ['شهر', f.city || ''],
      ['وضعیت', FOLLOW_FA[f.follow] || ''], ['تاریخ ثبت', new Date(f.createdAt).toLocaleDateString('fa-IR')],
      ['وضعیت نهایی', f.finalAt ? 'نهایی شده — ' + new Date(f.finalAt).toLocaleDateString('fa-IR') : 'نهایی نشده'],
      ['یادداشت', f.note || ''], []];
    rows.push(['رشته', 'دانشگاه', 'امتیاز', 'ددلاین', 'روز مانده', 'منبع ددلاین', 'سطح زبان']);
    filePrograms(f).forEach(function (r) {
      rows.push([r.name, r.univ, r.score, r.deadline ? dateFa(r.deadline) : '', r.info ? r.info.label : '', r.source, r.level]);
    });
    rows.push([]);
    rows.push(['چک‌لیست', 'وضعیت']);
    var done = f.checklist || [];
    checkItems().forEach(function (it) { rows.push([it.g + ' — ' + it.text, done.indexOf(it.id) >= 0 ? 'آماده' : '—']); });
    saveBlob(xlsxBlob(rows, 'پرونده'), 'otrish-file-' + f.code + '.xlsx');
  }

  function renderWarn() {
    var bar = $('#adm-files-warn');
    if (!bar) return;
    if (activeTrack !== 'study') { bar.hidden = true; return; }
    var urgent = filesCache.map(function (f) {
      var row = fileNearest(f);
      return { f: f, row: row, d: row ? row.info : null };
    }).filter(function (x) { return x.d && x.d.days <= 45; }).sort(function (a, b) { return a.d.days - b.d.days; });
    var weekly = weeklyAt
      ? 'بررسی خودکار هفتگی: آخرین اجرا ' + fa(new Date(weeklyAt).toLocaleDateString('fa-IR'))
      : 'بررسی خودکار هفتگی هنوز اجرا نشده';
    var parts = ['<div class="adm-warnbar__top"><b>' + esc(weekly) + '</b>' +
      (urgent.length ? '<span>' + fa(urgent.length) + ' پرونده با مهلت کمتر از ۴۵ روز</span>' : '<span>همهٔ مهلت‌ها دور هستند</span>') + '</div>'];
    if (urgent.length) {
      parts.push('<ul>' + urgent.slice(0, 5).map(function (x) {
        return '<li>' + esc(x.f.name) + ' — ' + esc(x.row.name) + ' (' + esc(x.row.univ) + '): ' +
          '<span class="adm-dl ' + x.d.cls + '">' + esc(dateFa(x.row.deadline)) + ' · ' + esc(x.d.label) + '</span></li>';
      }).join('') + '</ul>');
    }
    bar.hidden = false;
    bar.className = 'adm-warnbar' + (urgent.length ? '' : ' calm');
    bar.innerHTML = parts.join('');
  }

  /* ---------- دسته‌بندی و ترتیب پرونده‌ها ---------- */
  function filePath(f) {
    var m = /مسیر\s*:\s*([^·]+)/.exec(String(f.note || ''));
    var v = m ? m[1].trim() : '';
    return v || 'بدون مسیر';
  }
  function fileBestScore(f) {
    return (f.results || []).reduce(function (a, r) { return Math.max(a, Number(r.score) || 0); }, 0);
  }
  function fileNextDeadline(f) {
    var n = fileNearest(f);
    return n ? String(n.deadline) : '';
  }
  function fileFilterVal(f, key) {
    if (key === 'path') return filePath(f);
    if (key === 'target') return f.target || '';
    if (key === 'field') return f.field || '';
    return f.follow || 'new';
  }
  function fileFilterLabel(v, key) {
    if (key === 'target') return DEGREE_FA[v] || v || 'بدون مقطع هدف';
    if (key === 'field') return FIELDS_FA[v] || v || 'بدون رشته';
    if (key === 'follow') return FOLLOW_FA[v] || v;
    return v || 'بدون مسیر';
  }
  var FILE_VIEW_KEY = 'otrish-adm-files-view';
  var FILE_VIEW_KEYS = ['path', 'target', 'field', 'follow', 'group', 'sort'];
  var FILE_VIEW_API = '/api/admin/admission-file-view';
  var viewSaveTimer = 0;
  var viewFromServer = false;
  function saveFileView() {
    var o = {};
    FILE_VIEW_KEYS.forEach(function (k) {
      var el = $('#adm-files-' + k);
      if (el) o[k] = el.value;
    });
    o.track = activeTrack;
    o.sub = activeSub;
    try { localStorage.setItem(FILE_VIEW_KEY, JSON.stringify(o)); } catch (e) {}
    clearTimeout(viewSaveTimer);
    viewSaveTimer = setTimeout(function () {
      api(FILE_VIEW_API, { method: 'PUT', body: JSON.stringify(o) }).catch(function () {});
    }, 400);
  }
  function syncFileViewFromServer() {
    if (viewFromServer) return;
    viewFromServer = true;
    api(FILE_VIEW_API).then(function (r) {
      if (!r.ok || !r.data || !r.data.view) return;
      var v = r.data.view;
      try { localStorage.setItem(FILE_VIEW_KEY, JSON.stringify(v)); } catch (e) {}
      if (v.track && ADM_TRACKS.some(function (t) { return t.id === v.track; })) activeTrack = v.track;
      if (v.sub === 'work' || v.sub === 'jobsearch' || v.sub === 'all') activeSub = v.sub;
      FILE_VIEW_KEYS.forEach(function (k) { applySavedValue($('#adm-files-' + k), v[k]); });
      fillFileFilters();
      renderFiles();
    }).catch(function () { viewFromServer = false; });
  }
  function savedFileView() {
    try { return JSON.parse(localStorage.getItem(FILE_VIEW_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function applySavedValue(sel, v) {
    if (!sel || typeof v !== 'string' || !v) return false;
    var has = Array.prototype.some.call(sel.options, function (op) { return op.value === v; });
    if (has) sel.value = v;
    return has;
  }
  function loadFileView() {
    var o = savedFileView();
    if (o.track && ADM_TRACKS.some(function (t) { return t.id === o.track; })) activeTrack = o.track;
    if (o.sub === 'work' || o.sub === 'jobsearch' || o.sub === 'all') activeSub = o.sub;
    FILE_VIEW_KEYS.forEach(function (k) { applySavedValue($('#adm-files-' + k), o[k]); });
  }
  function fileSort(a, b, mode) {
    if (mode === 'name') return String(a.name || '').localeCompare(String(b.name || ''), 'fa');
    if (mode === 'gpa') return (Number(b.gpa) || 0) - (Number(a.gpa) || 0);
    if (mode === 'score') return fileBestScore(b) - fileBestScore(a);
    if (mode === 'matches') return (b.results || []).length - (a.results || []).length;
    if (mode === 'deadline') {
      var da = fileNextDeadline(a), db = fileNextDeadline(b);
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da < db ? -1 : da > db ? 1 : 0;
    }
    var ca = Number(a.createdAt) || 0, cb = Number(b.createdAt) || 0;
    return mode === 'oldest' ? ca - cb : cb - ca;
  }
  function fillFileFilters() {
    [['#adm-files-target', 'target'], ['#adm-files-field', 'field'], ['#adm-files-follow', 'follow'], ['#adm-files-path', 'path']].forEach(function (pair) {
      var sel = $(pair[0]);
      if (!sel) return;
      var cur = sel.value;
      var saved = savedFileView()[pair[1]] || '';
      var seen = {}, vals = [];
      trackFiles().forEach(function (f) {
        var v = fileFilterVal(f, pair[1]);
        if (v && !seen[v]) { seen[v] = 1; vals.push(v); }
      });
      vals.sort(function (a, b) { return fileFilterLabel(a, pair[1]).localeCompare(fileFilterLabel(b, pair[1]), 'fa'); });
      sel.innerHTML = '<option value="">' + sel.getAttribute('data-all') + '</option>' + vals.map(function (v) {
        return '<option value="' + esc(v) + '">' + esc(fileFilterLabel(v, pair[1])) + '</option>';
      }).join('');
      if (!(cur && seen[cur]) && saved && seen[saved]) sel.value = saved;
    });
    renderTrackBar();
  }

  function renderFiles() {
    renderTrackBar();
    var pool = trackFiles();
    var q = norm($('#adm-files-q').value);
    var list = pool.filter(function (f) {
      if (!q) return true;
      return norm(f.name + ' ' + f.email + ' ' + f.phone + ' ' + f.code).indexOf(q) >= 0;
    });
    ['target', 'field', 'follow', 'path'].forEach(function (key) {
      var sel = $('#adm-files-' + key);
      var want = sel ? sel.value : '';
      if (!want) return;
      list = list.filter(function (f) { return fileFilterVal(f, key) === want; });
    });
    var sortMode = $('#adm-files-sort') ? $('#adm-files-sort').value : 'newest';
    list = list.slice().sort(function (a, b) { return fileSort(a, b, sortMode); });
    var filtered = list.length !== pool.length;
    $('#adm-files-count').textContent = filtered
      ? fa(list.length.toLocaleString('en-US')) + ' از ' + fa(pool.length.toLocaleString('en-US')) + ' پرونده'
      : fa(list.length.toLocaleString('en-US')) + ' پرونده';
    $('#adm-files-clear').hidden = !filtered;
    renderWarn();
    if (openFile) {
      var one = filesCache.filter(function (f) { return f.code === openFile; })[0];
      if (one) { $('#adm-files-list').innerHTML = renderFileDetail(one); return; }
      openFile = null;
    }
    if (!list.length) {
      $('#adm-files-list').innerHTML = '<div class="adm-empty">' + (filtered ? 'با این فیلترها پرونده‌ای نبود.' : 'پرونده‌ای نبود. اول ارزیابی را اجرا کنید و پرونده را ذخیره کنید.') + '</div>';
      return;
    }
    var total = checkItems().length;
    function fileRow(f) {
      var progs = filePrograms(f);
      var top = progs.slice(0, 3).map(function (r) {
        return '<li>' + esc(r.name) + ' — ' + esc(r.univ) + ' <b>' + fa(r.score) + '٪</b>' +
          (r.deadline ? ' <span class="adm-lvl">مهلت ' + esc(dateFa(r.deadline)) + '</span>' : '') +
          (r.info ? ' <span class="adm-dl ' + r.info.cls + '">' + esc(r.info.label) + '</span>' : '') + '</li>';
      }).join('');
      var near = fileNearest(f);
      var ndl = near
        ? '<span class="adm-dl ' + near.info.cls + '">مهلت ' + esc(dateFa(near.deadline)) + ' · ' + esc(near.info.label) + '</span>' +
          '<span class="adm-lvl">' + esc(near.name) + ' · ' + esc(near.source) + '</span>'
        : '<span class="adm-dl none">مهلت نامشخص</span>';
      if (f.finalAt) ndl += '<span class="adm-final-badge">نهایی</span>';
      var doneCount = (f.checklist || []).length;
      return '<article class="adm-row adm-file"><div><b>' + esc(f.name) + '</b><span>' + esc(f.code) + '</span>' +
        '<span>' + esc([f.email, f.phone].filter(Boolean).join(' · ')) + '</span></div>' +
        '<div class="adm-row__meta"><span>' + (DEGREE_FA[f.level] || f.level || '—') + ' → ' + (DEGREE_FA[f.target] || f.target || '—') + '</span>' +
        '<span>معدل ' + fa(f.gpa) + '</span><span>آلمانی ' + fa(f.de) + ' / انگلیسی ' + fa(f.en) + '</span>' +
        '<span>' + fa(new Date(f.createdAt).toLocaleDateString('fa-IR')) + '</span>' + ndl + '</div>' +
        (top ? '<ul class="adm-file__top">' + top + '</ul>' : '') +
        (f.note ? '<p class="adm-line soft">' + esc(f.note) + '</p>' : '') +
        '<div class="adm-file__act"><button type="button" class="btn" data-file-open="' + esc(f.code) + '">باز کردن پرونده</button>' +
        '<button type="button" class="btn btn--ghost" data-file-check-toggle="' + esc(f.code) + '">چک‌لیست ' + fa(doneCount) + ' از ' + fa(total) + '</button>' +
        '<select data-file-state="' + esc(f.code) + '">' +
        ['new', 'progress', 'done'].map(function (s) { return '<option value="' + s + '"' + (f.follow === s ? ' selected' : '') + '>' + FOLLOW_FA[s] + '</option>'; }).join('') +
        '</select><button type="button" class="btn btn--ghost" data-file-del="' + esc(f.code) + '">حذف</button></div>' +
        checkBox(f.code, f.checklist) + '</article>';
    }
    var by = $('#adm-files-group') ? $('#adm-files-group').value : 'none';
    if (by === 'none') {
      $('#adm-files-list').innerHTML = list.map(fileRow).join('');
      return;
    }
    var groups = {}, order = [];
    list.forEach(function (f) {
      var v = fileFilterVal(f, by);
      if (!groups[v]) { groups[v] = []; order.push(v); }
      groups[v].push(f);
    });
    var groupOrder = { target: ['bachelor', 'master', 'phd', 'diploma', 'other', ''], follow: ['new', 'progress', 'done'] };
    if (groupOrder[by]) order.sort(function (a, b) { return groupOrder[by].indexOf(a) - groupOrder[by].indexOf(b); });
    else order.sort(function (a, b) { return fileFilterLabel(a, by).localeCompare(fileFilterLabel(b, by), 'fa'); });
    $('#adm-files-list').innerHTML = order.map(function (v) {
      return '<section class="adm-fgroup"><h3 class="adm-fgroup__head">' + esc(fileFilterLabel(v, by)) +
        ' <span>' + fa(groups[v].length.toLocaleString('en-US')) + ' پرونده</span></h3>' +
        groups[v].map(fileRow).join('') + '</section>';
    }).join('');
  }

  ['#adm-files-target', '#adm-files-field', '#adm-files-follow', '#adm-files-path', '#adm-files-group', '#adm-files-sort'].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener('change', function () { saveFileView(); renderFiles(); });
  });
  $('#adm-files-clear').addEventListener('click', function () {
    ['#adm-files-target', '#adm-files-field', '#adm-files-follow', '#adm-files-path'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.value = '';
    });
    $('#adm-files-group').value = 'none';
    $('#adm-files-sort').value = 'newest';
    saveFileView();
    renderFiles();
  });

  $('#adm-files-csv').addEventListener('click', function () {
    if (!trackFilesAll().length) return;
    var rows = [['کد پرونده', 'نام', 'ایمیل', 'تلفن', 'مدرک فعلی', 'مقطع هدف', 'رشته', 'معدل', 'آلمانی', 'انگلیسی', 'بودجه', 'شهر', 'نوع دانشگاه', 'وضعیت', 'تاریخ', 'یادداشت', '۳ رشتهٔ اول']];
    trackFilesAll().forEach(function (f) {
      var top = (f.results || []).slice(0, 3).map(function (r) { return r.name + ' (' + r.univ + ') ' + r.score + '٪'; }).join(' | ');
      rows.push([f.code, f.name, f.email, f.phone, DEGREE_FA[f.level] || f.level, DEGREE_FA[f.target] || f.target,
        FIELDS_FA[f.field] || f.field,
        f.gpa, f.de, f.en, f.budget, f.city, f.utype, FOLLOW_FA[f.follow] || f.follow,
        new Date(f.createdAt).toLocaleDateString('fa-IR'), f.note, top]);
    });
    var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = 'otrish-admission-applicants.csv'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  });

  $('#adm-trackbar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-adm-track]');
    if (!b) return;
    activeTrack = b.getAttribute('data-adm-track');
    activeSub = 'all';
    ['#adm-files-target', '#adm-files-field', '#adm-files-follow', '#adm-files-path'].forEach(function (s) {
      var el = $(s);
      if (el) el.value = '';
    });
    $('#adm-files-group').value = 'none';
    $('#adm-files-sort').value = 'newest';
    fillFileFilters();
    renderFiles();
    saveFileView();
  });
  $('#adm-subtrack').addEventListener('click', function (e) {
    var b = e.target.closest('[data-adm-sub]');
    if (!b) return;
    activeSub = b.getAttribute('data-adm-sub');
    renderFiles();
    saveFileView();
  });
  $('#adm-files-q').addEventListener('input', renderFiles);
  $('#adm-files-reload').addEventListener('click', function () { loadFiles(true); });
  function fileCheckbox(code) {
    var box = document.querySelector('[data-check-box="' + code + '"]');
    var all = Array.prototype.slice.call(document.querySelectorAll('input[data-file-check="' + code + '"]'));
    if (!box && !all.length) return;
    var ids = all.filter(function (i) { return i.checked; }).map(function (i) { return i.getAttribute('data-check-id'); });
    all.forEach(function (i) {
      var id = i.getAttribute('data-check-id');
      var want = ids.indexOf(id) >= 0;
      if (i.checked !== want) i.checked = want;
    });
    var total = checkItems().length;
    var head = box.querySelector('.adm-filecheck__head b');
    if (head) head.textContent = fa(ids.length) + ' از ' + fa(total) + ' مورد آماده';
    var btn = document.querySelector('[data-file-check-toggle="' + code + '"]');
    if (btn) btn.textContent = 'چک‌لیست ' + fa(ids.length) + ' از ' + fa(total);
    filesCache.forEach(function (f) { if (f.code === code) f.checklist = ids; });
    var fg = finalGroup();
    if (fg && openFile === code) {
      var fdone = fg.ids.filter(function (id) { return ids.indexOf(id) >= 0; }).length;
      var fh = document.querySelector('.adm-final__head b');
      if (fh) fh.textContent = 'چک‌لیست نهایی: ' + fa(fdone) + ' از ' + fa(fg.ids.length);
      var fb = document.querySelector('[data-file-final][data-final-val="1"]');
      if (fb) fb.disabled = fdone !== fg.ids.length;
    }
    api(API + '/' + encodeURIComponent(code), { method: 'PATCH', body: JSON.stringify({ checklist: ids }) });
  }

  $('#adm-files-list').addEventListener('change', function (e) {
    var cb = e.target.closest('[data-file-check]');
    if (cb) { fileCheckbox(cb.getAttribute('data-file-check')); return; }
    var pick = e.target.closest('[data-file-field]');
    if (pick) {
      var pickCode = pick.getAttribute('data-file-field');
      var pickVal = pick.value;
      api(API + '/' + encodeURIComponent(pickCode), { method: 'PATCH', body: JSON.stringify({ field: pickVal }) })
        .then(function (r) {
          if (!r.ok) { renderFiles(); return; }
          filesCache.forEach(function (f) { if (f.code === pickCode) f.field = pickVal; });
          fillFileFilters();
          renderFiles();
        });
      return;
    }
    var sel = e.target.closest('[data-file-state]');
    if (!sel) return;
    api(API + '/' + encodeURIComponent(sel.getAttribute('data-file-state')), { method: 'PATCH', body: JSON.stringify({ follow: sel.value }) })
      .then(function (r) {
        if (!r.ok) { sel.value = 'new'; }
        else { filesCache.forEach(function (f) { if (f.code === sel.getAttribute('data-file-state')) f.follow = sel.value; }); }
      });
  });
  $('#adm-files-list').addEventListener('click', function (e) {
    var open = e.target.closest('[data-file-open]');
    if (open) { openFile = open.getAttribute('data-file-open'); renderFiles(); return; }
    var back = e.target.closest('[data-file-back]');
    if (back) { openFile = null; renderFiles(); return; }
    var now = e.target.closest('[data-file-checknow]');
    if (now) {
      var code = now.getAttribute('data-file-checknow');
      now.disabled = true;
      api(API + '/' + encodeURIComponent(code) + '/check', { method: 'POST' }).then(function (r) {
        now.disabled = false;
        if (r.ok && r.data.check) {
          filesCache.forEach(function (f) { if (f.code === code) f.check = r.data.check; });
          weeklyAt = Date.now();
          renderFiles();
        }
      }).catch(function () { now.disabled = false; });
      return;
    }
    var fin = e.target.closest('[data-file-final]');
    if (fin) {
      var fcode = fin.getAttribute('data-file-final');
      var val = fin.getAttribute('data-final-val') === '1';
      fin.disabled = true;
      api(API + '/' + encodeURIComponent(fcode), { method: 'PATCH', body: JSON.stringify({ final: val }) }).then(function (r) {
        if (r.ok) {
          filesCache.forEach(function (f) { if (f.code === fcode) f.finalAt = val ? Date.now() : 0; });
          renderFiles();
        } else { fin.disabled = false; }
      }).catch(function () { fin.disabled = false; });
      return;
    }
    var xl = e.target.closest('[data-file-xlsx]');
    if (xl) {
      var f = filesCache.filter(function (x) { return x.code === xl.getAttribute('data-file-xlsx'); })[0];
      if (f) fileXlsx(f);
      return;
    }
    var pd = e.target.closest('[data-file-pdf]');
    if (pd) {
      var pf = filesCache.filter(function (x) { return x.code === pd.getAttribute('data-file-pdf'); })[0];
      if (pf) printSheet(filePrintHtml(pf));
      return;
    }
    var tg = e.target.closest('[data-file-check-toggle]');
    if (tg) {
      var box = document.querySelector('[data-check-box="' + tg.getAttribute('data-file-check-toggle') + '"]');
      if (box) box.hidden = !box.hidden;
      return;
    }
    var btn = e.target.closest('[data-file-del]');
    if (!btn) return;
    var code = btn.getAttribute('data-file-del');
    if (!window.confirm('پروندهٔ ' + code + ' حذف شود؟')) return;
    api(API + '/' + encodeURIComponent(code), { method: 'DELETE' }).then(function (r) {
      if (r.ok) { filesCache = filesCache.filter(function (f) { return f.code !== code; }); renderFiles(); }
    });
  });

  /* ---------- institution guide ---------- */
  var G = window.ADMISSION_GUIDE;
  var groupOf = { 'Universität': 'public', 'Fachhochschule': 'fh', 'Privatuniversität': 'private', 'Privathochschule': 'private', 'Pädagogische Hochschule': 'ph', '': 'other' };
  var guideRendered = false;

  function isoFa(s) {
    return fa(String(s).replace(/-/g, '/'));
  }
  function dateFa(d) {
    if (!d) return '';
    var parts = String(d).split('..');
    if (parts.length === 2) return isoFa(parts[0]) + ' تا ' + isoFa(parts[1]);
    return isoFa(parts[0]);
  }
  function feeFa(f) {
    if (!f) return 'اعلام نشده';
    if (!/^[\d.]+$/.test(f)) return f;
    return fa(String(f).replace(/\./g, '.'));
  }

  function renderGuideGeneral() {
    if (!G || !G.general) return;
    var d = G.general.docs, l = G.general.legalisation;
    var html = [];
    html.push('<section class="adm-gblock"><h3>مدارک پایه</h3><div class="adm-gdocs">');
    [['bachelor', 'کارشناسی'], ['master', 'کارشناسی ارشد'], ['phd', 'دکتری']].forEach(function (k) {
      html.push('<div><h4>' + k[1] + '</h4><ul>' + d[k[0]].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>');
    });
    html.push('</div></section>');

    html.push('<section class="adm-gblock"><h3>' + esc(l.title) + '</h3><ol class="adm-steps">');
    l.steps.forEach(function (s) { html.push('<li>' + esc(s) + '</li>'); });
    html.push('</ol><p class="adm-line soft">' + esc(l.note) + '</p>');
    html.push('<div class="adm-mini-table"><table><thead><tr><th>مقطع</th><th>مدارکی که باید تأیید شود</th></tr></thead><tbody>');
    l.which.forEach(function (r) { html.push('<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'); });
    html.push('</tbody></table></div><p class="adm-line no">' + esc(l.warn) + '</p></section>');

    html.push('<section class="adm-gblock"><h3>شهریه</h3><div class="adm-mini-table"><table><tbody>');
    G.general.fees.forEach(function (r) { html.push('<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'); });
    html.push('</tbody></table></div></section>');

    var rs = G.general.residence;
    html.push('<section class="adm-gblock"><h3>' + esc(rs.title) + '</h3><div class="adm-mini-table"><table><tbody>');
    rs.items.forEach(function (r) { html.push('<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'); });
    html.push('</tbody></table></div><p class="adm-line">مدارک: ' + rs.docs.map(esc).join(' · ') + '</p></section>');

    html.push('<section class="adm-gblock"><h3>تقویم اقدام — ' + esc(G.meta.term) + '</h3><ul class="adm-timeline">');
    G.general.timeline.forEach(function (r) { html.push('<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></li>'); });
    html.push('</ul></section>');

    html.push('<section class="adm-gblock"><h3>قواعدی که نباید اشتباه شود</h3><ul class="adm-rules">');
    G.general.rules.forEach(function (x) { html.push('<li>' + esc(x) + '</li>'); });
    html.push('</ul></section>');

    html.push('<section class="adm-gblock"><h3>منابع رسمی</h3><div class="adm-src">');
    G.general.sources.forEach(function (s) { html.push('<a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(s[0]) + '<span>' + esc(s[2]) + '</span></a>'); });
    html.push('</div></section>');
    $('#adm-guide-general').innerHTML = html.join('');
  }

  var guideState = { q: '', group: '' };

  function renderBigDeadlines() {
    var host = $('#adm-guide-big');
    if (!host || !G) return;
    if (host.getAttribute('data-done') === '1') return;
    var big = [2, 16, 46, 0, 25, 24, 35, 37, 26, 38, 56, 4];
    var rows = big.map(function (i) {
      var u = U[i];
      var g = G.byIndex[i] || {};
      var dl = (g.dl || []).filter(function (d) { return d.d; })[0];
      return [u ? u.name : '—', dl ? (dl.t + ' — ' + dl.w) : 'اعلام نشده', dl ? dateFa(dl.d) : '— منتظر تقویم رسمی'];
    });
    host.innerHTML = '<section class="adm-gblock"><h3>ددلاین دانشگاه‌های بزرگ</h3>' +
      tableHtml(rows, ['دانشگاه', 'برای چه گروهی', 'تاریخ']) +
      '<p class="adm-line soft">این تاریخ‌ها برای دوره و گروه مشخص اعلام شده‌اند؛ ددلاین هر رشته را از صفحهٔ رسمی بگیرید.</p></section>';
    host.setAttribute('data-done', '1');
  }

  function renderGuide() {
    if (!G) {
      $('#adm-guide-list').innerHTML = '<div class="adm-empty">راهنمای مؤسسه‌ها بارگذاری نشد.</div>';
      return;
    }
    if (!guideRendered) { renderGuideGeneral(); renderBigDeadlines(); guideRendered = true; }
    var q = norm(guideState.q);
    var list = [];
    U.forEach(function (u, i) {
      var grp = groupOf[u.type] || 'other';
      if (guideState.group && grp !== guideState.group) return;
      if (q && norm(u.name + ' ' + u.city).indexOf(q) < 0) return;
      list.push({ u: u, i: i, grp: grp, g: (G.byIndex[i] || null) });
    });
    list.sort(function (a, b) { return b.u.count - a.u.count; });
    $('#adm-guide-count').textContent = fa(list.length) + ' مؤسسه';
    $('#adm-guide-list').innerHTML = list.map(function (x) {
      var g = x.g || {};
      var dls = (g.dl || []).map(function (d) {
        return '<li><b>' + esc(d.t || '') + '</b>' + (d.w ? ' — ' + esc(d.w) : '') + (d.d ? ' <span class="adm-date">' + dateFa(d.d) + '</span>' : '') + (d.x ? ' <span class="adm-date">' + esc(d.x) + '</span>' : '') + '</li>';
      }).join('');
      var hasDetail = !!(g.dl || g.portal || g.fee || g.lang || g.note);
      return '<article class="adm-icard">' +
        '<header><div><h3>' + esc(x.u.name || 'نامشخص') + '</h3><p>' + esc(x.u.city) + ' · ' + esc(G.groups[x.grp] || '') + ' · ' + fa(x.u.count) + ' رشته</p></div>' +
        '<span class="adm-gbadge ' + x.grp + '">' + esc(G.groups[x.grp] || '') + '</span></header>' +
        (dls ? '<div class="adm-iblock"><h4>مهلت‌های اعلام‌شده</h4><ul class="adm-dl">' + dls + '</ul></div>' : '') +
        '<div class="adm-imeta">' +
        (g.portal ? '<span>پذیرش: ' + esc(g.portal) + '</span>' : '') +
        (g.fee ? '<span>شهریه: ' + feeFa(g.fee) + (g.fee === 'مطابق برنامه' || g.fee === 'مطابق رشته' || !/^[\d.]+$/.test(g.fee) ? '' : ' €') + '</span>' : '') +
        (g.lang ? '<span>زبان: ' + esc(g.lang) + '</span>' : '') +
        (g.legal === 'full' ? '<span class="adm-ok-tag">تأیید کامل دیپلماتیک مدارک ایران</span>' : '') +
        '</div>' +
        (g.feeNote ? '<p class="adm-line soft">' + esc(g.feeNote) + '</p>' : '') +
        (g.exam ? '<p class="adm-line">آزمون/گزینش: ' + esc(g.exam) + '</p>' : '') +
        (g.note ? '<p class="adm-line">' + esc(g.note) + '</p>' : '') +
        (g.url ? '<a class="adm-link" href="' + esc(g.url) + '" target="_blank" rel="noopener">صفحهٔ پذیرش رسمی</a>' : '') +
        (!hasDetail ? '<p class="adm-line soft">جزئیات پذیرش این مؤسسه هنوز ثبت نشده؛ از راهنمای عمومی بالا یا صفحهٔ رسمی استفاده کنید.</p>' : '') +
        '</article>';
    }).join('') || '<div class="adm-empty">مؤسسه‌ای با این فیلتر نبود.</div>';
  }

  $('#adm-guide-q').addEventListener('input', function (e) { guideState.q = e.target.value; renderGuide(); });
  wrap.querySelectorAll('[data-adm-group]').forEach(function (b) {
    b.addEventListener('click', function () {
      wrap.querySelectorAll('[data-adm-group]').forEach(function (x) { x.classList.remove('is-active'); });
      b.classList.add('is-active');
      guideState.group = b.getAttribute('data-adm-group');
      renderGuide();
    });
  });

  /* ---------- documents and checklist ---------- */
  var D = window.ADMISSION_DOCS;
  var docsRendered = false;
  var CHECK_KEY = 'otrish_admission_checklist_v1';

  function tableHtml(rows, head) {
    return '<div class="adm-mini-table"><table>' +
      (head ? '<thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>' : '') +
      '<tbody>' + rows.map(function (r) {
        return '<tr>' + (head ? '' : '<th>' + esc(r[0]) + '</th>') +
          (head ? r : r.slice(1)).map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function listHtml(items, cls) {
    return '<ul class="' + (cls || '') + '">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  }

  function loadChecks() {
    try { return JSON.parse(localStorage.getItem(CHECK_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveChecks(list) {
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function updateProgress() {
    var p = $('#adm-check-progress');
    if (!p || !D) return;
    var total = 0;
    D.checklist.forEach(function (g) { total += g.items.length; });
    var done = document.querySelectorAll('#adm-checklist input:checked').length;
    p.innerHTML = '<b>' + fa(done) + '</b> از ' + fa(total) + ' مورد آماده است';
    p.style.setProperty('--p', total ? Math.round(done * 100 / total) : 0);
  }

  function renderChecklist() {
    var box = $('#adm-checklist');
    if (!box) return;
    var checked = loadChecks();
    var total = 0, done = 0;
    D.checklist.forEach(function (g) {
      g.items.forEach(function () { total++; });
    });
    done = checked.length;
    var html = [];
    D.checklist.forEach(function (g, gi) {
      html.push('<div class="adm-check-group"><h4>' + esc(g.g) + '</h4>');
      g.items.forEach(function (it, ii) {
        var id = 'c' + gi + '-' + ii;
        html.push('<label class="adm-check"><input type="checkbox" data-check="' + id + '"' + (checked.indexOf(id) >= 0 ? ' checked' : '') + '><span>' + esc(it) + '</span></label>');
      });
      html.push('</div>');
    });
    box.innerHTML = html.join('');
    var p = $('#adm-check-progress');
    if (p) {
      p.innerHTML = '<b>' + fa(done) + '</b> از ' + fa(total) + ' مورد آماده است';
      p.style.setProperty('--p', total ? Math.round(done * 100 / total) : 0);
    }
  }

  function renderDocs() {
    if (!D) {
      $('#adm-docs').innerHTML = '<div class="adm-empty">راهنمای مدارک بارگذاری نشد.</div>';
      return;
    }
    if (docsRendered) return;
    var b = D.byDegree;
    var html = [];

    html.push('<section class="adm-gblock"><h3>سه پروندهٔ جدا</h3><div class="adm-dossiers">' +
      D.dossiers.map(function (d, i) {
        return '<div><span>' + fa(i + 1) + '</span><h4>' + esc(d.t) + '</h4><p>' + esc(d.d) + '</p></div>';
      }).join('') + '</div><p class="adm-line soft">' + esc(D.meta.note) + '</p></section>');

    html.push('<section class="adm-gblock"><h3>مدارک عمومی</h3>' +
      tableHtml(D.generalDocs, ['مدرک', 'کاربرد', 'توضیح']) + '</section>');

    var lg = D.language;
    if (lg) {
      html.push('<section class="adm-gblock"><h3>' + esc(lg.title) + '</h3>' +
        tableHtml(lg.levels, ['سطح', 'کاربرد']) +
        '<h4>انگلیسی</h4>' + tableHtml(lg.english, ['مقطع', 'سطح معمول']) +
        '<h4>آزمون‌های مورد قبول</h4>' + tableHtml(lg.tests, ['زبان', 'آزمون‌ها']) +
        listHtml(lg.notes, 'adm-rules') + '</section>');
    }

    [['bachelor', 'کارشناسی (Bachelor)'], ['master', 'کارشناسی ارشد (Master)'], ['phd', 'دکتری (PhD)']].forEach(function (x) {
      var d = b[x[0]];
      html.push('<section class="adm-gblock"><h3>' + esc(x[1]) + '</h3><div class="adm-gdocs">' +
        '<div><h4>مدارک تحصیلی</h4>' + listHtml(d.edu) + '</div>' +
        '<div><h4>مدارک هویتی و تکمیلی</h4>' + listHtml(d.extra) + '</div></div>' +
        '<p class="adm-line soft">' + esc(d.warn) + '</p></section>');
    });

    html.push('<section class="adm-gblock"><h3>FH و دانشگاه خصوصی — مدارک اضافی</h3>' +
      tableHtml(D.institutionExtras, ['مؤسسه یا رشته', 'مدارک اضافی']) + '</section>');

    var l = D.legalisation;
    html.push('<section class="adm-gblock"><h3>تأیید مدارک ایران (تأیید کامل دیپلماتیک)</h3>' +
      tableHtml(l.which, ['مقطع', 'مدارکی که تأیید می‌شود']) +
      '<ol class="adm-steps">' + l.steps.map(function (s) { return '<li><b>' + esc(s[0]) + '</b><br>' + esc(s[1]) + '</li>'; }).join('') + '</ol>' +
      '<p class="adm-line">' + esc(l.change) + '</p>' +
      listHtml(l.consulate, 'adm-rules') +
      '<p class="adm-line no">' + esc(l.warn) + '</p></section>');

    var r = D.residence;
    html.push('<section class="adm-gblock"><h3>اقامت دانشجویی — مدارک</h3>' +
      tableHtml(r.checklist, ['مدرک', 'توضیح']) + '</section>');
    html.push('<section class="adm-gblock"><h3>تمکن مالی ۲۰۲۶</h3>' + tableHtml(r.money, ['گروه', 'مبلغ ماهانه']) +
      listHtml(r.notes, 'adm-rules') + '<p class="adm-line">' + esc(r.insurance) + '</p><p class="adm-line">' + esc(r.police) + '</p></section>');

    var lc = D.languageCourse;
    html.push('<section class="adm-gblock"><h3>دورهٔ زبان و اقامت</h3><p class="adm-line no">' + esc(lc.text) + '</p>' +
      '<h4>مواردی که می‌تواند مبنای اقامت باشد</h4>' + listHtml(lc.ok) + '</section>');

    html.push('<section class="adm-gblock"><h3>زمان‌بندی پیشنهادی</h3>' + tableHtml(D.timeline, ['زمان', 'اقدام']) + '</section>');

    html.push('<section class="adm-gblock"><h3>چک‌لیست آماده‌سازی پرونده</h3>' +
      '<div class="adm-progress" id="adm-check-progress"></div>' +
      '<div id="adm-checklist" class="adm-checklist"></div>' +
      '<div class="adm-form__foot"><button class="btn btn--ghost" type="button" id="adm-check-reset">پاک کردن علامت‌ها</button>' +
      '<span class="adm-hint">علامت‌ها در همین مرورگر ذخیره می‌شوند.</span></div></section>');

    html.push('<section class="adm-gblock"><h3>منابع رسمی</h3><div class="adm-src">' +
      D.sources.map(function (s) { return '<a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(s[0]) + '<span>' + esc(s[2]) + '</span></a>'; }).join('') + '</div></section>');

    $('#adm-docs').innerHTML = html.join('');
    docsRendered = true;
    renderChecklist();

    $('#adm-checklist').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-check]');
      if (!cb) return;
      var list = loadChecks();
      var id = cb.getAttribute('data-check');
      if (cb.checked) { if (list.indexOf(id) < 0) list.push(id); } else { list = list.filter(function (x) { return x !== id; }); }
      saveChecks(list);
      updateProgress();
    });
    $('#adm-check-reset').addEventListener('click', function () {
      document.querySelectorAll('#adm-checklist input:checked').forEach(function (cb) { cb.checked = false; });
      saveChecks([]);
      updateProgress();
    });
  }

  /* ---------- bank ---------- */
  var bankState = { q: '', degree: '', type: '', lang: '', limit: 60 };
  var FLAG_FA = { E: 'آزمون استعداد', A: 'فرآیند پذیرش', Z: 'آزمون تکمیلی' };

  function bankList() {
    var q = norm(bankState.q);
    return P.filter(function (p) {
      if (bankState.degree && p[4] !== bankState.degree) return false;
      if (bankState.type && U[p[2]].type !== bankState.type) return false;
      if (bankState.lang && (p[6] || '').indexOf(bankState.lang) < 0) return false;
      if (!q) return true;
      return norm(p[1] + ' ' + U[p[2]].name + ' ' + p[3] + ' ' + (p[5] || '')).indexOf(q) >= 0;
    });
  }

  function bankDetail(p) {
    var u = U[p[2]];
    var rows = [
      ['دانشگاه', u.name + ' — ' + (TYPE_FA[u.type] || u.type || 'نامشخص') + ' · ' + p[3]],
      ['رشته', p[1] + ' · ' + (p[9] || '')],
      ['مقطع و مدت', (DEGREE_FA[p[4]] || p[4]) + (p[8] ? ' · ' + p[8] : '')],
      ['زبان تدریس', p[6] ? p[6].split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join(' / ') : 'نامشخص'],
      ['سطح زبان رسمی', p[12] || 'در صفحهٔ رسمی نیامده'],
      ['مدرک پذیرفته‌شده', p[13] || '—'],
      ['شهریهٔ ترم', p[7] == null ? 'در صفحهٔ رسمی نیامده' : money(p[7])],
      ['ددلاین', p[14] ? dateFa(p[14]) : 'نامشخص'],
      ['منبع داده', SCOPE_FA[p[15]] || 'پیدا نشد'],
      ['شرط ورود', (p[11] || '').split('').map(function (f) { return FLAG_FA[f] || f; }).join(' · ') || 'در صفحهٔ رسمی نیامده']
    ];
    var html = rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('');
    if (p[17]) html += '<p class="adm-line soft">' + esc(p[17]) + '</p>';
    html += '<a class="adm-apply" href="' + esc(applyUrl(u.name, p[10])) + '" target="_blank" rel="noopener">لینک اپلای این دانشگاه</a>';
    var src = p[16] || p[10];
    if (src) html += '<a href="' + esc(src) + '" target="_blank" rel="noopener">صفحهٔ منبع</a>';
    return html;
  }

  function renderBank() {
    var list = bankList();
    $('#adm-bank-count').textContent = fa(list.length.toLocaleString('en-US')) + ' رشته';
    $('#adm-bank-list').innerHTML = list.slice(0, bankState.limit).map(function (p, i) {
      var u = U[p[2]];
      var di = p[14] ? deadlineInfo(p[14]) : null;
      return '<article class="adm-row"><div><b>' + esc(p[1]) + '</b><span>' + esc(u.name) + '</span></div>' +
        '<div class="adm-row__meta"><span>' + (DEGREE_FA[p[4]] || p[4]) + '</span><span>' + esc(p[3]) + '</span>' +
        '<span>' + (p[6] ? p[6].split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join('/') : '—') + '</span>' +
        '<span>' + money(p[7]) + '</span>' +
        '<span>' + (p[12] ? 'سطح ' + esc(p[12]) : 'سطح زبان نامشخص') + '</span>' +
        '<span>' + (p[14] ? 'ددلاین ' + esc(p[14]) : 'ددلاین نامشخص') + '</span>' +
        (di ? '<span class="adm-dl ' + di.cls + '">' + esc(di.label) + '</span>' : '') + '</div>' +
        '<div class="adm-row__act"><button type="button" class="btn btn--ghost" data-bank-more="' + i + '">جزئیات</button>' +
        '<a class="adm-apply" href="' + esc(applyUrl(u.name, p[10])) + '" target="_blank" rel="noopener">اپلای</a>' +
        '<a href="' + esc(p[10]) + '" target="_blank" rel="noopener">صفحهٔ رشته</a></div>' +
        '<div class="adm-bank__detail" data-bank-detail="' + i + '" hidden>' + bankDetail(p) + '</div></article>';
    }).join('') || '<div class="adm-empty">نتیجه‌ای نبود.</div>';
    if (list.length > bankState.limit) {
      $('#adm-bank-list').innerHTML += '<button type="button" class="btn btn--ghost adm-more" id="adm-more">نمایش بیشتر (' + fa(list.length - bankState.limit) + ' رشتهٔ دیگر)</button>';
      $('#adm-more').addEventListener('click', function () { bankState.limit += 80; renderBank(); });
    }
  }

  $('#adm-bank-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-bank-more]');
    if (!b) return;
    var d = document.querySelector('[data-bank-detail="' + b.getAttribute('data-bank-more') + '"]');
    if (!d) return;
    d.hidden = !d.hidden;
    b.textContent = d.hidden ? 'جزئیات' : 'بستن';
  });

  $('#adm-bank-xlsx').addEventListener('click', function () {
    var list = bankList();
    var rows = [['دانشگاه', 'شهر', 'نوع دانشگاه', 'رشته', 'مقطع', 'گروه رشته', 'زبان تدریس', 'شهریهٔ ترم (یورو)', 'مدت', 'سطح زبان', 'مدرک پذیرفته‌شده', 'ددلاین', 'منبع داده', 'شرط ورود', 'لینک رسمی']];
    list.forEach(function (p) {
      var u = U[p[2]];
      rows.push([u.name, p[3], TYPE_FA[u.type] || u.type || '', p[1], DEGREE_FA[p[4]] || p[4], p[9] || '',
        p[6] ? p[6].split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join(' / ') : '',
        p[7] == null ? '' : p[7], p[8] || '', p[12] || '', p[13] || '', p[14] ? dateFa(p[14]) : '',
        SCOPE_FA[p[15]] || '', (p[11] || '').split('').map(function (f) { return FLAG_FA[f] || f; }).join(' · '), p[16] || p[10] || '']);
    });
    saveBlob(xlsxBlob(rows, 'پذیرش اتریش'), 'otrish-admission-bank-' + list.length + '.xlsx');
  });
  $('#adm-bank-pdf').addEventListener('click', function () { printSheet(bankPrintHtml()); });
  $('#adm-bank-q').addEventListener('input', function (e) { bankState.q = e.target.value; bankState.limit = 60; renderBank(); });
  $('#adm-bank-degree').addEventListener('change', function (e) { bankState.degree = e.target.value; bankState.limit = 60; renderBank(); });
  $('#adm-bank-type').addEventListener('change', function (e) { bankState.type = e.target.value; bankState.limit = 60; renderBank(); });
  $('#adm-bank-lang').addEventListener('change', function (e) { bankState.lang = e.target.value; bankState.limit = 60; renderBank(); });
  renderBank();

  /* ---------- dashboard ---------- */
  var OD = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><path d="M16 5.6a3 3 0 0 1 0 5.6"/><path d="M17.5 20c0-2.4-1-4.1-2.5-5.1"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5"/><path d="M5.5 10v8m4-8v8m5-8v8m4-8v8"/><path d="M3 20h18"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z"/><path d="M4 20.5V5.5"/><path d="M8 7h8M8 11h6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m11 3 1.7 4.4L17 9.1l-4.3 1.7L11 15l-1.7-4.2L5 9.1l4.3-1.7Z"/><path d="M18 14.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4m4 4V8m4 8v-6"/></svg>',
    docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h10"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5s1.5-1.5 1.5-5.5"/><path d="M10 18a2.2 2.2 0 0 0 4 0"/></svg>',
    grad: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 5l9 4.5-9 4.5Z"/><path d="M6.5 11.7V16c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4.3"/></svg>',
    cap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 5l9 4.5-9 4.5Z"/><path d="M7 12v4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-4"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="8" fill="none"/><path d="M12 8v4.2l2.6 1.6"/></svg>'
  };

  function odTypeGroup(type) {
    if (type === 'Universität') return 0;
    if (type === 'Fachhochschule') return 1;
    if (type === 'Privatuniversität' || type === 'Privathochschule') return 2;
    if (type === 'Pädagogische Hochschule') return 3;
    return 4;
  }
  var OD_TYPES = [
    ['دانشگاه‌های دولتی', '#2c6bb0'],
    ['علوم کاربردی (FH)', '#d7263d'],
    ['خصوصی', '#e0a63b'],
    ['تربیت معلم', '#6b4bb5'],
    ['سایر', '#12a06a']
  ];

  function odWeekday(d) {
    try { return d.toLocaleDateString('fa-IR', { weekday: 'short' }); } catch (e) { return ''; }
  }
  function odLatest(list) {
    return (list || []).slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })[0] || null;
  }
  function odTop(f) {
    if (!f) return null;
    return filePrograms(f).slice().sort(function (a, b) { return b.score - a.score; })[0] || null;
  }
  function odFollow(f) {
    if (f.follow === 'done') return { cls: 'done', label: 'بررسی‌شده' };
    if (f.follow === 'progress') return { cls: 'prog', label: 'در حال بررسی' };
    return { cls: 'wait', label: 'در انتظار بررسی' };
  }
  function odInitials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '؟';
    return (parts[0].charAt(0) + (parts[1] ? parts[1].charAt(0) : '')).toUpperCase();
  }
  function odBankProgram(name, univ) {
    var n = norm(name), u = norm(univ);
    for (var i = 0; i < P.length; i++) {
      if (norm(P[i][1]) === n && norm((U[P[i][2]] || {}).name) === u) return P[i];
    }
    return null;
  }
  function odBankCoverage() {
    var tot = P.length, dl = 0, lang = 0, fee = 0, link = 0;
    P.forEach(function (p) {
      if (p[14]) dl++;
      if (p[12]) lang++;
      if (p[7] != null) fee++;
      if (p[10]) link++;
    });
    return { tot: tot, dl: dl, lang: lang, fee: fee, link: link, pct: tot ? Math.round((dl + lang + fee + link) * 100 / (tot * 4)) : 0 };
  }
  function odChartSvg(list) {
    var W = 640, H = 170, padL = 10, padR = 10, padT = 18, padB = 24;
    var days = [], today = new Date();
    today.setHours(0, 0, 0, 0);
    for (var i = 6; i >= 0; i--) { var d = new Date(today); d.setDate(d.getDate() - i); days.push({ d: d, n: 0 }); }
    (list || []).forEach(function (f) {
      var d = new Date(f.createdAt);
      if (isNaN(d)) return;
      d.setHours(0, 0, 0, 0);
      days.forEach(function (x) { if (x.d.getTime() === d.getTime()) x.n++; });
    });
    var max = 1;
    days.forEach(function (x) { if (x.n > max) max = x.n; });
    var step = (W - padL - padR) / (days.length - 1);
    var pts = days.map(function (x, i) {
      return { x: padL + i * step, y: H - padB - (x.n / max) * (H - padT - padB), n: x.n, d: x.d };
    });
    var line = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var area = 'M' + pts[0].x + ',' + (H - padB) + ' L' + line.replace(/ /g, ' L') + ' L' + pts[pts.length - 1].x + ',' + (H - padB) + ' Z';
    var grid = [0, 1, 2].map(function (i) {
      var y = padT + (H - padT - padB) * i / 2;
      return '<line class="grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>';
    }).join('');
    var dots = pts.map(function (p) {
      return '<circle class="dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.4"><title>' + esc(odWeekday(p.d)) + ': ' + fa(p.n) + ' پرونده</title></circle>' +
        '<text class="val" x="' + p.x.toFixed(1) + '" y="' + (p.y - 8).toFixed(1) + '" text-anchor="middle">' + (p.n ? fa(p.n) : '') + '</text>' +
        '<text class="lbl" x="' + p.x.toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + esc(odWeekday(p.d)) + '</text>';
    }).join('');
    return '<svg class="oadm-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="پرونده‌های ثبت‌شده در هفت روز گذشته">' +
      '<defs><linearGradient id="oadmFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c6bb0" stop-opacity=".22"/><stop offset="1" stop-color="#2c6bb0" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path class="area" d="' + area + '"/><polyline class="line" points="' + line + '"/>' + dots + '</svg>';
  }

  function renderDash() {
    var root = document.getElementById('oadm-root');
    if (!root) return;
    var files = filesCache || [];
    var pending = files.filter(function (f) { return f.follow !== 'done'; }).length;
    var weekAgo = Date.now() - 7 * 86400000;
    var fresh = files.filter(function (f) { return +new Date(f.createdAt) > weekAgo; }).length;
    var cov = odBankCoverage();
    var last = odLatest(files);
    var top = odTop(last);
    var bp = top ? odBankProgram(top.name, top.univ) : null;
    var uniObj = top ? U.filter(function (u) { return norm(u.name) === norm(top.univ); })[0] : null;
    var todayLabel = '';
    try { todayLabel = new Date().toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { todayLabel = ''; }

    var byType = [0, 0, 0, 0, 0];
    U.forEach(function (u) { byType[odTypeGroup(u.type)]++; });
    var segs = [], acc = 0, totalU = U.length || 1;
    byType.forEach(function (n, i) {
      if (!n) return;
      var from = acc * 100 / totalU, to = (acc + n) * 100 / totalU;
      segs.push(OD_TYPES[i][1] + ' ' + from.toFixed(2) + '% ' + to.toFixed(2) + '%');
      acc += n;
    });
    var legend = OD_TYPES.map(function (t, i) {
      if (!byType[i]) return '';
      return '<li><i style="background:' + t[1] + '"></i>' + t[0] + '<b>' + fa(Math.round(byType[i] * 100 / totalU)) + '٪</b></li>';
    }).join('');

    var nav = [
      ['dashboard', OD.home, 'داشبورد'],
      ['files', OD.users, 'مدیریت متقاضیان'],
      ['bank', OD.bank, 'بانک دانشگاه‌ها'],
      ['bank', OD.book, 'رشته‌ها و مقاطع'],
      ['match', OD.spark, 'ارزیابی هوشمند'],
      ['guide', OD.cap, 'راهنمای مؤسسه‌ها'],
      ['docs', OD.docs, 'مدارک و چک‌لیست'],
      ['files', OD.chart, 'گزارش‌ها']
    ].map(function (n) {
      return '<button type="button" data-adm-view="' + n[0] + '"' + (n[0] === 'dashboard' ? ' class="is-active"' : '') + '>' + n[1] + '<span>' + n[2] + '</span></button>';
    }).join('');

    var suggest;
    if (top) {
      var degree = bp ? (DEGREE_FA[bp[4]] || bp[4] || '—') : '—';
      var lang = bp && bp[6] ? bp[6].split(',').filter(Boolean).map(function (c) { return LANG_FA[c] || c; }).join(' / ') : 'نامشخص';
      suggest = '<div class="oadm-suggest">' +
        '<div style="flex:1;min-width:0">' +
        '<span class="oadm-suggest__badge">مناسب‌ترین گزینه برای ' + esc(last.name) + '</span>' +
        '<div class="oadm-suggest__uni"><span class="oadm-seal">' + OD.cap + '</span><div><b>' + esc(top.univ) + '</b>' +
        '<span>' + esc(uniObj ? [uniObj.city, TYPE_FA[uniObj.type] || uniObj.type].filter(Boolean).join(' · ') : '') + '</span></div></div>' +
        '<ul>' +
        '<li>رشته: ' + esc(top.name) + '</li>' +
        '<li>مقطع: ' + esc(degree) + '</li>' +
        (top.deadline ? '<li>مهلت: ' + esc(dateFa(top.deadline)) + ' (' + esc(top.info ? top.info.label : '') + ')</li>' : '<li>مهلت: در بانک ثبت نشده</li>') +
        '<li>زبان تدریس: ' + esc(lang) + '</li>' +
        '</ul></div>' +
        '<div class="oadm-score" style="--p:' + (top.score || 0) + '"><b>' + fa(top.score) + '٪</b><span>تطبیق</span></div>' +
        '</div>' +
        '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:auto">' +
        '<a class="oadm-card__link" style="margin:0" href="' + esc(applyUrl(top.univ, top.url)) + '" target="_blank" rel="noopener">شروع درخواست پذیرش ↖</a>' +
        '<button type="button" class="oadm-card__link" data-oadm-open="' + esc(last.code) + '">مشاهدهٔ اطلاعات کامل پرونده ←</button></div>';
    } else {
      suggest = '<div class="oadm-empty-sm">هنوز پروندهٔ تحصیلی ذخیره نشده است. بعد از ثبت فرم ارزیابی و ذخیرهٔ پرونده، سامانه مناسب‌ترین دانشگاه و رشته را خودکار اینجا نشان می‌دهد.</div>';
    }

    var people = files.slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 5).map(function (f) {
      var t = odTop(f), st = odFollow(f);
      return '<li><span class="av">' + esc(odInitials(f.name)) + '</span><div class="nm"><b>' + esc(f.name) + '</b><span>' +
        esc((FIELDS_FA[f.field] || f.field || 'رشته نامشخص') + ' · ' + (DEGREE_FA[f.target] || f.target || '')) + '</span></div>' +
        (t ? '<span class="oadm-chipx done">' + fa(t.score) + '٪</span>' : '') +
        '<span class="oadm-chipx ' + st.cls + '">' + st.label + '</span></li>';
    }).join('');

    var acts = [];
    files.forEach(function (f) {
      if (f.createdAt) acts.push({ at: new Date(f.createdAt), ic: 'blue', t: 'پروندهٔ «' + f.name + '» ثبت شد' });
      if (f.finalAt) acts.push({ at: new Date(f.finalAt), ic: 'green', t: 'پروندهٔ «' + f.name + '» نهایی شد' });
      if (f.check && f.check.at) acts.push({ at: new Date(f.check.at), ic: 'amber', t: 'بررسی خودکار مهلت‌های «' + f.name + '»' });
    });
    if (weeklyAt) acts.push({ at: new Date(weeklyAt), ic: 'amber', t: 'اجرای بررسی خودکار هفتگی سامانه' });
    acts = acts.filter(function (a) { return !isNaN(a.at); }).sort(function (a, b) { return b.at - a.at; }).slice(0, 5);
    var actHtml = acts.map(function (a) {
      var ic = a.ic === 'green' ? '<span class="ic g">' + OD.check + '</span>' : a.ic === 'amber' ? '<span class="ic a">' + OD.clock + '</span>' : '<span class="ic">' + OD.docs + '</span>';
      return '<li>' + ic + '<div>' + esc(a.t) + '<time>' + esc(a.at.toLocaleDateString('fa-IR')) + ' — ' + esc(a.at.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })) + '</time></div></li>';
    }).join('');

    var allDl = [];
    files.forEach(function (f) {
      filePrograms(f).forEach(function (r) {
        if (r.info && r.info.days >= 0) allDl.push({ r: r, f: f });
      });
    });
    allDl.sort(function (a, b) { return a.r.info.days - b.r.info.days; });
    var seen = {};
    allDl = allDl.filter(function (x) {
      var k = norm(x.r.name) + '|' + norm(x.r.univ);
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    }).slice(0, 4);
    var dlHtml = allDl.map(function (x) {
      var d = firstIso(x.r.deadline) || new Date();
      return '<li><span class="dt"><b>' + fa(d.getDate()) + '</b><span>' + esc(d.toLocaleDateString('fa-IR', { month: 'short' })) + '</span></span>' +
        '<div class="nm"><b>' + esc(x.r.univ) + '</b><span>' + esc(x.r.name) + '</span></div>' +
        '<em class="' + x.r.info.cls + '">' + esc(x.r.info.label) + '</em></li>';
    }).join('');

    var meter = '';
    if (last) {
      var gpa = Math.max(0, Math.min(20, Number(last.gpa) || 0));
      var deLabel = ['ندارد', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'][Number(last.de) || 0] || '—';
      var enLabel = ['ندارد', 'A1', 'A2', 'B1', 'B2', 'C1/C2', 'C2'][Number(last.en) || 0] || '—';
      meter = '<div class="oadm-meter">' +
        '<div><span>معدل</span><span class="bar"><i style="width:' + (gpa * 5) + '%"></i></span><b>' + fa(gpa) + ' از ۲۰</b></div>' +
        '<div><span>آلمانی</span><span class="bar"><i style="width:' + ((Number(last.de) || 0) * 100 / 6) + '%"></i></span><b>' + esc(deLabel) + '</b></div>' +
        '<div><span>انگلیسی</span><span class="bar"><i style="width:' + ((Number(last.en) || 0) * 100 / 6) + '%"></i></span><b>' + esc(enLabel) + '</b></div>' +
        '<div><span>بودجه</span><span class="bar"><i style="width:' + Math.min(100, (Number(last.budget) || 0) * 100 / 20000) + '%"></i></span><b>' + money(last.budget) + '</b></div>' +
        '</div>';
    }

    var trackN = { study: 0, work: 0, family: 0, finance: 0 };
    var jobN = 0;
    files.forEach(function (f) {
      var t = trackOf(f);
      trackN[t] = (trackN[t] || 0) + 1;
      if (t === 'work' && isJobSearchFile(f)) jobN++;
    });
    var trackRows = [
      ['study', 'all', 'تحصیلی', trackN.study || 0, 'ck'],
      ['work', 'work', 'RWR و اقامت کاری', Math.max(0, (trackN.work || 0) - jobN), 'ck'],
      ['work', 'jobsearch', 'جست‌وجوی کار', jobN, 'ck wait'],
      ['family', 'all', 'پیوست خانواده', trackN.family || 0, 'ck'],
      ['finance', 'all', 'تمکن مالی و استارتاپ', trackN.finance || 0, 'ck']
    ].map(function (r) {
      return '<li role="link" tabindex="0" data-adm-route="' + r[0] + '" data-adm-sub="' + r[1] + '" style="cursor:pointer" title="دیدن فهرست پرونده‌های ' + esc(r[2]) + '">' +
        '<span class="' + r[4] + '">' + (r[4] === 'ck wait' ? OD.clock : OD.check) + '</span>' + esc(r[2]) +
        '<b>' + fa(r[3].toLocaleString('en-US')) + '</b><span aria-hidden="true" style="margin-inline-start:3px;font-size:11px;color:#8a9aa3">←</span></li>';
    }).join('');

    var stat = [
      ['blue', OD.users, fa(files.length.toLocaleString('en-US')), 'پروندهٔ ثبت‌شده', fresh ? fa(fresh) + ' در ۷ روز گذشته' : 'در ۷ روز گذشته: —'],
      ['green', OD.docs, fa(pending.toLocaleString('en-US')), 'در انتظار بررسی', pending ? 'نیازمند اقدام کارشناس' : 'همه بررسی شده‌اند'],
      ['amber', OD.bank, fa(U.length.toLocaleString('en-US')), 'دانشگاه در بانک', fa((byType[0] || 0).toLocaleString('en-US')) + ' دانشگاه دولتی'],
      ['violet', OD.book, fa(P.length.toLocaleString('en-US')), 'رشتهٔ ثبت‌شده', fa(cov.dl.toLocaleString('en-US')) + ' رشته با مهلت']
    ].map(function (s) {
      return '<div class="oadm-stat"><span class="oadm-stat__ic ' + s[0] + '">' + s[1] + '</span><div><b>' + s[2] + '</b><span>' + s[3] + '</span><em class="' + (s[4].indexOf('—') >= 0 ? 'muted' : '') + '">' + s[4] + '</em></div></div>';
    }).join('');

    root.innerHTML = [
      '<aside class="oadm-side">',
      '<div class="oadm-brand"><span class="oadm-brand__logo">' + OD.grad + '</span><div><b>Otrish</b><span>AI Admission</span></div></div>',
      '<p class="oadm-side__sub">سامانهٔ هوشمند پذیرش تحصیلی اتریش</p>',
      '<nav class="oadm-nav" aria-label="بخش‌های سامانهٔ پذیرش">' + nav + '</nav>',
      '<div class="oadm-side__flag"><i class="oadm-flag"></i><p>اتریش‌نشین · پذیرش تحصیلی ۲۰۲۷</p><span class="oadm-side__quote">Study in Austria</span></div>',
      '<button type="button" class="oadm-logout" data-oadm-logout>' + OD.logout + '<span>خروج از حساب</span></button>',
      '</aside>',
      '<div class="oadm-main">',
      '<div class="oadm-top">',
      '<span class="oadm-user"><span class="oadm-user__av">مد</span><div><b>مدیر سامانه</b><span>دسترسی کامل</span></div></span>',
      '<label class="oadm-search">' + OD.search + '<input id="oadm-search" type="search" placeholder="جست‌وجوی متقاضی، رشته یا دانشگاه…" aria-label="جست‌وجو"></label>',
      '<div class="oadm-tools"><span class="oadm-date">' + OD.calendar + esc(todayLabel) + '</span>',
      '<button type="button" class="oadm-bell" data-oadm-bell aria-label="پرونده‌های در انتظار بررسی" title="پرونده‌های در انتظار بررسی">' + OD.bell + (pending ? '<em>' + fa(pending) + '</em>' : '') + '</button></div>',
      '</div>',
      '<div class="oadm-hero"><img src="/assets/hero_vienna_skyline_1794833632801-CiObR0zZ.webp" alt="نمای شهر وین" loading="lazy">',
      '<div class="oadm-hero__in"><h3>Otrish AI Admission</h3>',
      '<p>آیندهٔ تحصیلی شما در معتبرترین دانشگاه‌های اتریش — ارزیابی خودکار پروندهٔ متقاضی با بانک رسمی رشته‌ها و مهلت‌های پذیرش.</p>',
      '<a href="#oadm-suggest">مدیریت پذیرش هوشمند ←</a></div></div>',
      '<div class="oadm-stats">' + stat + '</div>',
      '<div class="oadm-grid">',
      '<section class="oadm-card"><h4>' + OD.chart + 'وضعیت جمع‌آوری اطلاعات دانشگاه‌ها</h4>',
      '<div class="oadm-donut"><div class="oadm-donut__ring" style="--p:' + cov.pct + ';--c:' + (cov.pct >= 70 ? '#12a06a' : cov.pct >= 40 ? '#e0a63b' : '#d7263d') + '"><b>' + fa(cov.pct) + '٪</b><span>تکمیل</span></div>',
      '<ul class="oadm-checks">',
      '<li><span class="ck">' + OD.check + '</span>رشته‌های بانک<b>' + fa(P.length) + '</b></li>',
      '<li><span class="ck">' + OD.check + '</span>دانشگاه‌ها<b>' + fa(U.length) + '</b></li>',
      '<li><span class="ck">' + OD.check + '</span>رشته با مهلت<b>' + fa(cov.dl) + '</b></li>',
      '<li><span class="ck wait">' + OD.clock + '</span>رشته با سطح زبان<b>' + fa(cov.lang) + '</b></li>',
      '</ul></div>',
      '<p class="oadm-card__stamp">' + OD.clock + 'آخرین به‌روزرسانی بانک: ' + esc(DATA.meta.crawledAt ? dateFa(DATA.meta.crawledAt) : 'نامشخص') + '</p></section>',
      '<section class="oadm-card"><h4>' + OD.users + 'پرونده‌ها بر اساس مسیر</h4>',
      '<p class="oadm-card__sub">مسیر «جست‌وجوی کار» جدا از RWR و اقامت کاری شمرده می‌شود.</p>',
      '<ul class="oadm-checks">' + trackRows + '</ul></section>',
      '<section class="oadm-card oadm-card--wide"><h4>' + OD.chart + 'آمار کلی سامانه</h4>',
      '<p class="oadm-card__sub">پرونده‌های ثبت‌شده در هفت روز گذشته</p>' + odChartSvg(files) + '</section>',
      '<section class="oadm-card" id="oadm-suggest"><h4>' + OD.spark + 'پیشنهاد هوشمند دانشگاه</h4>',
      '<p class="oadm-card__sub">بر اساس معدل، رشتهٔ تحصیلی و سطح زبان ذخیره‌شده در پرونده</p>' + suggest + '</section>',
      '<section class="oadm-card"><h4>' + OD.users + 'متقاضیان اخیر</h4>',
      (people ? '<ul class="oadm-people">' + people + '</ul>' : '<div class="oadm-empty-sm">هنوز متقاضی‌ای ثبت نشده است.</div>'),
      '<button type="button" class="oadm-card__link" data-adm-view="files">همهٔ پرونده‌ها ←</button></section>',
      '<section class="oadm-card"><h4>' + OD.chart + 'آخرین فعالیت‌ها</h4>',
      (actHtml ? '<ul class="oadm-act">' + actHtml + '</ul>' : '<div class="oadm-empty-sm">فعالیتی ثبت نشده است.</div>') + '</section>',
      '<section class="oadm-card"><h4>' + OD.bank + 'توزیع دانشگاه‌ها</h4>',
      '<div class="oadm-dist"><div class="oadm-dist__ring" style="background:conic-gradient(' + segs.join(',') + ')"><b>' + fa(U.length) + '</b><span>دانشگاه</span></div>',
      '<ul class="oadm-legend">' + legend + '</ul></div></section>',
      '<section class="oadm-card"><h4>' + OD.spark + 'تحلیل هوشمند پرونده</h4>',
      (last ? '<div class="oadm-analyze"><div class="oadm-analyze__who"><b>' + esc(last.name) + '</b><span>' + esc(FIELDS_FA[last.field] || last.field || '') + '</span></div>' +
        '<div class="oadm-score" style="--p:' + (top ? top.score : 0) + '"><b>' + fa(top ? top.score : 0) + '٪</b><span>تطبیق</span></div></div>' + meter +
        '<p class="oadm-card__sub">' + fa((last.results || []).length) + ' رشته برای این پرونده ارزیابی شده است.</p>' : '<div class="oadm-empty-sm">برای تحلیل، اول یک پروندهٔ متقاضی ذخیره کنید.</div>') + '</section>',
      '<section class="oadm-card"><h4>' + OD.calendar + 'تقویم مهلت پذیرش</h4>',
      (dlHtml ? '<ul class="oadm-dl-list">' + dlHtml + '</ul>' : '<div class="oadm-empty-sm">مهلت نزدیکی برای پرونده‌های ثبت‌شده پیدا نشد.</div>'),
      '<button type="button" class="oadm-card__link" data-adm-view="files">دیدن مهلت همهٔ پرونده‌ها ←</button></section>',
      '</div>',
      '<p class="oadm-note">این سامانه فقط برای مدیر است. ارزیابی بر پایهٔ بانک رسمی Studienwahl.at انجام می‌شود و تضمین پذیرش نیست؛ مهلت‌ها پیش از اقدام روی صفحهٔ رسمی دانشگاه بررسی شوند.</p>',
      '</div>'
    ].join('');

    var search = root.querySelector('#oadm-search');
    if (search) search.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var q = search.value.trim();
      setAdmView('files');
      var box = document.querySelector('#adm-files-q');
      if (box) { box.value = q; box.dispatchEvent(new Event('input')); }
    });
    function goRoute(el) {
      var t = el.getAttribute('data-adm-route');
      var sub = el.getAttribute('data-adm-sub');
      if (!t || !ADM_TRACKS.some(function (x) { return x.id === t; })) return;
      activeTrack = t;
      activeSub = (sub === 'work' || sub === 'jobsearch') ? sub : 'all';
      ['#adm-files-target', '#adm-files-field', '#adm-files-follow', '#adm-files-path'].forEach(function (s) {
        var el2 = $(s);
        if (el2) el2.value = '';
      });
      if ($('#adm-files-group')) $('#adm-files-group').value = 'none';
      if ($('#adm-files-sort')) $('#adm-files-sort').value = 'newest';
      if ($('#adm-files-q')) $('#adm-files-q').value = '';
      renderTrackBar();
      fillFileFilters();
      renderFiles();
      saveFileView();
      setAdmView('files');
    }
    root.onclick = function (e) {
      var route = e.target.closest('[data-adm-route]');
      if (route) { goRoute(route); return; }
      var open = e.target.closest('[data-oadm-open]');
      if (open) {
        openFile = open.getAttribute('data-oadm-open');
        setAdmView('files');
        renderFiles();
        return;
      }
      if (e.target.closest('[data-oadm-bell]')) { setAdmView('files'); return; }
      if (e.target.closest('[data-oadm-logout]')) {
        var out = document.getElementById('logout');
        if (out) out.click();
      }
    };
    root.onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var route = e.target.closest && e.target.closest('[data-adm-route]');
      if (!route) return;
      e.preventDefault();
      goRoute(route);
    };
  }
})();
