/* ─────────────────────────────────────────────────────────────
   اتریش‌نشین — فرم ارزیابی مرحله‌ای (۶ گام، تطبیق با روش مهاجرت)
   ذخیرهٔ خودکار در مرورگر + ارسال به /api/requests
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var form = document.getElementById('assessForm');
  if (!form) return;

  var STORE = 'otrish-assessment-2026';
  var TOTAL = 7;
  var step = 1;
  var saved = {};

  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  var cover = document.getElementById('cover');
  var wizard = document.getElementById('wizard');
  var done = document.getElementById('done');
  var startBtn = document.getElementById('startBtn');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var submitBtn = document.getElementById('submitBtn');
  var stepLabel = document.getElementById('stepLabel');
  var stepTitle = document.getElementById('stepTitle');
  var progressFill = document.getElementById('progressFill');
  var progressBar = document.getElementById('progressBar');
  var dots = document.getElementById('dots');
  var summaryBox = document.getElementById('summary');
  var estimateBox = document.getElementById('estimate');
  var estimateBadge = document.getElementById('estimateBadge');
  var estimateList = document.getElementById('estimateList');
  var formError = document.getElementById('formError');
  var trackCode = document.getElementById('trackCode');

  var TITLES = ['هدف و مسیر', 'دربارهٔ شما', 'تحصیلات و سابقه', 'زبان و مدارک', 'توان مالی و شرایط مسیر', 'اطلاعات مالی و حقوقی', 'تماس و ارسال'];
  var GOAL_LABELS = {
    work: 'کار و اقامت کاری',
    study: 'تحصیل',
    family: 'پیوستن به خانواده',
    investment: 'سرمایه‌گذاری و کسب‌وکار',
    artist: 'هنرمند و فرهنگی',
    asylum: 'پناهجویی',
    unsure: 'هنوز مطمئن نیستم'
  };

  /* ── سال تولد ── */
  (function fillYears() {
    var sel = document.getElementById('birthYear');
    if (!sel) return;
    var now = new Date().getFullYear();
    var first = now - 18;
    for (var y = first; y >= 1940; y--) {
      var o = document.createElement('option');
      o.value = String(y);
      o.textContent = String(y);
      sel.appendChild(o);
    }
  })();

  /* ── نقطه‌های پیشرفت ── */
  (function buildDots() {
    if (!dots) return;
    for (var i = 1; i <= TOTAL; i++) {
      var b = document.createElement('i');
      b.dataset.dot = String(i);
      dots.appendChild(b);
    }
  })();

  /* ── بازیابی ذخیره ── */
  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      saved = JSON.parse(raw) || {};
      Object.keys(saved).forEach(function (name) {
        var value = saved[name];
        var els = form.querySelectorAll('[name="' + name + '"]');
        if (!els.length) return;
        if (els[0].type === 'radio') {
          els.forEach(function (el) { el.checked = el.value === String(value); });
        } else if (els[0].type === 'checkbox') {
          els[0].checked = !!value;
        } else {
          els[0].value = value;
        }
      });
      if (Object.keys(saved).length && startBtn) {
        startBtn.innerHTML = 'ادامهٔ ارزیابی <span aria-hidden="true">←</span>';
      }
    } catch (e) { /* ذخیرهٔ خراب نادیده گرفته می‌شود */ }
    syncConditionals();
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(collect()));
    } catch (e) { /* حافظه پر یا حالت خصوصی */ }
  }

  function collect() {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.name === 'company_website' || el.disabled) return;
      if (el.type === 'radio') {
        if (el.checked) data[el.name] = el.value;
      } else if (el.type === 'checkbox') {
        data[el.name] = el.checked ? 1 : 0;
      } else {
        data[el.name] = el.value.trim();
      }
    });
    return data;
  }

  function val(name) {
    var data = collect();
    return data[name] == null ? '' : String(data[name]);
  }

  function goal() { return val('goal'); }

  /* ── نمایش شرطی پرسش‌ها ── */
  function syncConditionals() {
    var g = goal();
    var show = {
      'goal-study': g === 'study',
      'goal-work': g === 'work',
      'goal-investment': g === 'investment',
      'certificate-yes': val('certificate') === 'yes',
      'austriaHistory-yes': val('austriaHistory') === 'yes'
    };
    form.querySelectorAll('[data-for]').forEach(function (el) {
      el.hidden = !show[el.dataset.for];
      if (el.hidden) {
        var input = el.querySelector('input,select,textarea');
        if (input) input.disabled = true;
      } else {
        var field = el.querySelector('input,select,textarea');
        if (field) field.disabled = false;
      }
    });
    form.querySelectorAll('[data-branch]').forEach(function (el) {
      el.hidden = el.dataset.branch !== g;
    });
    var asylum = document.getElementById('asylumNotice');
    if (asylum) asylum.hidden = g !== 'asylum';
    showSmartNotices();
    if (step >= 5) updateEstimate();
  }

  function showSmartNotices() {
    var age = ageOf();
    var ageNotice = document.getElementById('ageNotice');
    if (ageNotice) {
      if (!age) {
        ageNotice.hidden = true;
      } else if (age > 55) {
        ageNotice.hidden = false;
        ageNotice.textContent = 'سن بالای ۵۵ سال برای مسیر RWR امتیاز کمی دارد؛ اما مسیرهایی مثل بلوکارت با قرارداد کاری یا تمکن مالی مستقل همچنان قابل بررسی است.';
      } else if (age > 45) {
        ageNotice.hidden = false;
        ageNotice.textContent = 'در مسیرهای امتیازی، سن بالای ۴۵ سال بخشی از امتیاز را کم می‌کند. داشتن جاب‌آفر یا مدرک معادل‌سازی‌شده این ضعف را جبران می‌کند.';
      } else {
        ageNotice.hidden = true;
      }
    }

    var langNotice = document.getElementById('langNotice');
    if (langNotice) {
      var g = goal();
      var german = val('german');
      var lowGerman = german === 'none' || german === 'A1' || german === 'A2';
      if (g === 'work' && lowGerman) {
        langNotice.hidden = false;
        langNotice.textContent = 'بدون آلمانی B1، مسیر RWR و مشاغل کمبود محدود می‌شود؛ اما بلوکارت با قرارداد کاری انگلیسی‌زبان و مسیرهای تخصصی IT همچنان بررسی‌شدنی است.';
      } else if (g === 'study' && !val('admission')) {
        langNotice.hidden = false;
        langNotice.textContent = 'برای ویزای تحصیلی، پذیرش دانشگاه یا کالج زبان اولین قدم است؛ نبود آلمانی مانع پذیرش انگلیسی‌زبان نیست.';
      } else {
        langNotice.hidden = true;
      }
    }
  }

  function ageOf() {
    var y = Number(val('birthYear'));
    if (!y) return 0;
    return new Date().getFullYear() - y;
  }

  /* ── گام‌ها ── */
  function setStep(n) {
    step = Math.min(TOTAL, Math.max(1, n));
    panels.forEach(function (p) {
      p.classList.toggle('is-active', Number(p.dataset.step) === step);
    });
    stepLabel.textContent = 'گام ' + toFa(step) + ' از ' + toFa(TOTAL);
    stepTitle.textContent = TITLES[step - 1];
    var pct = Math.round((step / TOTAL) * 100);
    progressFill.style.width = pct + '%';
    progressBar.setAttribute('aria-valuenow', String(pct));
    prevBtn.style.visibility = step === 1 ? 'hidden' : 'visible';
    nextBtn.hidden = step === TOTAL;
    submitBtn.hidden = step !== TOTAL;
    Array.prototype.forEach.call(dots.children, function (d, i) {
      d.classList.toggle('is-on', i + 1 === step);
    });
    if (step === TOTAL) buildSummary();
    if (step === 5) updateEstimate();
    formError.hidden = true;
    var active = panels[step - 1];
    if (active) {
      var focusable = active.querySelector('input:not([type=hidden]),select,textarea');
      if (focusable) setTimeout(function () { focusable.focus({ preventScroll: true }); }, 60);
      var top = active.getBoundingClientRect().top + window.scrollY - 112;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
    save();
  }

  function toFa(n) {
    return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
  }

  /* ── اعتبارسنجی ── */
  function mark(el, bad) {
    var field = el.closest('.field') || el.closest('.consent');
    if (field) field.classList.toggle('is-invalid', !!bad);
  }

  function validateStep(n) {
    var errors = [];
    var data = collect();

    if (n === 1) {
      if (!data.goal) errors.push('هدف اصلی مهاجرت را انتخاب کنید.');
      if (!data.timeline) errors.push('زمان‌بندی مورد نظر را انتخاب کنید.');
    }
    if (n === 2) {
      if (!data.fullName || data.fullName.length < 3) errors.push('نام و نام خانوادگی را کامل وارد کنید.');
      if (!data.birthYear) errors.push('سال تولد را انتخاب کنید.');
    }
    if (n === 3) {
      if (!data.education) errors.push('بالاترین مدرک تحصیلی را انتخاب کنید.');
      if (!data.experience) errors.push('سابقهٔ کار مرتبط را انتخاب کنید.');
    }
    if (n === TOTAL) {
      var phone = String(data.phone || '').replace(/[\s\-()]/g, '');
      if (!/^\+?\d{10,15}$/.test(phone)) errors.push('شمارهٔ موبایل را با کد کشور و به‌صورت صحیح وارد کنید (مثلاً +989120000000).');
      if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.push('ایمیل وارد‌شده معتبر نیست.');
      if (!data.consent) errors.push('برای ارسال، تأیید محرمانگی اطلاعات را تیک بزنید.');
    }

    if (errors.length) {
      formError.textContent = errors.join(' ');
      formError.hidden = false;
      var active = panels[n - 1];
      var firstBad = active.querySelector('.is-invalid') || active.querySelector('input,select,textarea');
      if (firstBad) firstBad.focus({ preventScroll: false });
      return false;
    }
    formError.hidden = true;
    return true;
  }

  /* ── برآورد اولیه ── */
  function updateEstimate() {
    if (!estimateBox) return;
    var d = collect();
    var g = d.goal || 'unsure';
    var age = ageOf();
    var score = 0;
    var points = [];
    var missing = 0;

    function add(cond, good, mid, msgGood, msgMid, msgBad) {
      if (cond === 'good') { score += good; points.push(msgGood); }
      else if (cond === 'mid') { score += mid; points.push(msgMid); }
      else { points.push(msgBad); }
    }

    if (g === 'study') {
      add(d.admission === 'yes' ? 'good' : d.admission === 'progress' ? 'mid' : 'bad', 30, 15,
        'پذیرش دانشگاه یا مؤسسه دارید؛ این قوی‌ترین نقطهٔ پروندهٔ تحصیلی است.',
        'پذیرش در جریان است؛ برای ویزا باید نهایی شود.',
        'هنوز پذیرش ندارید؛ اولین قدم، دریافت پذیرش یا ثبت‌نام کالج زبان است.');
      add(Number(d.funds) >= 3 ? 'good' : Number(d.funds) === 2 ? 'mid' : 'bad', 25, 12,
        'تمکن مالی برای پوشش سال اول تحصیل مناسب به نظر می‌رسد.',
        'تمکن مالی متوسط است؛ برای برخی شهرها باید تقویت شود.',
        'تمکن مالی کم است؛ اثبات پوشش هزینه‌های تحصیل و زندگی ضروری است.');
      add(d.gap === '0' || d.gap === '2' ? 'good' : d.gap === '5' ? 'mid' : 'bad', 20, 10,
        'گپ تحصیلی کوتاه است و باعث مشکل نمی‌شود.',
        'گپ تحصیلی چندساله است؛ انگیزه‌نامهٔ منسجم لازم است.',
        'گپ تحصیلی بالا شانس ویزا را کم می‌کند؛ مسیر کالج زبان یا پذیرش هدفمند توصیه می‌شود.');
      missing += d.admission === 'yes' ? 0 : 1;
    } else if (g === 'family') {
      add(d.sponsorStatus === 'citizen' || d.sponsorStatus === 'pr' || d.sponsorStatus === 'bluecard' ? 'good' : d.sponsorStatus === 'temp' ? 'mid' : 'bad', 30, 14,
        'وضعیت اقامت فرد مقیم، مسیر الحاق خانواده را باز می‌کند.',
        'اقامت موقت فرد مقیم، شرایط را محدودتر می‌کند اما غیرممکن نیست.',
        'وضعیت اقامت فرد مقیم باید مشخص شود؛ بدون آن ارزیابی دقیق نیست.');
      add(Number(d.sponsorIncome) >= 2500 ? 'good' : Number(d.sponsorIncome) >= 1600 ? 'mid' : 'bad', 25, 12,
        'درآمد فرد مقیم برای تعهد مالی خانواده مناسب است.',
        'درآمد فرد مقیم مرزی است؛ مدارک تکمیلی لازم است.',
        'درآمد فرد مقیم برای پوشش خانواده کافی به نظر نمی‌رسد.');
      add(d.housing === 'yes' ? 'good' : d.housing === 'progress' ? 'mid' : 'bad', 15, 8,
        'مسکن مناسب دارید؛ یکی از شروط کلیدی الحاق خانواده.',
        'مسکن در حال آماده‌سازی است.',
        'مسکن مناسب هنوز تأمین نشده؛ باید پیش از اقدام مشخص شود.');
    } else if (g === 'investment') {
      add(Number(d.capital) >= 30000 ? 'good' : Number(d.capital) >= 15000 ? 'mid' : 'bad', 30, 14,
        'سرمایهٔ در دسترس برای مسیر کارآفرینی یا تمکن مالی مناسب است.',
        'سرمایه محدود است؛ مسیرهای کم‌هزینه‌تر هم بررسی می‌شود.',
        'سرمایهٔ کافی ثبت نشده؛ مسیرهای جایگزین با هزینهٔ کمتر بررسی می‌شود.');
      add(d.businessPlan === 'yes' ? 'good' : d.businessPlan === 'draft' ? 'mid' : 'bad', 20, 10,
        'بیزینس‌پلن آماده، پروندهٔ سرمایه‌گذاری را تقویت می‌کند.',
        'بیزینس‌پلن در دست تهیه است.',
        'بدون بیزینس‌پلن، مسیر کارآفرینی ضعیف می‌شود.');
      missing += d.businessPlan === 'yes' ? 0 : 1;
    } else if (g === 'artist') {
      add(d.portfolio === 'strong' ? 'good' : d.portfolio === 'basic' ? 'mid' : 'bad', 30, 14,
        'پورتفولیوی حرفه‌ای، شانس مسیر هنری NAG §43a را بالا می‌برد.',
        'نمونه‌کارها باید منسجم‌تر شوند.',
        'بدون نمونه‌کار، پروندهٔ هنری ضعیف است.');
      add(d.culturalContract === 'yes' ? 'good' : d.culturalContract === 'progress' ? 'mid' : 'bad', 20, 10,
        'دعوت‌نامه یا قرارداد فرهنگی دارید.',
        'قرارداد فرهنگی در حال مذاکره است.',
        'دعوت‌نامهٔ فرهنگی هنوز وجود ندارد.');
    } else {
      /* کار / نامشخص / پناهجویی */
      add(age && age <= 35 ? 'good' : age && age <= 45 ? 'mid' : 'bad', 20, 10,
        'سن شما برای مسیرهای امتیازی اتریش مناسب است.',
        'سن شما در محدودهٔ متوسط امتیازدهی است.',
        'سن بالای ۴۵ سال در مسیر RWR امتیاز کمتری دارد؛ جاب‌آفر و مدرک معادل جبران‌کننده است.');
      add(d.education === 'master' || d.education === 'phd' || d.education === 'bachelor' ? 'good' : d.education === 'vocational' ? 'mid' : 'bad', 20, 10,
        'مدرک دانشگاهی شما مسیر بلوکارت و RWR را باز می‌کند.',
        'مدرک فنی‌وحرفه‌ای برای برخی مسیرهای کارگری مناسب است.',
        'بدون مدرک دانشگاهی، مسیرهای امتیازی محدودتر می‌شود.');
      add(Number(d.experience) >= 3 ? 'good' : Number(d.experience) >= 1 ? 'mid' : 'bad', 15, 8,
        'سابقهٔ کار مرتبط دارید.',
        'سابقهٔ کار محدود است.',
        'سابقهٔ کار مرتبط ثبت نشده است.');
      add(d.german === 'B1' || d.german === 'B2' || d.german === 'C1' ? 'good' : d.german === 'A2' ? 'mid' : 'bad', 15, 7,
        'سطح آلمانی شما برای مسیرهای کاری مناسب است.',
        'آلمانی پایه دارید؛ تا B1 فاصله دارید.',
        'بدون آلمانی B1، گزینه‌ها به بلوکارت و مشاغل انگلیسی‌زبان محدود می‌شود.');
      add(d.jobOffer === 'yes' || d.shortage === 'yes' ? 'good' : d.jobOffer === 'progress' ? 'mid' : 'bad', 15, 7,
        'قرارداد کاری یا تخصص کمبود، شانس شما را به‌شدت بالا می‌برد.',
        'مذاکرهٔ کاری در جریان است.',
        'بدون جاب‌آفر یا تخصص کمبود، مسیر کاری کندتر می‌شود.');
      add(Number(d.funds) >= 3 ? 'good' : Number(d.funds) === 2 ? 'mid' : 'bad', 15, 7,
        'تمکن مالی شما برای شروع پرونده کافی است.',
        'تمکن مالی متوسط است.',
        'تمکن مالی کم است؛ برنامهٔ مالی باید تقویت شود.');
      missing += d.jobOffer === 'yes' ? 0 : 1;
      missing += d.german === 'B1' || d.german === 'B2' || d.german === 'C1' ? 0 : 1;
    }

    if (Number(d.funds) <= 1) missing += 1;
    if (d.recognition === 'no' && (g === 'work' || g === 'study')) missing += 1;

    var status = score >= 70 ? 'ok' : score >= 45 ? 'warn' : 'no';
    var label = status === 'ok' ? 'شرایط امیدوارکننده' : status === 'warn' ? 'قابل بررسی با تقویت پرونده' : 'نیازمند بازنگری مسیر';
    estimateBadge.textContent = label;
    estimateBadge.dataset.tone = status === 'ok' ? 'good' : status === 'no' ? 'low' : 'warn';
    estimateList.innerHTML = points.slice(0, 4).map(function (p) { return '<li>' + escapeHtml(p) + '</li>'; }).join('');
    estimateBox.hidden = false;
    estimateBox.dataset.status = status;
    estimateBox.dataset.missing = String(missing);
    estimateBox.dataset.score = String(score);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── خلاصه ── */
  function buildSummary() {
    var d = collect();
    var rows = [];
    rows.push('<li><b>هدف:</b> ' + escapeHtml(GOAL_LABELS[d.goal] || '—') + '</li>');
    if (d.city) rows.push('<li><b>شهر:</b> ' + escapeHtml(d.city) + '</li>');
    if (d.timeline) rows.push('<li><b>زمان‌بندی:</b> ' + escapeHtml(d.timeline) + '</li>');
    if (d.birthYear) rows.push('<li><b>سن:</b> ' + toFa(ageOf()) + ' سال</li>');
    if (d.education) rows.push('<li><b>مدرک:</b> ' + escapeHtml(labelOf(d.education, EDUCATION_LABELS)) + '</li>');
    if (d.german) rows.push('<li><b>زبان آلمانی:</b> ' + escapeHtml(d.german === 'none' ? 'بدون آلمانی' : d.german) + '</li>');
    if (d.marital) rows.push('<li><b>وضعیت تأهل:</b> ' + escapeHtml(labelOf(d.marital, MARITAL_LABELS)) + '</li>');
    summaryBox.innerHTML = '<h3>خلاصهٔ درخواست شما</h3><ul>' + rows.join('') + '</ul>';
  }

  var EDUCATION_LABELS = { diploma: 'دیپلم', vocational: 'کاردانی / فنی‌وحرفه‌ای', bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکترا', none: 'بدون مدرک دانشگاهی' };
  var MARITAL_LABELS = { single: 'مجرد', married: 'متأهل', registered: 'هم‌باشی ثبت‌شده', divorced: 'جدا شده' };
  function labelOf(v, map) { return map[v] || v || '—'; }

  /* ── ارسال ── */
  function buildMessage(d) {
    var parts = [];
    parts.push('هدف: ' + (GOAL_LABELS[d.goal] || '—'));
    if (d.city) parts.push('شهر: ' + d.city);
    if (d.timeline) parts.push('زمان: ' + d.timeline);
    if (ageOf()) parts.push('سن: ' + ageOf());
    if (d.education) parts.push('مدرک: ' + labelOf(d.education, EDUCATION_LABELS));
    if (d.job) parts.push('تخصص: ' + d.job);
    if (d.german) parts.push('آلمانی: ' + d.german);
    if (d.english) parts.push('انگلیسی: ' + d.english);
    if (d.note) parts.push('یادداشت: ' + d.note);
    return parts.join(' · ').slice(0, 300);
  }

  function submit() {
    if (!validateStep(TOTAL)) return;
    var d = collect();
    if (d.company_website) return; /* honeypot */

    var estimate = estimateBox.dataset || {};
    var status = estimate.status || 'warn';
    var score = Number(estimate.score || 0);
    var missing = Number(estimate.missing || 0);
    var code = 'ASA-' + String(Date.now()).slice(-6);
    var phone = String(d.phone || '').replace(/[\s\-()]/g, '');

    var profile = {
      goal: d.goal, city: d.city, timeline: d.timeline, birthYear: d.birthYear,
      nationality: d.nationality, residence: d.residence, marital: d.marital,
      children: d.children, spouseJoins: d.spouseJoins, education: d.education,
      studyField: d.studyField, recognition: d.recognition, job: d.job,
      experience: d.experience, shortage: d.shortage, german: d.german,
      english: d.english, certificate: d.certificate, admission: d.admission,
      gap: d.gap, jobOffer: d.jobOffer, funds: d.funds, income: d.income,
      capital: d.capital, businessPlan: d.businessPlan, company: d.company,
      relation: d.relation, sponsorStatus: d.sponsorStatus, sponsorIncome: d.sponsorIncome,
      housing: d.housing, portfolio: d.portfolio, culturalContract: d.culturalContract,
      austriaHistory: d.austriaHistory, contactMethod: d.contactMethod,
      contactTime: d.contactTime, email: d.email, newsletter: d.newsletter,
      workRoute: d.workRoute, investmentRoute: d.investmentRoute, landline: d.landline,
      priorApplication: d.priorApplication, university: d.university,
      insuredYears: d.insuredYears, license: d.license, salary: d.salary,
      rwrCheck: d.rwrCheck, studyLevel: d.studyLevel, targetUniversity: d.targetUniversity,
      gpa: d.gpa, afterStudy: d.afterStudy, management: d.management, mvp: d.mvp,
      accelerator: d.accelerator, targetMarket: d.targetMarket, companyName: d.companyName,
      staff: d.staff, directorInAustria: d.directorInAustria, legalAdvisor: d.legalAdvisor,
      marriageDocs: d.marriageDocs, netIncome: d.netIncome, passiveIncome: d.passiveIncome,
      cash: d.cash, capitalSource: d.capitalSource, healthInsurance: d.healthInsurance,
      rentalContract: d.rentalContract, criminalRecord: d.criminalRecord,
      taxKnowledge: d.taxKnowledge, otherResidence: d.otherResidence,
      schengenRejection: d.schengenRejection, residenceGoal: d.residenceGoal,
      lifeAbroad: d.lifeAbroad, strengths: d.strengths, whyAustria: d.whyAustria,
      howHeard: d.howHeard, meetingType: d.meetingType,
      gender: d.gender, certificateName: d.certificateName,
      businessField: d.businessField, austriaHistoryNote: d.austriaHistoryNote
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'در حال ثبت…';
    formError.hidden = true;

    fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: d.fullName,
        phone: phone,
        email: d.email || '',
        message: buildMessage(d),
        route: GOAL_LABELS[d.goal] || '',
        routeId: d.goal,
        routeTitle: GOAL_LABELS[d.goal] || '',
        status: status,
        code: code,
        score: score,
        need: null,
        docsMissing: missing,
        profile: profile
      })
    }).then(function (res) {
      return res.json().then(function (body) { return { ok: res.ok, body: body }; });
    }).then(function (out) {
      if (!out.ok || !out.body || out.body.ok !== true) {
        throw new Error((out.body && out.body.error) || 'submit_failed');
      }
      try { localStorage.removeItem(STORE); } catch (e) {}
      trackCode.textContent = out.body.code || code;
      var waDone = document.getElementById('waDone');
      if (waDone) {
        waDone.href = 'https://wa.me/436889763256?text=' + encodeURIComponent('سلام، درخواست ارزیابی من در اتریش‌نشین با کد ' + (out.body.code || code) + ' ثبت شد. می‌خواهم درباره نتیجه صحبت کنم.');
      }
      var mailNote = document.getElementById('mailNote');
      if (mailNote) mailNote.hidden = !(d.email && d.email.indexOf('@') > 0);
      wizard.hidden = true;
      done.hidden = false;
      done.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = 'ثبت و ارسال';
      formError.innerHTML = 'ارسال خودکار انجام نشد. لطفاً یک بار دیگر تلاش کنید یا همین حالا در واتساپ پیام بدهید: ' +
        '<a href="https://wa.me/436889763256?text=' + encodeURIComponent('سلام، هنگام ارسال فرم ارزیابی در اتریش‌نشین به مشکل برخوردم. لطفاً راهنمایی کنید.') + '" target="_blank" rel="noopener">+43 688 976 3256</a>';
      formError.hidden = false;
    });
  }

  /* ── رویدادها ── */
  if (startBtn) {
    startBtn.addEventListener('click', function () {
      cover.hidden = true;
      wizard.hidden = false;
      setStep(1);
    });
  }

  nextBtn.addEventListener('click', function () {
    if (validateStep(step)) setStep(step + 1);
  });

  prevBtn.addEventListener('click', function () {
    setStep(step - 1);
  });

  form.addEventListener('input', function (e) {
    if (e.target && e.target.closest('.field, .consent')) {
      var field = e.target.closest('.field, .consent');
      field.classList.remove('is-invalid');
    }
    save();
    syncConditionals();
  });

  form.addEventListener('change', function () {
    save();
    syncConditionals();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    submit();
  });

  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && step < TOTAL) {
      e.preventDefault();
      if (validateStep(step)) setStep(step + 1);
    }
  });

  loadSaved();
  if (wizard && !wizard.hidden) setStep(1);
})();
