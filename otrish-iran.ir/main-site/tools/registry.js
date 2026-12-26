/* جعبه‌ابزار اتریش — فهرست ابزارها، فیلدها و محاسبه‌ها.
   همهٔ محاسبه‌ها سمت مرورگر و بدون درخواست شبکه انجام می‌شوند.
   ارقام بر پایهٔ قوانین ۲۰۲۶ و «تخمینی» هستند؛ مرجع رسمی اداره‌هاست. */
(function () {
  'use strict';

  var fa = function (v) {
    if (typeof v !== 'number' || !isFinite(v)) return String(v == null ? '' : v);
    return Math.round(v).toLocaleString('fa-IR');
  };
  var money = function (v) { return fa(v) + ' €'; };
  var pct = function (v) { return (Math.round(v * 10) / 10).toLocaleString('fa-IR') + '٪'; };
  var iso = function (d) { return d.toISOString().slice(0, 10); };
  var faDate = function (d) {
    try { return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(d); } catch (e) { return iso(d); }
  };
  var days = function (a, b) { return Math.round((b - a) / 86400000); };

  /* مالیات بر درآمد اتریش ۲۰۲۶ (پله‌ها) */
  function incomeTax(annual) {
    var b = [[13308, 0], [21617, 0.2], [35836, 0.3], [69166, 0.4], [103072, 0.48], [Infinity, 0.5]];
    var tax = 0, prev = 0;
    for (var i = 0; i < b.length; i++) {
      var top = Math.min(annual, b[i][0]);
      if (top > prev) tax += (top - prev) * b[i][1];
      prev = b[i][0];
      if (annual <= b[i][0]) break;
    }
    return Math.max(0, tax);
  }

  var TOOLS = [
    /* ---------------- اقامت و ویزا ---------------- */
    {
      slug: 'residence-checklist',
      cat: 'اقامت و ویزا',
      icon: 'check',
      img: '/assets/tool-cards/tool-residence-checklist-austria-2026-lite.webp',
      title: 'چک‌لیست گام‌به‌گام اقامت',
      desc: 'مدارک لازم برای اولین درخواست اقامت را بر اساس هدف (کار، تحصیل، خانواده) فهرست می‌کند و پیشرفت شما را نگه می‌دارد.',
      seo: 'برای اولین درخواست اقامت در اتریش چه مدارکی لازم است؟ این چک‌لیست تعاملی مدارک را بر اساس هدف (کار، تحصیل، خانواده) فهرست می‌کند و پیشرفت شما را نگه می‌دارد.',
      fields: [
        { key: 'purpose', label: 'هدف اقامت', type: 'select', options: [['work', 'کار (RWR / کارت آبی)'], ['study', 'تحصیل'], ['family', 'الحاق به خانواده'], ['self', 'تمکن مالی (خودحمایتی)']], value: 'work' },
        { key: 'members', label: 'تعداد اعضای خانواده (بدون خودتان)', type: 'number', value: 0, min: 0, max: 6 }
      ],
      run: function (v) {
        var base = ['فرم درخواست امضا شده', 'گذرنامهٔ معتبر + کپی تمام صفحه‌ها', 'عکس بیومتریک تازه (۴۵×۳۵)', 'بیمهٔ درمانی معتبر برای اتریش', 'اثبات محل سکونت (Meldezettel یا قرارداد اجاره)', 'گواهی عدم سوءپیشینهٔ کشور مبدأ (ترجمهٔ رسمی)'];
        var by = {
          work: ['قرارداد کار یا پیشنهاد شغلی (Dienstvertrag)', 'تأییدیهٔ کارفرما برای AMS (Arbeitsmarktservice)', 'مدرک تحصیلی و ارزیابی آن (ENIC NARIC)', 'گواهی زبان آلمانی/انگلیسی در حد شغل'],
          study: ['پذیرش دانشگاه (Zulassungsbescheid)', 'اثبات پرداخت شهریه یا معافیت', 'تمکن مالی سالانه (حدود ۱۲٬۰۰۰ €)', 'مدرک زبان (آلمانی یا انگلیسی)'],
          family: ['سند ازدواج یا تولد با ترجمهٔ رسمی و آپستیل', 'اثبات درآمد و مسکن کافی سرپرست', 'رضایت‌نامهٔ حضانت برای کودکان', 'کارت اقامت سرپرست'],
          self: ['اثبات تمکن مالی (موجودی بانکی یا درآمد ماهانه)', 'بیمهٔ درمانی پوشش کامل', 'برنامهٔ اقامت و محل سکونت', 'تعهد عدم اشتغال (در این نوع اقامت)']
        };
        var extra = [];
        for (var i = 0; i < Number(v.members || 0); i++) extra.push('مدارک هویتی و بیمهٔ عضو خانوادهٔ ' + fa(i + 1));
        return { checklist: base.concat(by[v.purpose] || []).concat(extra), note: 'این فهرست عمومی است؛ ادارهٔ MA35 وین یا ادارهٔ ایالت ممکن است مدرک دیگری هم بخواهد.' };
      }
    },
    {
      slug: 'rwr-points',
      cat: 'اقامت و ویزا',
      icon: 'star',
      img: '/assets/tool-cards/tool-rwr-points-austria-2026.webp',
      title: 'امتیاز کارت قرمز-سفید-قرمز (RWR)',
      desc: 'امتیاز شما برای کارت RWR را بر اساس مدرک، سابقهٔ کار، زبان، سن و شغل کمبود حساب می‌کند.',
      seo: 'کارت قرمز-سفید-قرمز (RWR) برای کار در اتریش حد نصاب ۵۵ امتیاز دارد. امتیاز خود را بر اساس مدرک، سابقهٔ کار، زبان آلمانی، سن و شغل کمبود با این ابزار حساب کنید.',
      fields: [
        { key: 'edu', label: 'بالاترین مدرک', type: 'select', options: [['phd', 'دکتری'], ['master', 'کارشناسی ارشد'], ['bachelor', 'کارشناسی'], ['apprentice', 'فنی‌وحرفه‌ای / کارآموزی'], ['school', 'دیپلم']], value: 'master' },
        { key: 'exp', label: 'سابقهٔ کار مرتبط', type: 'select', options: [['0', 'کمتر از ۲ سال'], ['2', '۲ تا ۴ سال'], ['5', '۵ تا ۹ سال'], ['10', '۱۰ سال و بیشتر']], value: '5' },
        { key: 'german', label: 'سطح آلمانی', type: 'select', options: [['a1', 'A1'], ['a2', 'A2'], ['b1', 'B1'], ['b2', 'B2'], ['c1', 'C1']], value: 'b1' },
        { key: 'english', label: 'انگلیسی B2 یا بهتر', type: 'select', options: [['no', 'خیر'], ['yes', 'بله']], value: 'yes' },
        { key: 'age', label: 'سن', type: 'select', options: [['1', 'زیر ۳۰'], ['2', '۳۰ تا ۳۵'], ['3', '۳۶ تا ۴۰'], ['4', 'بالای ۴۰']], value: '2' },
        { key: 'shortage', label: 'شغل شما در فهرست کمبود اتریش است؟', type: 'select', options: [['no', 'خیر'], ['yes', 'بله']], value: 'yes' },
        { key: 'austria', label: 'سابقهٔ کار یا تحصیل در اتریش', type: 'select', options: [['no', 'خیر'], ['yes', 'بله']], value: 'no' }
      ],
      run: function (v) {
        var edu = { phd: 40, master: 35, bachelor: 30, apprentice: 25, school: 20 }[v.edu];
        var exp = { '0': 0, '2': 12, '5': 20, '10': 25 }[v.exp];
        var lang = { a1: 10, a2: 15, b1: 20, b2: 25, c1: 30 }[v.german];
        var age = { '1': 30, '2': 25, '3': 15, '4': 5 }[v.age];
        var total = edu + exp + lang + (v.english === 'yes' ? 10 : 0) + age + (v.shortage === 'yes' ? 30 : 0) + (v.austria === 'yes' ? 10 : 0);
        return {
          rows: [
            ['مدرک تحصیلی', fa(edu)], ['سابقهٔ کار', fa(exp)], ['زبان آلمانی', fa(lang)],
            ['انگلیسی', fa(v.english === 'yes' ? 10 : 0)], ['سن', fa(age)],
            ['شغل کمبود', fa(v.shortage === 'yes' ? 30 : 0)], ['سابقه در اتریش', fa(v.austria === 'yes' ? 10 : 0)]
          ],
          headline: fa(total) + ' امتیاز',
          verdict: total >= 55 ? 'بالای حد نصاب ۵۵ امتیاز — برای کارت RWR واجد شرایط هستید.' : 'زیر حد نصاب ۵۵ امتیاز؛ با ارتقای زبان یا مدرک قابل جبران است.',
          ok: total >= 55,
          note: 'حد نصاب کارت RWR در ۲۰۲۶ برای مسیر «سایر مشاغل کلیدی» ۵۵ امتیاز است؛ برای «نیروی متخصص بسیار واجد شرایط» ۷۰ امتیاز لازم است.'
        };
      }
    },
    {
      slug: 'graduation-residence',
      cat: 'اقامت و ویزا',
      icon: 'cap',
      img: '/assets/tool-cards/tool-graduation-residence-austria-2026.webp',
      title: 'اقامت فارغ‌التحصیلان اتریش',
      desc: 'بررسی می‌کند با مدرک فعلی‌تان کدام مسیر اقامت پس از تحصیل برای شما باز است و چه مهلتی دارید.',
      seo: 'فارغ‌التحصیلان دانشگاه‌های اتریش ۱۲ ماه فرصت دارند کار پیدا کنند. این ابزار مسیر اقامت پس از تحصیل و تبدیل به کارت RWR یا کارت آبی را نشان می‌دهد.',
      fields: [
        { key: 'degree', label: 'مدرک', type: 'select', options: [['bachelor', 'کارشناسی'], ['master', 'کارشناسی ارشد'], ['phd', 'دکتری']], value: 'master' },
        { key: 'months', label: 'چند ماه از فارغ‌التحصیلی گذشته؟', type: 'number', value: 3, min: 0, max: 36 },
        { key: 'job', label: 'پیشنهاد شغلی دارید؟', type: 'select', options: [['no', 'خیر'], ['yes', 'بله']], value: 'no' }
      ],
      run: function (v) {
        var paths = [];
        paths.push(v.job === 'yes' ? 'کارت آبی یا RWR با پیشنهاد شغلی — سریع‌ترین مسیر.' : 'ویزای جست‌وجوی کار (Jobseeker) تا ۱۲ ماه برای پیدا کردن شغل.');
        if (v.degree !== 'bachelor') paths.push('کارت RWR «فارغ‌التحصیل» با ۱۲ ماه اقامت برای جست‌وجوی کار.');
        if (v.months > 12) paths.push('بیش از ۱۲ ماه گذشته؛ باید مسیر شغلی یا تحصیلی تازه انتخاب شود.');
        return { list: paths, note: 'مهلت درخواست تبدیل اقامت تحصیلی به جست‌وجوی کار معمولاً پیش از پایان کارت دانشجویی است؛ دیرکرد باعث وقفهٔ اقامت می‌شود.' };
      }
    },
    {
      slug: 'residence-deadline',
      cat: 'اقامت و ویزا',
      icon: 'clock',
      img: '/assets/tool-cards/tool-residence-deadline-austria-2026.webp',
      title: 'مهلت تمدید اقامت',
      desc: 'تاریخ انقضای کارت اقامت را وارد کنید تا زمان مناسب درخواست تمدید و روزهای باقی‌مانده را ببینید.',
      seo: 'تمدید کارت اقامت باید پیش از پایان اعتبار درخواست شود. با این ابزار تاریخ انقضای کارت خود را وارد کنید تا زمان مناسب درخواست تمدید و هشدار دیرکرد را ببینید.',
      fields: [
        { key: 'expiry', label: 'تاریخ انقضای کارت اقامت', type: 'date', value: '' },
        { key: 'office', label: 'ادارهٔ مربوطه', type: 'select', options: [['ma35', 'MA35 وین'], ['state', 'ادارهٔ ایالت (BH)']], value: 'ma35' }
      ],
      run: function (v) {
        if (!v.expiry) return { note: 'تاریخ انقضا را انتخاب کنید.' };
        var exp = new Date(v.expiry + 'T12:00:00');
        var now = new Date();
        var left = days(now, exp);
        var start = new Date(exp.getTime() - (v.office === 'ma35' ? 56 : 42) * 86400000);
        return {
          rows: [
            ['انقضا', faDate(exp)],
            ['روزهای باقی‌مانده', fa(left) + ' روز'],
            ['بهترین زمان درخواست', faDate(start)],
            ['هشدار', left < 0 ? 'کارت منقضی شده — فوراً پیگیری کنید' : left < 30 ? 'کمتر از ۳۰ روز؛ فوری اقدام کنید' : 'زمان کافی دارید']
          ],
          ok: left >= 30,
          list: ['فرم تمدید + عکس بیومتریک', 'اثبات درآمد یا حساب بانکی', 'Meldezettel تازه', 'بیمهٔ درمانی معتبر', 'مدارک تغییر وضعیت (شغل، ازدواج، تولد)'],
          note: 'در وین تمدید از حدود ۸ هفته پیش از انقضا پذیرفته می‌شود؛ در ایالت‌ها ۶ هفته.'
        };
      }
    },
    {
      slug: 'police-record',
      cat: 'اقامت و ویزا',
      icon: 'shield',
      img: '/assets/tool-cards/tool-police-record-austria-2026-lite.webp',
      title: 'گواهی عدم سوءپیشینه',
      desc: 'مراحل، هزینه و زمان تقریبی گرفتن Strafregisterbescheinigung را با تاریخ هدف محاسبه می‌کند.',
      seo: 'گواهی عدم سوءپیشینه (Strafregisterbescheinigung) برای اقامت اتریش لازم است. در این راهنما مدارک لازم، هزینه و زمان صدور و مراحل درخواست را ببینید.',
      fields: [
        { key: 'purpose', label: 'برای چه کاری؟', type: 'select', options: [['job', 'استخدام'], ['residence', 'درخواست اقامت'], ['marriage', 'ازدواج'], ['visa', 'سفارت / ویزا']], value: 'residence' },
        { key: 'city', label: 'شهر', type: 'select', options: [['wien', 'وین (Magistrat)'], ['other', 'سایر ایالت‌ها (BH)']], value: 'wien' }
      ],
      run: function (v) {
        var fee = v.city === 'wien' ? 16.8 : 21.0;
        var wait = v.city === 'wien' ? 1 : 3;
        var target = new Date(Date.now() + wait * 86400000);
        return {
          rows: [
            ['هزینهٔ تقریبی', money(fee)],
            ['زمان صدور', fa(wait) + ' روز کاری'],
            ['تاریخ آماده‌شدن تقریبی', faDate(target)],
            ['اعتبار', v.purpose === 'visa' ? 'معمولاً ۳ ماه' : '۹۰ روز برای ارائه']
          ],
          list: ['کارت شناسایی یا گذرنامه', 'Meldezettel (ثبت محل سکونت)', 'دلیل درخواست (نامهٔ کارفرما یا فرم اداره)', 'پرداخت هزینه در محل'],
          note: 'برای سفارت‌ها معمولاً ترجمهٔ رسمی و آپستیل هم لازم است؛ زمان ترجمه را جدا حساب کنید.'
        };
      }
    },
    {
      slug: 'marriage-divorce',
      cat: 'اقامت و ویزا',
      icon: 'heart',
      img: '/assets/tool-cards/tool-marriage-divorce-austria-2026-lite.webp',
      title: 'ثبت ازدواج و طلاق',
      desc: 'مدارک و مراحل ثبت ازدواج یا طلاق در اتریش را بر اساس وضعیت شما فهرست می‌کند.',
      seo: 'مدارک لازم برای ثبت ازدواج یا طلاق اتباع خارجی در اتریش و مراحل اداری آن را ببینید. این راهنمای کوتاه شما را برای تشکیل پرونده در ادارهٔ مربوطه آماده می‌کند.',
      fields: [
        { key: 'kind', label: 'موضوع', type: 'select', options: [['marriage', 'ازدواج'], ['divorce', 'طلاق']], value: 'marriage' },
        { key: 'abroad', label: 'سند در ایران صادر شده؟', type: 'select', options: [['no', 'خیر'], ['yes', 'بله']], value: 'yes' }
      ],
      run: function (v) {
        var list = v.kind === 'marriage'
          ? ['گواهی عدم سوءپیشینه برای هر دو نفر', 'گواهی تولد با ترجمهٔ رسمی', 'اثبات وضعیت تأهل (Ledigkeitsbescheinigung)', 'گذرنامه و Meldezettel', 'در صورت طلاق قبلی: سند طلاق نهایی']
          : ['درخواست مشترک یا یک‌طرفه طلاق', 'سند ازدواج', 'توافق حضانت و نفقه (طرح والدین)', 'گواهی اقامت و درآمد', 'وکیل برای طلاق توافقی توصیه می‌شود'];
        if (v.abroad === 'yes') list.push('ترجمهٔ رسمی و آپستیل اسناد ایرانی + تأیید سفارت');
        return { checklist: list, note: 'اسناد ایرانی معمولاً باید در دادگستری/وزارت خارجه آپستیل و سپس ترجمهٔ رسمی شوند.' };
      }
    },

    /* ---------------- مالیات و حقوق ---------------- */
    {
      slug: 'brutto-netto',
      cat: 'مالیات و حقوق',
      icon: 'cash',
      img: '/assets/tool-cards/tool-brutto-netto-austria-2026-lite.webp',
      title: 'حقوق ناخالص به خالص ۲۰۲۶',
      desc: 'از حقوق ناخالص ماهانه، بیمهٔ اجتماعی و مالیات را کم می‌کند و خالص ماهانه و سالانه (۱۴ حقوق) را می‌دهد.',
      seo: 'با این ماشین‌حساب Brutto-Netto-Rechner اتریش ۲۰۲۶، حقوق ناخالص را وارد کنید تا حقوق خالص پس از بیمهٔ اجتماعی، مالیات و Familienbonus را ببینید.',
      fields: [
        { key: 'gross', label: 'حقوق ناخالص ماهانه (€)', type: 'number', value: 3600, min: 0, max: 20000, step: 50 },
        { key: 'children', label: 'تعداد فرزند زیر ۱۸ سال', type: 'number', value: 0, min: 0, max: 6 },
        { key: 'pendler', label: 'پندلر (رفت‌و‌آمد)', type: 'select', options: [['none', 'ندارد'], ['small', 'کوچک (۲۵۰ €)'], ['medium', 'متوسط (۵۰۰ €)'], ['large', 'بزرگ (۷۵۰ €)']], value: 'none' }
      ],
      run: function (v) {
        var g = Number(v.gross || 0);
        var sv = Math.min(g, 6450) * 0.1807;
        var taxableMonthly = Math.max(0, g - sv);
        var annual = taxableMonthly * 14;
        var pendler = { none: 0, small: 250, medium: 500, large: 750 }[v.pendler] || 0;
        var bonus = Number(v.children || 0) * 2000;
        var tax = Math.max(0, incomeTax(Math.max(0, annual - pendler)) - bonus);
        var taxMonthly = tax / 14;
        var net = g - sv - taxMonthly;
        return {
          rows: [
            ['بیمهٔ اجتماعی ماهانه', money(sv)],
            ['مالیات ماهانه', money(taxMonthly)],
            ['خالص ماهانه', money(net)],
            ['خالص ۱۴ حقوق', money(net * 14)],
            ['نرخ مؤثر مالیات', pct(annual > 0 ? (tax / annual) * 100 : 0)]
          ],
          headline: money(net),
          verdict: 'خالص ماهانهٔ تقریبی با احتساب ۱۴ حقوق در سال.',
          ok: true,
          note: 'محاسبهٔ تقریبی بر پایهٔ پله‌های مالیاتی ۲۰۲۶ و بیمهٔ ۱۸٫۰۷٪. حق بیمهٔ کارمند تا سقف ۶٬۴۵۰ € ماهانه است.'
        };
      }
    },
    {
      slug: 'familienbonus',
      cat: 'مالیات و حقوق',
      icon: 'family',
      img: '/assets/tool-cards/tool-familienbonus-austria-2026.webp',
      title: 'تخفیف مالیاتی فرزندان (Familienbonus Plus)',
      desc: 'مبلغ سالانه و اثر ماهانهٔ Familienbonus Plus را برای فرزندان زیر ۱۸ سال و بالای ۱۸ سال حساب می‌کند.',
      seo: 'Familienbonus Plus در اتریش به ازای هر فرزند تا ۲٬۰۰۰ € مالیات سال را کم می‌کند. با این ابزار تخفیف سالانه و اثر ماهانهٔ آن را برای تعداد فرزندان خود حساب کنید.',
      fields: [
        { key: 'kids', label: 'فرزند زیر ۱۸ سال', type: 'number', value: 1, min: 0, max: 8 },
        { key: 'adults', label: 'فرزند بالای ۱۸ سال (تحت تکفل)', type: 'number', value: 0, min: 0, max: 8 },
        { key: 'share', label: 'سهم شما از تخفیف', type: 'select', options: [['100', '۱۰۰٪ (تنها)'], ['50', '۵۰٪ (بین دو والد)']], value: '100' }
      ],
      run: function (v) {
        var raw = Number(v.kids || 0) * 2000 + Number(v.adults || 0) * 700;
        var mine = raw * (Number(v.share) / 100);
        return {
          rows: [
            ['تخفیف سالانه (کل)', money(raw)],
            ['سهم شما در سال', money(mine)],
            ['اثر ماهانه', money(mine / 12)],
            ['اثر در هر حقوق (۱۴ بار)', money(mine / 14)]
          ],
          headline: money(mine / 12) + ' در ماه',
          ok: true,
          note: 'این مبلغ مالیات را کم می‌کند، نه اینکه نقد پرداخت شود؛ اگر مالیات شما کمتر باشد فقط تا سقف مالیات اثر دارد.'
        };
      }
    },
    {
      slug: 'freelancer-tax',
      cat: 'مالیات و حقوق',
      icon: 'briefcase',
      img: '/assets/tool-cards/tool-freelancer-tax-austria-2026.webp',
      title: 'مالیات فریلنسر و مشاغل آزاد',
      desc: 'از درآمد سالانه و هزینه‌ها، سود، بیمهٔ SVS و مالیات تقریبی و درآمد خالص را حساب می‌کند.',
      seo: 'فریلنسرها و صاحبان مشاغل آزاد در اتریش بیمهٔ SVS و مالیات بر درآمد می‌پردازند. با این ابزار سهم بیمه، مالیات و سود خالص تقریبی خود را در سال ۲۰۲۶ حساب کنید.',
      fields: [
        { key: 'revenue', label: 'درآمد سالانه (€)', type: 'number', value: 48000, min: 0, step: 500 },
        { key: 'costs', label: 'هزینه‌های قابل کسر (€)', type: 'number', value: 8000, min: 0, step: 500 }
      ],
      run: function (v) {
        var profit = Math.max(0, Number(v.revenue || 0) - Number(v.costs || 0));
        var svs = profit * 0.2685;
        var tax = incomeTax(Math.max(0, profit - svs));
        var net = profit - svs - tax;
        return {
          rows: [
            ['سود', money(profit)],
            ['بیمهٔ SVS (۲۶٫۸۵٪)', money(svs)],
            ['مالیات بر درآمد', money(tax)],
            ['خالص سالانه', money(net)],
            ['خالص ماهانه', money(net / 12)]
          ],
          headline: money(net / 12) + ' در ماه',
          ok: true,
          note: 'نرخ SVS برای مشاغل آزاد تقریبی است و با سقف مشارکت و نوع فعالیت تغییر می‌کند؛ USt (۲۰٪) جدا محاسبه می‌شود.'
        };
      }
    },
    {
      slug: 'property-purchase',
      cat: 'مالیات و حقوق',
      icon: 'home',
      img: '/assets/tool-cards/tool-property-purchase-austria-2026.webp',
      title: 'مالیات و هزینه‌های جانبی خرید ملک',
      desc: 'هزینهٔ کامل خرید خانه یا آپارتمان را با Grunderwerbsteuer، ثبت سند، دفترخانه و کمیسیون مشاور حساب می‌کند.',
      seo: 'خرید ملک در اتریش هزینه‌های جانبی دارد: Grunderwerbsteuer، هزینهٔ ثبت در Grundbuch، دفترخانه و کمیسیون مشاور. کل هزینه‌های خرید را با این ابزار برآورد کنید.',
      fields: [
        { key: 'price', label: 'قیمت خرید (€)', type: 'number', value: 400000, min: 0, step: 5000 },
        { key: 'broker', label: 'کمیسیون مشاور', type: 'select', options: [['3.6', '۳٪ + ۲۰٪ مالیات'], ['0', 'بدون مشاور']], value: '3.6' }
      ],
      run: function (v) {
        var p = Number(v.price || 0);
        var tax = p * 0.035;
        var land = p * 0.011;
        var notary = Math.max(p * 0.015, 600);
        var broker = p * (Number(v.broker) / 100);
        var extra = tax + land + notary + broker;
        return {
          rows: [
            ['Grunderwerbsteuer (۳٫۵٪)', money(tax)],
            ['ثبت در Grundbuch (۱٫۱٪)', money(land)],
            ['دفترخانه / وکیل', money(notary)],
            ['کمیسیون مشاور', money(broker)],
            ['جمع هزینه‌های جانبی', money(extra)],
            ['هزینهٔ کل', money(p + extra)]
          ],
          headline: money(extra),
          verdict: 'حدود ' + pct((extra / (p || 1)) * 100) + ' روی قیمت خرید.',
          ok: true,
          note: 'از ۲۰۲۵ در بعضی معامله‌ها قانون «Bestellerprinzip» کمیسیون را به فروشنده منتقل می‌کند؛ قرارداد را چک کنید.'
        };
      }
    },
    {
      slug: 'nova-car',
      cat: 'مالیات و حقوق',
      icon: 'car',
      img: '/assets/tool-cards/tool-nova-car-austria-2026.webp',
      title: 'مالیات خودرو (NoVA)',
      desc: 'مالیات خودرو و هزینهٔ نهایی ثبت آن را بر اساس قیمت، میزان CO₂ و نوع سوخت تخمین می‌زند.',
      seo: 'مالیات خودرو NoVA در اتریش به CO₂ و قیمت خالص خودرو وابسته است. با این ابزار NoVA خودروی مورد نظر و نکات کاهش مالیات هنگام خرید خودرو در سال ۲۰۲۶ را ببینید.',
      fields: [
        { key: 'price', label: 'قیمت خالص خودرو (€)', type: 'number', value: 25000, min: 0, step: 500 },
        { key: 'co2', label: 'میزان CO₂ (g/km)', type: 'number', value: 130, min: 0, max: 400 },
        { key: 'fuel', label: 'سوخت', type: 'select', options: [['petrol', 'بنزین'], ['diesel', 'دیزل'], ['hybrid', 'هیبرید'], ['ev', 'برقی']], value: 'petrol' }
      ],
      run: function (v) {
        var p = Number(v.price || 0);
        var co2 = Number(v.co2 || 0);
        var rate = 0;
        if (v.fuel !== 'ev') {
          var over = Math.max(0, co2 - 115);
          rate = over * (v.fuel === 'diesel' ? 0.2 : 0.15);
          if (v.fuel === 'hybrid') rate *= 0.5;
          rate = Math.min(rate, 60);
        }
        var nova = p * rate / 100;
        return {
          rows: [
            ['نرخ تقریبی NoVA', pct(rate)],
            ['مبلغ NoVA', money(nova)],
            ['قیمت با NoVA و ۲۰٪ USt', money((p + nova) * 1.2)]
          ],
          headline: money(nova),
          ok: true,
          note: 'خودروی برقی تا سقف مشخصی معاف است؛ ارقام برای خودروی نو و ثبت اول در اتریش است.'
        };
      }
    },
    {
      slug: 'living-compare',
      cat: 'مالیات و حقوق',
      icon: 'chart',
      img: '/assets/tool-cards/tool-living-compare-austria-2026.webp',
      title: 'مقایسه هزینهٔ زندگی وین و ایالت‌ها',
      desc: 'هزینهٔ ماهانهٔ زندگی (اجاره، خورد‌و‌خوراک، حمل‌و‌نقل، انرژی) را در چند شهر اتریش مقایسه می‌کند.',
      seo: 'هزینهٔ زندگی در وین، گراتس، لینتس، سالزبورگ و اینسبروک ۲۰۲۶ را کنار هم ببینید: اجاره، خوراک، حمل‌و‌نقل و مخارج ماهانهٔ یک نفر یا خانواده.',
      fields: [
        { key: 'size', label: 'اندازهٔ واحد مسکونی (متر مربع)', type: 'number', value: 55, min: 20, max: 200 },
        { key: 'people', label: 'تعداد نفرات', type: 'number', value: 2, min: 1, max: 6 }
      ],
      run: function (v) {
        var size = Number(v.size || 55), people = Number(v.people || 1);
        var cities = [['وین', 14.5], ['گراتس', 13.2], ['لینتس', 12.8], ['سالزبورگ', 16.4], ['اینسبروک', 16.8], ['کلابنفورت', 11.5]];
        var rows = cities.map(function (c) {
          var rent = c[1] * size;
          var food = 320 * people;
          var transit = 51 * people;
          var energy = 130 + size * 0.9;
          return { city: c[0], rent: rent, food: food, transit: transit, energy: energy, total: rent + food + transit + energy };
        });
        return {
          table: rows,
          headline: money(rows[0].total) + ' در ماه (وین)',
          ok: true,
          note: 'اجارهٔ متوسط بازار آزاد است؛ اجارهٔ شهرداری و Genossenschaft ارزان‌تر تمام می‌شود.'
        };
      }
    },

    /* ---------------- مسکن و زندگی ---------------- */
    {
      slug: 'move-in-cost',
      cat: 'مسکن و زندگی',
      icon: 'home',
      img: '/assets/tool-cards/tool-move-in-cost-austria-2026.webp',
      title: 'هزینهٔ شروع اجاره',
      desc: 'ودیعه، کمیسیون، اجارهٔ پیش‌پرداخت و هزینه‌های اولیهٔ اسباب‌کشی را جمع می‌زند تا بدانید با چه مبلغی وارد می‌شوید.',
      seo: 'هزینهٔ شروع اجاره در اتریش ۲۰۲۶ را حساب کنید: ودیعه، کمیسیون مشاور و اجارهٔ پیش‌پرداخت. ببینید برای تحویل گرفتن خانه در ماه اول چقدر باید بپردازید.',
      fields: [
        { key: 'rent', label: 'اجارهٔ ماهانه (€)', type: 'number', value: 900, min: 0, step: 50 },
        { key: 'deposit', label: 'ودیعه (تعداد اجاره)', type: 'number', value: 3, min: 1, max: 6 },
        { key: 'broker', label: 'کمیسیون مشاور', type: 'select', options: [['0', 'ندارد'], ['1', 'یک اجاره'], ['2', 'دو اجاره']], value: '0' },
        { key: 'furniture', label: 'هزینهٔ اسباب‌کشی (€)', type: 'number', value: 1500, min: 0, step: 100 }
      ],
      run: function (v) {
        var rent = Number(v.rent || 0);
        var dep = rent * Number(v.deposit || 3);
        var br = rent * Number(v.broker || 0) * 1.2;
        var total = rent + dep + br + Number(v.furniture || 0);
        return {
          rows: [
            ['ودیعه', money(dep)], ['کمیسیون (با مالیات)', money(br)], ['اجارهٔ ماه اول', money(rent)],
            ['اسباب‌کشی', money(v.furniture)], ['نقدینگی لازم', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'ودیعه در اتریش معمولاً سه اجارهٔ ناخالص است و در حساب امانی می‌نشیند؛ اصل آن بازمی‌گردد.'
        };
      }
    },
    {
      slug: 'richtwert-rent',
      cat: 'مسکن و زندگی',
      icon: 'key',
      img: '/assets/tool-cards/tool-richtwert-rent-austria-2026.webp',
      title: 'سقف اجارهٔ مجاز (Richtwert)',
      desc: 'حداکثر اجارهٔ قانونی یک واحد قدیمی را با Richtwertmietzins، امتیازهای کیفیت و موقعیت حساب می‌کند.',
      seo: 'اجارهٔ خانه‌های قدیمی در اتریش سقف قانونی (Richtwertmietzins) دارد. با این ابزار سقف مجاز اجارهٔ ماهانه را بر اساس متراژ، موقعیت و ویژگی‌های خانه در سال ۲۰۲۶ حساب کنید.',
      fields: [
        { key: 'state', label: 'ایالت', type: 'select', options: [['wien', 'وین (۶٫۶۷ €/m²)'], ['nw', 'نیدراوترایش (۶٫۲۲)'], ['ooe', 'اوبراوترایش (۶٫۶۵)'], ['stmk', 'اشتایرمارک (۸٫۲۸)'], ['tirol', 'تیرول (۷٫۹۸)'], ['salzburg', 'سالزبورگ (۸٫۹۵)']], value: 'wien' },
        { key: 'size', label: 'متر مربع', type: 'number', value: 60, min: 20, max: 200 },
        { key: 'quality', label: 'کیفیت (آسانسور، بالکن، پارکینگ)', type: 'select', options: [['0', 'ساده'], ['10', 'متوسط (+۱۰٪)'], ['20', 'بالا (+۲۰٪)']], value: '0' },
        { key: 'location', label: 'موقعیت', type: 'select', options: [['-10', 'حاشیهٔ شهر (-۱۰٪)'], ['0', 'معمولی'], ['15', 'مرکز و بهترین منطقه (+۱۵٪)']], value: '0' }
      ],
      run: function (v) {
        var base = { wien: 6.67, nw: 6.22, ooe: 6.65, stmk: 8.28, tirol: 7.98, salzburg: 8.95 }[v.state] || 6.67;
        var size = Number(v.size || 60);
        var factor = 1 + (Number(v.quality || 0) + Number(v.location || 0)) / 100;
        var perM2 = base * factor;
        var rent = perM2 * size;
        return {
          rows: [
            ['Richtwert پایه', money(base) + ' / m²'],
            ['با کیفیت و موقعیت', money(perM2) + ' / m²'],
            ['حداکثر اجارهٔ خالص', money(rent)],
            ['با Betriebskosten تقریبی (۲٫۵ €/m²)', money(rent + 2.5 * size)]
          ],
          headline: money(rent),
          ok: true,
          note: 'برای خانه‌های قبل از ۱۹۴۵ (Altbau) و در محدودهٔ Vollanwendung اعمال می‌شود؛ خانه‌های نوساز و Genossenschaft قاعدهٔ دیگری دارند.'
        };
      }
    },
    {
      slug: 'rent-increase',
      cat: 'مسکن و زندگی',
      icon: 'chart',
      img: '/assets/tool-cards/tool-rent-increase-austria-2026.webp',
      title: 'افزایش مجاز اجاره',
      desc: 'بر اساس Richtwert یا Wertsicherung، افزایش مجاز سالانه و اجارهٔ جدید را نشان می‌دهد.',
      seo: 'افزایش اجاره در اتریش به شاخص CPI و دستهٔ Richtwert وابسته است. درصد و مبلغ افزایش مجاز اجارهٔ خانهٔ خود را در سال ۲۰۲۶ با این ابزار محاسبه کنید.',
      fields: [
        { key: 'rent', label: 'اجارهٔ فعلی خالص (€)', type: 'number', value: 800, min: 0, step: 20 },
        { key: 'type', label: 'نوع قرارداد', type: 'select', options: [['richtwert', 'Richtwert (Altbau)'], ['kategorie', 'Kategorie / آزاد'], ['genossenschaft', 'Genossenschaft']], value: 'richtwert' }
      ],
      run: function (v) {
        var rent = Number(v.rent || 0);
        var rate = v.type === 'richtwert' ? 0.05 : v.type === 'genossenschaft' ? 0.04 : 0.03;
        var inc = rent * rate;
        return {
          rows: [
            ['افزایش تقریبی مجاز سالانه', money(inc) + ' (' + pct(rate * 100) + ')'],
            ['اجارهٔ جدید', money(rent + inc)],
            ['اگر بیش از این باشد', 'قابل اعتراض در Schlichtungsstelle']
          ],
          headline: money(inc),
          ok: true,
          note: 'افزایش‌های قانونی هر سال با شاخص و تصمیم وزارت مسکن تغییر می‌کند؛ نامهٔ افزایش را با تاریخ و مستند بررسی کنید.'
        };
      }
    },

    /* ---------------- کار و بیمه ---------------- */
    {
      slug: 'vacation-pay',
      cat: 'کار و بیمه',
      icon: 'gift',
      img: '/assets/tool-cards/tool-vacation-pay-austria-2026.webp',
      title: 'حقوق ۱۳ و ۱۴ (Urlaubsgeld / Weihnachtsgeld)',
      desc: 'مبلغ ۱۳ و ۱۴ حقوق را بر اساس ماه‌های کارکرد و حقوق ماهانه تخمین می‌زند.',
      seo: 'در اتریش حقوق ۱۳ (Urlaubsgeld) و ۱۴ (Weihnachtsgeld) معمولاً پرداخت‌های ویژهٔ تابستان و پایان سال هستند. با این ابزار مبلغ تقریبی و زمان پرداخت آن‌ها را حساب کنید.',
      fields: [
        { key: 'monthly', label: 'حقوق ناخالص ماهانه (€)', type: 'number', value: 3000, min: 0, step: 50 },
        { key: 'months', label: 'ماه‌های کارکرد در سال', type: 'number', value: 12, min: 1, max: 12 }
      ],
      run: function (v) {
        var m = Number(v.monthly || 0), months = Number(v.months || 12);
        var share = months / 12;
        var each = m * share;
        var net = each * 0.94;
        return {
          rows: [
            ['۱۳ حقوق (ناخالص)', money(each)],
            ['۱۴ حقوق (ناخالص)', money(each)],
            ['جمع ناخالص', money(each * 2)],
            ['جمع خالص تقریبی', money(net * 2)]
          ],
          headline: money(each * 2),
          ok: true,
          note: 'این دو پرداخت مالیات کمتری دارند (~۶٪) ولی حق بیمهٔ آن‌ها هم کسر می‌شود؛ استحقاق کامل پس از یک سال کار است.'
        };
      }
    },
    {
      slug: 'hourly-monthly',
      cat: 'کار و بیمه',
      icon: 'clock',
      img: '/assets/tool-cards/tool-hourly-monthly-austria-2026.webp',
      title: 'تبدیل حقوق ساعتی و ماهانه',
      desc: 'حقوق ساعتی، ساعت هفتگی و حقوق ماهانه و سالانه (۱۴ پرداخت) را به هم تبدیل می‌کند.',
      seo: 'نرخ ساعتی خود را وارد کنید تا حقوق ماهانه، هفتگی و سالانه در اتریش محاسبه شود. این ابزار با ضریب ۴٫۳۳ هفته در ماه، نرخ ساعتی را به درآمد ماه و سالانه تبدیل می‌کند.',
      fields: [
        { key: 'hourly', label: 'حقوق ساعتی ناخالص (€)', type: 'number', value: 16, min: 0, step: 0.5 },
        { key: 'hours', label: 'ساعت کار در هفته', type: 'number', value: 40, min: 1, max: 60 }
      ],
      run: function (v) {
        var hourly = Number(v.hourly || 0), hours = Number(v.hours || 40);
        var monthly = hourly * hours * 4.333;
        return {
          rows: [
            ['ماهانه (۱۴ بار)', money(monthly)],
            ['سالانه', money(monthly * 14)],
            ['هفتگی', money(hourly * hours)],
            ['کمتر از حداقل دستمزد؟', hourly < 12.82 ? 'بله — کمتر از حداقل ۲۰۲۶' : 'خیر']
          ],
          headline: money(monthly),
          ok: hourly >= 12.82,
          note: 'حداقل دستمزد ۲۰۲۶ حدود ۱۲٫۸۲ € در ساعت است؛ قراردادهای جمعی (KV) ممکن است بیشتر باشد.'
        };
      }
    },
    {
      slug: 'commute-cost',
      cat: 'کار و بیمه',
      icon: 'route',
      img: '/assets/tool-cards/tool-commute-cost-austria-2026.webp',
      title: 'هزینه رفت‌و‌آمد و پندلر',
      desc: 'هزینهٔ ماهانهٔ رفت‌و‌آمد و کسر مالیاتی Pendlerpauschale را بر اساس مسافت حساب می‌کند.',
      seo: 'هزینهٔ ماهانهٔ رفت‌و‌آمد بین خانه و محل کار را حساب کنید. این ابزار کمک‌هزینهٔ Pendlerpauschale و هزینهٔ رفت‌و‌آمد در اتریش ۲۰۲۶ را با هم مقایسه می‌کند.',
      fields: [
        { key: 'km', label: 'مسافت یک‌طرفه (کیلومتر)', type: 'number', value: 20, min: 1, max: 200 },
        { key: 'mode', label: 'وسیله', type: 'select', options: [['car', 'خودرو شخصی'], ['transit', 'حمل‌و‌نقل عمومی']], value: 'car' },
        { key: 'days', label: 'روزهای کاری در ماه', type: 'number', value: 21, min: 1, max: 31 }
      ],
      run: function (v) {
        var km = Number(v.km || 0), days = Number(v.days || 21);
        var monthlyKm = km * 2 * days;
        var cost = v.mode === 'car' ? monthlyKm * 0.16 : (km > 25 ? 110 : 51);
        var pauschale = km >= 20 ? (km >= 40 ? 1000 : 500) : 0;
        return {
          rows: [
            ['کیلومتر ماهانه', fa(monthlyKm) + ' km'],
            ['هزینهٔ ماهانه', money(cost)],
            ['Pendlerpauschale سالانه (تقریبی)', money(pauschale)],
            ['اثر ماهانهٔ مالیاتی', money(pauschale / 12)]
          ],
          headline: money(cost),
          ok: true,
          note: 'Pendlerpauschale «بزرگ» به مسافت و امکان استفاده از وسیلهٔ عمومی بستگی دارد و در اظهارنامهٔ مالیاتی اعمال می‌شود.'
        };
      }
    },
    {
      slug: 'car-insurance',
      cat: 'کار و بیمه',
      icon: 'shield',
      img: '/assets/tool-cards/tool-car-insurance-austria-2026.webp',
      title: 'بیمهٔ خودرو',
      desc: 'حق بیمهٔ سالانهٔ خودرو را بر اساس قدرت موتور، سابقهٔ رانندگی و شهر تخمین می‌زند.',
      seo: 'تخمین هزینهٔ بیمهٔ خودرو در اتریش ۲۰۲۶؛ حق بیمهٔ شخص ثالث و بدنه را بر پایهٔ ارزش خودرو و سابقهٔ راننده برآورد کنید و با نکات این راهنما حق بیمه را کم کنید.',
      fields: [
        { key: 'kw', label: 'قدرت موتور (kW)', type: 'number', value: 90, min: 20, max: 400 },
        { key: 'years', label: 'سال‌های بدون حادثه', type: 'number', value: 3, min: 0, max: 20 },
        { key: 'city', label: 'شهر', type: 'select', options: [['wien', 'وین'], ['graz', 'گراتس'], ['linz', 'لینتس'], ['other', 'شهر کوچک']], value: 'wien' }
      ],
      run: function (v) {
        var kw = Number(v.kw || 90), years = Number(v.years || 0);
        var base = { wien: 780, graz: 620, linz: 640, other: 520 }[v.city] || 620;
        var power = kw * 4.2;
        var bonus = Math.min(0.45, years * 0.035);
        var premium = (base + power) * (1 - bonus);
        return {
          rows: [
            ['حق بیمهٔ سالانهٔ تقریبی', money(premium)],
            ['ماهانه', money(premium / 12)],
            ['تخفیف سابقه', pct(bonus * 100)],
            ['نکته', 'Haftpflicht اجباری است؛ Kasko اختیاری']
          ],
          headline: money(premium),
          ok: true,
          note: 'قیمت واقعی به مدل، سال ساخت، کد منطقه و شرکت بیمه بستگی دارد؛ حداقل سه پیشنهاد بگیرید.'
        };
      }
    },
    {
      slug: 'kita-cost',
      cat: 'کار و بیمه',
      icon: 'family',
      img: '/assets/tool-cards/tool-kita-cost-austria-2026.webp',
      title: 'هزینهٔ مهدکودک وین',
      desc: 'سهم ماهانهٔ والدین برای Kindergarten را بر اساس سن کودک، ساعت حضور و درآمد خانوار تخمین می‌زند.',
      seo: 'هزینهٔ مهدکودک در وین ۲۰۲۶ به درآمد خانواده و ساعت نگهداری بستگی دارد. با این ابزار سهم والدین را محاسبه کنید و گزینه‌های مهدکودک را با هم مقایسه کنید.',
      fields: [
        { key: 'age', label: 'سن کودک', type: 'select', options: [['under3', 'زیر ۳ سال'], ['over3', '۳ سال و بیشتر']], value: 'over3' },
        { key: 'hours', label: 'ساعت حضور در روز', type: 'number', value: 6, min: 4, max: 10 },
        { key: 'income', label: 'درآمد ماهانهٔ خانوار (€)', type: 'number', value: 3500, min: 0, step: 100 }
      ],
      run: function (v) {
        var hours = Number(v.hours || 6), income = Number(v.income || 0);
        var freeHours = v.age === 'over3' ? 20 : 0;
        var paid = Math.max(0, hours * 5 - freeHours);
        var base = v.age === 'over3' ? 0 : 4.4 * paid;
        var scale = income > 6000 ? 1.35 : income > 4000 ? 1.15 : 1;
        var monthly = base * scale;
        return {
          rows: [
            ['ساعت رایگان هفتگی', fa(freeHours) + ' ساعت'],
            ['ساعت پولی هفتگی', fa(paid) + ' ساعت'],
            ['سهم ماهانهٔ تقریبی', money(monthly)],
            ['سالانه', money(monthly * 12)]
          ],
          headline: money(monthly),
          ok: true,
          note: 'وین برای ۳ سال به بالا ۲۰ ساعت در هفته رایگان است؛ هزینهٔ غذا و ساعت اضافه جدا حساب می‌شود.'
        };
      }
    },

    /* ---------------- زبان آلمانی ---------------- */
    {
      slug: 'german-level',
      cat: 'زبان آلمانی',
      icon: 'book',
      img: '/assets/tool-cards/tool-german-level-austria-2026.webp',
      title: 'سطح زبان آلمانی',
      desc: 'با شش سؤال کوتاه سطح تقریبی شما (A1 تا C1) و مدرکی که برای اقامت لازم است را می‌گوید.',
      seo: 'برای اقامت و تابعیت اتریش سطح زبان آلمانی A1 تا C1 و مدرک آزمون مشخص لازم است. این ابزار سطح مورد نیاز مسیر شما را تعیین می‌کند و نشان می‌دهد کدام سطح را باید بگیرید.',
      fields: [
        { key: 'q1', label: 'خودم و خانواده‌ام را معرفی می‌کنم', type: 'select', options: [['0', 'نه'], ['1', 'با کمک'], ['2', 'راحت']], value: '1' },
        { key: 'q2', label: 'در رستوران و خرید سفارش می‌دهم', type: 'select', options: [['0', 'نه'], ['1', 'با کمک'], ['2', 'راحت']], value: '1' },
        { key: 'q3', label: 'در محل کار جلسه را می‌فهمم', type: 'select', options: [['0', 'نه'], ['1', 'تا حدی'], ['2', 'بله']], value: '0' },
        { key: 'q4', label: 'خبر و پادکست را بدون زیرنویس می‌فهمم', type: 'select', options: [['0', 'نه'], ['1', 'تا حدی'], ['2', 'بله']], value: '0' },
        { key: 'q5', label: 'نامهٔ اداری می‌نویسم', type: 'select', options: [['0', 'نه'], ['1', 'با کمک'], ['2', 'راحت']], value: '0' },
        { key: 'q6', label: 'دربارهٔ موضوع تخصصی بحث می‌کنم', type: 'select', options: [['0', 'نه'], ['1', 'تا حدی'], ['2', 'بله']], value: '0' }
      ],
      run: function (v) {
        var s = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].reduce(function (a, k) { return a + Number(v[k] || 0); }, 0);
        var level = s <= 2 ? 'A1' : s <= 5 ? 'A2' : s <= 8 ? 'B1' : s <= 10 ? 'B2' : 'C1';
        var need = { A1: 'برای اقامت خانوادگی معمولاً A1 کافی است.', A2: 'برای تمدید اقامت و برخی مشاغل A2 لازم است.', B1: 'برای اقامت دائم و کارت RWR معمولاً B1.', B2: 'برای کارت آبی و مشاغل تخصصی B2 امن است.', C1: 'برای مشاغل درمانی و وکالت C1 لازم است.' }[level];
        return {
          rows: [['امتیاز شما', fa(s) + ' از ۱۲'], ['سطح تقریبی', level], ['کاربرد اقامتی', need]],
          headline: level,
          ok: true,
          note: 'این آزمون خودارزیابی است؛ برای مدرک رسمی آزمون ÖIF، ÖSD یا Goethe بدهید.'
        };
      }
    },
    {
      slug: 'exam-score',
      cat: 'زبان آلمانی',
      icon: 'check',
      img: '/assets/tool-cards/tool-exam-score-austria-2026.webp',
      title: 'نمرهٔ آزمون ÖIF',
      desc: 'نمرهٔ چهار مهارت را وارد کنید تا قبولی و سطح نهایی را ببینید.',
      seo: 'نمرهٔ خود در آزمون زبان ÖIF را وارد کنید تا قبولی در هر مهارت و نمرهٔ کل را ببینید و بدانید نمرهٔ شما برای مدرک A2، B1 یا B2 کافی است یا نه.',
      fields: [
        { key: 'read', label: 'خواندن (از ۲۵)', type: 'number', value: 18, min: 0, max: 25 },
        { key: 'listen', label: 'شنیدن (از ۲۵)', type: 'number', value: 18, min: 0, max: 25 },
        { key: 'write', label: 'نوشتن (از ۲۵)', type: 'number', value: 15, min: 0, max: 25 },
        { key: 'speak', label: 'گفتن (از ۲۵)', type: 'number', value: 16, min: 0, max: 25 }
      ],
      run: function (v) {
        var parts = [['خواندن', Number(v.read || 0)], ['شنیدن', Number(v.listen || 0)], ['نوشتن', Number(v.write || 0)], ['گفتن', Number(v.speak || 0)]];
        var total = parts.reduce(function (a, p) { return a + p[1]; }, 0);
        var weak = parts.filter(function (p) { return p[1] < 15; });
        return {
          rows: parts.map(function (p) { return [p[0], fa(p[1]) + ' از ۲۵' + (p[1] < 15 ? ' — زیر حد نصاب' : '')]; }).concat([['جمع', fa(total) + ' از ۱۰۰']]),
          headline: fa(total) + ' از ۱۰۰',
          verdict: total >= 60 && !weak.length ? 'قبول — نمرهٔ کل و همهٔ مهارت‌ها بالای حد نصاب است.' : 'قبول نیست؛ مهارت زیر ۱۵ نمره باید تکرار شود.',
          ok: total >= 60 && !weak.length,
          note: 'حد نصاب ÖIF معمولاً ۶۰٪ کل و حداقل ۱۵ از ۲۵ در هر مهارت است.'
        };
      }
    },

    /* ---------------- حمل‌و‌نقل ---------------- */
    {
      slug: 'transit-ticket',
      cat: 'حمل‌و‌نقل',
      icon: 'bus',
      img: '/assets/tool-cards/tool-transit-ticket-austria-2026.webp',
      title: 'کدام بلیت حمل‌و‌نقل به‌صرفه‌تر است؟',
      desc: 'با تعداد سفرها در ماه، ارزان‌ترین گزینه بین بلیت تکی، هفتگی، ماهانه و سالانه را پیدا می‌کند.',
      seo: 'تعداد سفرهای هفتگی‌تان را وارد کنید تا هزینهٔ ماهانهٔ بلیت تکی، هفتگی، ماهانه و سالانهٔ وین و Klimaticket کل اتریش مقایسه شود و به‌صرفه‌ترین بلیت را ببینید.',
      fields: [
        { key: 'trips', label: 'سفر در هفته', type: 'number', value: 10, min: 1, max: 60 },
        { key: 'zone', label: 'محدوده', type: 'select', options: [['wien', 'وین (Kernzone)'], ['at', 'کل اتریش (Klimaticket)']], value: 'wien' }
      ],
      run: function (v) {
        var trips = Number(v.trips || 0);
        var single = v.zone === 'wien' ? 2.6 : 9;
        var week = v.zone === 'wien' ? 17.1 : 69.9;
        var month = v.zone === 'wien' ? 51 : 179;
        var year = v.zone === 'wien' ? 365 : 1095;
        var opts = [
          ['بلیت تکی', trips * 4.33 * single],
          ['بلیت هفتگی', (trips / 5 >= 4 ? 4.33 : 1) * week],
          ['بلیت ماهانه', month],
          ['بلیت سالانه (ماهانه)', year / 12]
        ].sort(function (a, b) { return a[1] - b[1]; });
        return {
          table: opts.map(function (o) { return { city: o[0], rent: o[1], food: 0, transit: 0, energy: 0, total: o[1] }; }),
          headline: opts[0][0] + ' — ' + money(opts[0][1]) + ' در ماه',
          ok: true,
          note: 'بلیت سالانهٔ وین ۳۶۵ € است (روزی ۱ €)؛ Klimaticket کل اتریش ۱٬۰۹۵ € در سال.'
        };
      }
    },
    {
      slug: 'license-conversion',
      cat: 'حمل‌و‌نقل',
      icon: 'car',
      img: '/assets/tool-cards/tool-license-conversion-austria-2026.webp',
      title: 'تبدیل گواهینامهٔ ایرانی',
      desc: 'مهلت شش‌ماههٔ تبدیل گواهینامه را با تاریخ ورود حساب می‌کند و می‌گوید آزمون لازم است یا نه.',
      seo: 'دارندگان گواهینامهٔ ایرانی در اتریش معمولاً شش ماه فرصت تبدیل دارند. این ابزار مهلت ۶ ماهه و آزمون‌های لازم (نظری و عملی) را نشان می‌دهد.',
      fields: [
        { key: 'arrival', label: 'تاریخ ثبت اقامت (Meldezettel)', type: 'date', value: '' },
        { key: 'permit', label: 'نوع اقامت', type: 'select', options: [['student', 'دانشجویی'], ['work', 'کاری'], ['family', 'خانوادگی'], ['other', 'سایر']], value: 'work' }
      ],
      run: function (v) {
        if (!v.arrival) return { note: 'تاریخ ثبت اقامت را انتخاب کنید.' };
        var start = new Date(v.arrival + 'T12:00:00');
        var deadline = new Date(start.getTime() + 183 * 86400000);
        var left = days(new Date(), deadline);
        return {
          rows: [
            ['شروع مهلت', faDate(start)],
            ['آخرین روز مهلت', faDate(deadline)],
            ['روزهای باقی‌مانده', fa(left) + ' روز'],
            ['آزمون لازم؟', v.permit === 'student' ? 'بله — تئوری و عملی' : 'بله — تئوری و عملی (ایران در فهرست معاف نیست)']
          ],
          ok: left > 0,
          list: ['گواهینامهٔ اصلی + ترجمهٔ رسمی', 'گواهی سلامت (ärztliches Gutachten)', 'عکس بیومتریک', 'Meldezettel', 'ثبت‌نام در Fahrschule و آزمون'],
          note: 'پس از پایان مهلت، گواهینامهٔ ایرانی دیگر قابل تبدیل نیست و باید از صفر آزمون بدهید.'
        };
      }
    },

    /* ---------------- ابزارهای متنی و تصمیم ---------------- */
    {
      slug: 'german-letter',
      cat: 'ابزارهای متنی',
      icon: 'book',
      img: '/assets/tool-cards/tool-german-letter-austria-2026.webp',
      title: 'سازندهٔ نامهٔ آلمانی',
      desc: 'نامهٔ آمادهٔ آلمانی برای نوبت اداره، فسخ قرارداد اجاره یا درخواست خانه می‌سازد و قابل کپی است.',
      seo: 'برای مکاتبه با اداره‌ها، فسخ اجاره یا درخواست خانه در اتریش به نامهٔ آلمانی درست نیاز دارید. با این ابزار یک نامهٔ رسمی آماده بسازید و متن را برای ارسال کپی کنید.',
      fields: [
        { key: 'kind', label: 'نوع نامه', type: 'select', options: [['termin', 'درخواست نوبت (Termin)'], ['kuendigung', 'فسخ قرارداد اجاره'], ['wohnung', 'درخواست بازدید خانه']], value: 'termin' },
        { key: 'name', label: 'نام و نام خانوادگی', type: 'text', value: '' },
        { key: 'address', label: 'نشانی', type: 'text', value: '' },
        { key: 'extra', label: 'شناسه یا شمارهٔ پرونده (اختیاری)', type: 'text', value: '' }
      ],
      run: function (v) {
        var name = v.name || 'Vor- und Nachname';
        var addr = v.address || 'Straße, PLZ Ort';
        var ref = v.extra ? '\nReferenz: ' + v.extra : '';
        var body = {
          termin: 'Sehr geehrte Damen und Herren,\n\nhiermit bitte ich um einen Termin zur Besprechung meines Aufenthaltstitel-Antrags. Ich bin flexibel und kann kurzfristig erscheinen.\n\nMit freundlichen Grüßen',
          kuendigung: 'Sehr geehrte Damen und Herren,\n\nhiermit kündige ich das Mietverhältnis für die Wohnung in ' + addr + ' fristgerecht zum nächstmöglichen Termin. Bitte bestätigen Sie mir die Kündigung und den Übergabetermin schriftlich.\n\nMit freundlichen Grüßen',
          wohnung: 'Sehr geehrte Damen und Herren,\n\nich interessiere mich für die angebotene Wohnung. Ich bin berufstätig, Nichtraucher und kann Gehaltsnachweise sowie eine Bonitätsauskunft vorlegen. Gerne besichtige ich die Wohnung zeitnah.\n\nMit freundlichen Grüßen'
        }[v.kind];
        var text = name + '\n' + addr + ref + '\n\n' + body + '\n' + name;
        return { letter: text, note: 'نام و نشانی را جای‌گذاری کنید؛ برای فسخ اجاره ارسال با نامهٔ ثبت‌شده (Einschreiben) توصیه می‌شود.' };
      }
    },
    {
      slug: 'route-check',
      cat: 'ابزارهای متنی',
      icon: 'star',
      img: '/assets/tool-cards/tool-route-check-austria-2026.webp',
      title: 'کدام مسیر مهاجرتی برای من باز است؟',
      desc: 'با پنج سؤال، مسیر مناسب (کارت آبی، RWR، تحصیل، تمکن مالی یا خانواده) را پیشنهاد می‌دهد.',
      seo: 'با پاسخ دادن به چند پرسش دربارهٔ مدرک، زبان، پیشنهاد شغلی و سرمایه، مسیرهای مهاجرت به اتریش را که برای شما باز است بشناسید و گزینه‌های مناسب را مقایسه کنید.',
      fields: [
        { key: 'degree', label: 'مدرک دانشگاهی', type: 'select', options: [['yes', 'دارم'], ['no', 'ندارم']], value: 'yes' },
        { key: 'job', label: 'پیشنهاد شغلی از کارفرمای اتریشی', type: 'select', options: [['yes', 'دارم'], ['no', 'ندارم']], value: 'no' },
        { key: 'german', label: 'آلمانی', type: 'select', options: [['b1', 'B1 یا بهتر'], ['a2', 'A2'], ['a1', 'کمتر از A2']], value: 'a2' },
        { key: 'funds', label: 'تمکن مالی سالانه (€)', type: 'number', value: 12000, min: 0, step: 1000 },
        { key: 'family', label: 'همسر یا فرزند در اتریش دارید؟', type: 'select', options: [['yes', 'بله'], ['no', 'خیر']], value: 'no' }
      ],
      run: function (v) {
        var routes = [];
        if (v.job === 'yes' && v.degree === 'yes') routes.push(['کارت آبی / RWR با پیشنهاد شغلی', 'سریع‌ترین مسیر؛ نیاز به قرارداد و مدرک ارزیابی‌شده.']);
        if (v.degree === 'yes') routes.push(['کارت RWR بر اساس امتیاز', 'با مدرک و سابقهٔ کار؛ حد نصاب ۵۵ امتیاز.']);
        if (v.funds >= 12000) routes.push(['تمکن مالی (خودحمایتی)', 'بدون حق کار؛ مناسب بازنشسته یا دارای درآمد مستقل.']);
        if (v.family === 'yes') routes.push(['الحاق به خانواده', 'نیاز به اثبات درآمد و مسکن کافی سرپرست.']);
        routes.push(['تحصیل', 'پذیرش دانشگاه + تمکن مالی؛ مسیر بعدی برای تبدیل به کار.']);
        return {
          list: routes.map(function (r) { return r[0] + ' — ' + r[1]; }),
          headline: routes[0][0],
          note: 'این پیشنهاد اولیه است؛ پروندهٔ واقعی به مدارک، سابقه و تصمیم اداره بستگی دارد.'
        };
      }
    },
    {
      slug: 'permanent-residence',
      cat: 'اقامت و ویزا',
      icon: 'clock',
      img: '/assets/tool-cards/tool-permanent-residence-austria-2026-lite.webp',
      title: 'اقامت دائم و تابعیت اتریش',
      desc: 'از تاریخ اولین اقامت، زمان واجد شرایط شدن برای اقامت دائم (Daueraufenthalt-EU) و تابعیت را حساب می‌کند.',
      seo: 'برای اقامت دائم اتحادیه اروپا (Daueraufenthalt-EU) معمولاً پنج سال و برای تابعیت اتریش ده سال اقامت لازم است. زمان واجد شرایط شدن خود را با این ابزار ببینید.',
      fields: [
        { key: 'start', label: 'تاریخ صدور اولین کارت اقامت', type: 'date', value: '' },
        { key: 'german', label: 'سطح آلمانی', type: 'select', options: [['b1', 'B1 یا بهتر'], ['a2', 'A2'], ['a1', 'کمتر از A2']], value: 'b1' }
      ],
      run: function (v) {
        if (!v.start) return { note: 'تاریخ اولین کارت اقامت را انتخاب کنید.' };
        var start = new Date(v.start + 'T12:00:00');
        var now = new Date();
        var years = (now - start) / (365.25 * 86400000);
        var dau = new Date(start.getTime() + 5 * 365.25 * 86400000);
        var cit = new Date(start.getTime() + 10 * 365.25 * 86400000);
        return {
          rows: [
            ['سال‌های اقامت شما', (Math.round(years * 10) / 10).toLocaleString('fa-IR') + ' سال'],
            ['واجد شرایط اقامت دائم از', faDate(dau) + (years >= 5 ? ' — رسیده‌اید' : '')],
            ['واجد شرایط تابعیت از', faDate(cit) + (years >= 10 ? ' — رسیده‌اید' : '')],
            ['پیش‌نیاز زبان', v.german === 'b1' ? 'B1 دارید — کافی است' : 'برای اقامت دائم معمولاً B1 لازم است']
          ],
          headline: (Math.round(years * 10) / 10).toLocaleString('fa-IR') + ' سال اقامت',
          ok: true,
          list: ['۵ سال اقامت پیوسته + B1 + درآمد پایدار برای Daueraufenthalt-EU', '۱۰ سال اقامت + آزمون زبان و شهروندی برای تابعیت', 'رکوردهای کیفری و تخلفات اداری بررسی می‌شوند', 'برای فرزندان متولد اتریش قواعد جداگانه وجود دارد'],
          note: 'وقفهٔ طولانی در اقامت یا خروج بیش از حد مجاز، شمارش سال‌ها را عقب می‌اندازد.'
        };
      }
    },
    {
      slug: 'financial-proof',
      cat: 'اقامت و ویزا',
      icon: 'cash',
      img: '/assets/tool-cards/tool-financial-proof-austria-2026-lite.webp',
      title: 'محاسبهٔ تمکن مالی',
      desc: 'مبلغ سالانه و ماندهٔ حساب لازم برای اقامت خودحمایتی را بر اساس تعداد اعضای خانواده حساب می‌کند.',
      seo: 'برای اقامت تمکن مالی (خودحمایتی) باید درآمد یا دارایی کافی برای زندگی در اتریش نشان دهید. این ابزار مبلغ لازم برای یک نفر و هر عضو خانواده را در سال ۲۰۲۶ محاسبه می‌کند.',
      fields: [
        { key: 'adults', label: 'بزرگسال', type: 'number', value: 1, min: 1, max: 6 },
        { key: 'kids', label: 'کودک زیر ۱۸ سال', type: 'number', value: 0, min: 0, max: 6 }
      ],
      run: function (v) {
        var a = Number(v.adults || 1), k = Number(v.kids || 0);
        var monthly = 1000 + (a - 1) * 500 + k * 250;
        return {
          rows: [
            ['مبلغ ماهانهٔ لازم', money(monthly)],
            ['مبلغ سالانه', money(monthly * 12)],
            ['حداقل ماندهٔ حساب برای پرونده', money(monthly * 12 * 1.1)],
            ['برای هر نفر اضافه', money(500) + ' بزرگسال / ' + money(250) + ' کودک']
          ],
          headline: money(monthly * 12),
          ok: true,
          note: 'اداره معمولاً گردش یا موجودی ۱۲ ماه را می‌خواهد؛ رقم دقیق را از MA35 یا سفارت بگیرید.'
        };
      }
    },
    {
      slug: 'migration-budget',
      cat: 'مالیات و حقوق',
      icon: 'chart',
      img: '/assets/tool-cards/tool-migration-budget-austria-2026.webp',
      title: 'بودجهٔ کامل مهاجرت',
      desc: 'هزینهٔ کل مسیر از ترجمه و ویزا تا بلیت و ماه اول زندگی در اتریش را جمع می‌زند.',
      seo: 'هزینهٔ کامل مهاجرت به اتریش را برآورد کنید: ویزا، ترجمهٔ مدارک، بلیت، بیمه و هزینه‌های ماه اول زندگی. این ابزار کمک می‌کند بودجهٔ لازم برای شروع را از پیش بدانید.',
      fields: [
        { key: 'visa', label: 'نوع ویزا', type: 'select', options: [['work', 'کاری (۱۵۰ €)'], ['study', 'تحصیلی (۱۵۰ €)'], ['family', 'خانوادگی (۱۵۰ €)'], ['self', 'تمکن مالی (۱۵۰ €)']], value: 'work' },
        { key: 'docs', label: 'تعداد مدارک برای ترجمه و آپستیل', type: 'number', value: 6, min: 0, max: 30 },
        { key: 'flight', label: 'بلیت رفت (€)', type: 'number', value: 450, min: 0, step: 50 },
        { key: 'rent', label: 'اجاره و ودیعهٔ ماه اول (€)', type: 'number', value: 2700, min: 0, step: 100 }
      ],
      run: function (v) {
        var visa = 150;
        var docs = Number(v.docs || 0) * 45;
        var flight = Number(v.flight || 0);
        var rent = Number(v.rent || 0);
        var live = 900 + 300;
        var total = visa + docs + flight + rent + live;
        return {
          rows: [
            ['ویزا و کارمزد سفارت', money(visa)],
            ['ترجمهٔ رسمی و آپستیل', money(docs)],
            ['بلیت', money(flight)],
            ['ودیعه و اجارهٔ اول', money(rent)],
            ['ماه اول زندگی', money(live)],
            ['جمع', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'هزینهٔ ترجمه برای هر مدرک حدود ۴۵ € و آپستیل/تأیید جدا حساب می‌شود؛ بلیت متغیر است.'
        };
      }
    },
    {
      slug: 'overtime-pay',
      cat: 'کار و بیمه',
      icon: 'clock',
      img: '/assets/tool-cards/tool-overtime-pay-austria-2026.webp',
      title: 'اضافه‌کاری (Überstunden)',
      desc: 'مبلغ اضافه‌کاری ماهانه را با نرخ ۱٫۵ برابر یا اضافه‌کاری روز تعطیل حساب می‌کند.',
      seo: 'اضافه‌کاری در اتریش معمولاً ۱٫۵ برابر نرخ عادی و در روز تعطیل ۲ برابر است. ساعت اضافه، نرخ ساعتی و مبلغ خالص اضافه‌کاری را در این ابزار حساب کنید.',
      fields: [
        { key: 'hourly', label: 'حقوق ساعتی (€)', type: 'number', value: 16, min: 0, step: 0.5 },
        { key: 'hours', label: 'ساعت اضافه‌کاری در ماه', type: 'number', value: 10, min: 0, max: 80 },
        { key: 'rate', label: 'نوع اضافه‌کاری', type: 'select', options: [['1.5', 'عادی (۱٫۵ برابر)'], ['2', 'تعطیل و شب (۲ برابر)']], value: '1.5' },
        { key: 'taxfree', label: 'ادعای معافیت ۸۶ € (فقط ۲۰۲۶)', type: 'select', options: [['1', 'بله'], ['0', 'خیر']], value: '1' }
      ],
      run: function (v) {
        var h = Number(v.hourly || 0), n = Number(v.hours || 0), r = Number(v.rate || 1.5);
        var gross = h * r * n;
        var free = v.taxfree === '1' ? Math.min(86, gross) : 0;
        var net = (gross - free) * 0.82 + free;
        return {
          rows: [
            ['مبلغ ناخالص اضافه‌کاری', money(gross)],
            ['بخش معاف از مالیات (تا ۸۶ €)', money(free)],
            ['برآورد خالص', money(net)],
            ['نرخ هر ساعت', money(h * r)]
          ],
          headline: money(gross),
          ok: true,
          note: 'اضافه‌کاری در اتریش معمولاً ۱٫۵ برابر و در تعطیلات رسمی ۲ برابر پرداخت می‌شود؛ قرارداد جمعی را ببینید.'
        };
      }
    },
    {
      slug: 'grade-convert',
      cat: 'ابزارهای متنی',
      icon: 'cap',
      img: '/assets/tool-cards/tool-grade-convert-austria-2026.webp',
      title: 'تبدیل معدل به مقیاس اتریش',
      desc: 'معدل ایرانی (از ۲۰) را به مقیاس ۱ تا ۵ اتریش و درصد معادل آن تبدیل می‌کند.',
      seo: 'معدل ایرانی با مقیاس نمره‌دهی اتریش یکسان نیست. با این ابزار معادل تقریبی معدل خود را در نظام نمره‌دهی اتریش برای درخواست پذیرش دانشگاه ببینید.',
      fields: [
        { key: 'gpa', label: 'معدل (از ۲۰)', type: 'number', value: 16, min: 0, max: 20, step: 0.25 }
      ],
      run: function (v) {
        var g = Math.max(0, Math.min(20, Number(v.gpa || 0)));
        var pct = (g / 20) * 100;
        var at = pct >= 90 ? 1 : pct >= 80 ? 2 : pct >= 70 ? 3 : pct >= 60 ? 4 : 5;
        var word = { 1: 'بسیار خوب', 2: 'خوب', 3: 'رضایت‌بخش', 4: 'کافی', 5: 'ناکافی' }[at];
        return {
          rows: [['درصد معادل', pct.toLocaleString('fa-IR') + '٪'], ['نمرهٔ اتریشی', at + ' (' + word + ')'], ['معدل ۱۴', 'مرز پایین قبولی در بسیاری از دانشگاه‌ها']],
          headline: at + ' / ۵',
          ok: at <= 3,
          note: 'دانشگاه‌ها اغلب جدول تبدیل رسمی خودشان را دارند؛ این محاسبهٔ تقریبی است.'
        };
      }
    },
    {
      slug: 'gmbh-cost',
      cat: 'مالیات و حقوق',
      icon: 'briefcase',
      img: '/assets/tool-cards/tool-gmbh-cost-austria-2026.webp',
      title: 'هزینهٔ ثبت شرکت GmbH',
      desc: 'سرمایهٔ لازم، سهم نقدی و هزینه‌های ثبت شرکت GmbH در اتریش را حساب می‌کند.',
      seo: 'برای ثبت شرکت GmbH در اتریش به سرمایهٔ ۳۵٬۰۰۰ € نیاز دارید که بخشی از آن نقدی است. با این ابزار هزینه‌های ثبت، دفترخانه و سهم نقدی را برآورد کنید.',
      fields: [
        { key: 'capital', label: 'سرمایهٔ ثبت‌شده (€)', type: 'number', value: 35000, min: 35000, step: 1000 },
        { key: 'founders', label: 'تعداد مؤسس', type: 'number', value: 1, min: 1, max: 5 }
      ],
      run: function (v) {
        var c = Number(v.capital || 35000);
        var cash = c / 2;
        var notary = 1200 + c * 0.01;
        var court = 60;
        var total = cash + notary + court;
        return {
          rows: [
            ['حداقل سرمایه', money(c)],
            ['سهم نقدی لازم در بدو ثبت', money(cash)],
            ['دفترخانه و مشاوره', money(notary)],
            ['کارمزد دادگاه', money(court)],
            ['نقدینگی لازم ابتدایی', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'حداقل سرمایهٔ GmbH در اتریش ۳۵٬۰۰۰ € است که نیمی از آن نقداً پرداخت می‌شود؛ هزینهٔ شرکت صرافی، مهر و بیمه جدا است.'
        };
      }
    },
    {
      slug: 'study-cost',
      cat: 'مسکن و زندگی',
      icon: 'cap',
      img: '/assets/tool-cards/tool-study-cost-austria-2026.webp',
      title: 'هزینهٔ تحصیل در اتریش',
      desc: 'شهریه، اجاره، بیمه و خورد‌و‌خوراک یک سال تحصیل در اتریش را بر اساس دانشگاه و نوع مسکن حساب می‌کند.',
      seo: 'هزینهٔ تحصیل در اتریش ۲۰۲۶ را برآورد کنید: شهریهٔ دانشگاه دولتی یا خصوصی، خوابگاه، بیمه و هزینه‌های زندگی دانشجویی. ارقام را برای بودجه‌بندی ماهانه کنار هم ببینید.',
      fields: [
        { key: 'uni', label: 'نوع دانشگاه', type: 'select', options: [['public', 'دولتی (۷۲۷ € در ترم)'], ['private', 'خصوصی (۹٬۰۰۰ € در سال)']], value: 'public' },
        { key: 'housing', label: 'نوع مسکن', type: 'select', options: [['dorm', 'خوابگاه دانشجویی'], ['flat', 'آپارتمان مشترک'], ['alone', 'آپارتمان مستقل']], value: 'dorm' },
        { key: 'city', label: 'شهر', type: 'select', options: [['wien', 'وین'], ['graz', 'گراتس'], ['linz', 'لینتس'], ['other', 'شهر کوچک']], value: 'wien' }
      ],
      run: function (v) {
        var tuition = v.uni === 'public' ? 726.72 * 2 : 9000;
        var rentBase = { dorm: 350, flat: 430, alone: 650 }[v.housing] || 400;
        var cityF = { wien: 1, graz: 0.92, linz: 0.9, other: 0.8 }[v.city] || 1;
        var rent = rentBase * cityF * 12;
        var ins = 75.5 * 12;
        var food = 320 * 12;
        var other = 120 * 12;
        var total = tuition + rent + ins + food + other;
        return {
          rows: [
            ['شهریهٔ سالانه', money(tuition)],
            ['اجاره (۱۲ ماه)', money(rent)],
            ['بیمهٔ دانشجویی', money(ins)],
            ['خورد‌و‌خوراک', money(food)],
            ['متفرقه و حمل‌و‌نقل', money(other)],
            ['جمع سالانه', money(total)],
            ['ماهانه', money(total / 12)]
          ],
          headline: money(total),
          ok: true,
          note: 'دانشجویان اتحادیهٔ اروپا از شهریه معاف‌اند؛ رقم ۷۲۷ € برای هر ترم و دانشجویان کشورهای دیگر است. خوابگاه ÖAD/ÖJAB ارزان‌ترین گزینه است.'
        };
      }
    },
    {
      slug: 'health-insurance',
      cat: 'کار و بیمه',
      icon: 'shield',
      img: '/assets/tool-cards/tool-health-insurance-austria-2026.webp',
      title: 'هزینهٔ بیمهٔ درمانی',
      desc: 'حق بیمهٔ ماهانهٔ بیمهٔ درمانی را برای دانشجو، خودشتغل یا بیمهٔ اختیاری حساب می‌کند.',
      seo: 'هزینهٔ ماهانهٔ بیمهٔ درمانی در اتریش را برای دانشجو، خودبیمه (Selbstversicherung) یا بیمهٔ اختیاری محاسبه کنید و سهم خود را در سال ۲۰۲۶ برآورد کنید.',
      fields: [
        { key: 'type', label: 'نوع بیمه', type: 'select', options: [['student', 'دانشجویی (۷۵٫۵ €)'], ['self', 'Selbstversicherung'], ['family', 'همراه خانوادهٔ بیمه‌شده']], value: 'student' },
        { key: 'income', label: 'درآمد ماهانه (برای Selbstversicherung)', type: 'number', value: 1200, min: 0, step: 50 }
      ],
      run: function (v) {
        var monthly = v.type === 'student' ? 75.5 : v.type === 'family' ? 0 : Math.max(1200, Number(v.income || 0)) * 0.2685;
        return {
          rows: [
            ['حق بیمهٔ ماهانه', money(monthly)],
            ['سالانه', money(monthly * 12)],
            ['پوشش', v.type === 'family' ? 'رایگان همراه بیمهٔ سرپرست' : 'درمان، بیمارستان، دارو و دندان‌پزشکی پایه']
          ],
          headline: money(monthly),
          ok: true,
          note: 'Selbstversicherung در سال ۲۰۲۶ حداقل حدود ۵۳۷ € پایه دارد و ۲۶٫۸۵٪ آن پرداخت می‌شود؛ رقم دقیق را از ÖGK بگیرید.'
        };
      }
    },
    {
      slug: 'loan-mortgage',
      cat: 'مسکن و زندگی',
      icon: 'home',
      img: '/assets/tool-cards/tool-loan-mortgage-austria-2026.webp',
      title: 'محاسبهٔ قسط وام مسکن',
      desc: 'قسط ماهانه، کل بازپرداخت و سود یک وام مسکن را بر اساس مبلغ، نرخ و مدت حساب می‌کند.',
      seo: 'مبلغ وام، نرخ بهره و مدت بازپرداخت را وارد کنید تا قسط ماهانهٔ وام مسکن، کل سود و هزینهٔ نهایی بازپرداخت را در اتریش ببینید و وام‌های مختلف را مقایسه کنید.',
      fields: [
        { key: 'amount', label: 'مبلغ وام (€)', type: 'number', value: 250000, min: 5000, step: 5000 },
        { key: 'rate', label: 'نرخ سود سالانه (٪)', type: 'number', value: 4, min: 0.1, max: 15, step: 0.1 },
        { key: 'years', label: 'مدت بازپرداخت (سال)', type: 'number', value: 25, min: 1, max: 40 }
      ],
      run: function (v) {
        var p = Number(v.amount || 0), r = Number(v.rate || 0) / 100 / 12, n = Number(v.years || 0) * 12;
        var pay = r > 0 ? p * r / (1 - Math.pow(1 + r, -n)) : p / n;
        var total = pay * n;
        return {
          rows: [
            ['قسط ماهانه', money(pay)],
            ['کل بازپرداخت', money(total)],
            ['کل سود', money(total - p)],
            ['درصد سود نسبت به وام', pct(((total - p) / (p || 1)) * 100)]
          ],
          headline: money(pay),
          ok: true,
          note: 'نرخ‌های اتریش معمولاً متغیر یا با دورهٔ ثابت کوتاه‌اند؛ هزینهٔ ثبت سند و بیمهٔ وام جدا حساب می‌شود.'
        };
      }
    },
    {
      slug: 'vacation-days',
      cat: 'کار و بیمه',
      icon: 'gift',
      img: '/assets/tool-cards/tool-vacation-days-austria-2026.webp',
      title: 'حق مرخصی و روزهای باقی‌مانده',
      desc: 'مرخصی سالانه را بر اساس روزهای کاری در هفته و مدت کارکرد حساب می‌کند و باقی‌مانده را نشان می‌دهد.',
      seo: 'کارمندان در اتریش معمولاً ۲۵ روز کاری مرخصی سالانه دارند. با این ابزار حق مرخصی نسبی و روزهای باقی‌مانده تا پایان سال را بر اساس سابقه و شروع کار حساب کنید.',
      fields: [
        { key: 'week', label: 'روز کاری در هفته', type: 'select', options: [['5', '۵ روز (۲۵ روز مرخصی)'], ['6', '۶ روز (۳۰ روز مرخصی)']], value: '5' },
        { key: 'months', label: 'ماه‌های کارکرد در سال جاری', type: 'number', value: 12, min: 1, max: 12 },
        { key: 'used', label: 'روزهای استفاده‌شده', type: 'number', value: 5, min: 0, max: 40 }
      ],
      run: function (v) {
        var yearly = v.week === '6' ? 30 : 25;
        var ent = yearly * Number(v.months || 12) / 12;
        var left = Math.max(0, ent - Number(v.used || 0));
        return {
          rows: [
            ['استحقاق امسال', (Math.round(ent * 10) / 10).toLocaleString('fa-IR') + ' روز'],
            ['استفاده‌شده', fa(v.used) + ' روز'],
            ['باقی‌مانده', (Math.round(left * 10) / 10).toLocaleString('fa-IR') + ' روز'],
            ['حداقل قانونی', yearly + ' روز کاری در سال']
          ],
          headline: (Math.round(left * 10) / 10).toLocaleString('fa-IR') + ' روز',
          ok: true,
          note: '۵ هفته مرخصی حداقل قانونی در اتریش است؛ برخی قراردادهای جمعی بیشتر می‌دهند. مرخصی استفاده‌نشده تا ۲ سال قابل انتقال است.'
        };
      }
    },
    {
      slug: 'cpi-raise',
      cat: 'کار و بیمه',
      icon: 'chart',
      img: '/assets/tool-cards/tool-cpi-raise-austria-2026.webp',
      title: 'افزایش حقوق با تورم',
      desc: 'قدرت خرید حقوق فعلی را با نرخ تورم سال‌های اخیر می‌سنجد و حقوق معادل امروز را می‌دهد.',
      seo: 'نرخ تورم اتریش قدرت خرید حقوق شما را کم می‌کند. با این ابزار ببینید حقوق فعلی شما در سال‌های آینده چه ارزشی دارد و برای جبران تورم چقدر باید افزایش یابد.',
      fields: [
        { key: 'salary', label: 'حقوق خالص ماهانه وقتی شروع کردید (€)', type: 'number', value: 2500, min: 0, step: 50 },
        { key: 'years', label: 'چند سال پیش؟', type: 'number', value: 3, min: 1, max: 15 },
        { key: 'inflation', label: 'تورم سالانه (٪)', type: 'number', value: 3.5, min: 0, max: 20, step: 0.1 }
      ],
      run: function (v) {
        var s = Number(v.salary || 0), y = Number(v.years || 1), inf = Number(v.inflation || 0) / 100;
        var needed = s * Math.pow(1 + inf, y);
        return {
          rows: [
            ['حقوق آن زمان', money(s)],
            ['معادل امروز برای حفظ قدرت خرید', money(needed)],
            ['اختلاف ماهانه', money(needed - s)],
            ['درصد لازم افزایش', pct((needed / (s || 1) - 1) * 100)]
          ],
          headline: money(needed),
          ok: true,
          note: 'تورم اتریش در سال‌های اخیر حدود ۳ تا ۴ درصد بوده؛ برای مقایسهٔ دقیق از شاخص VPI استفاده کنید.'
        };
      }
    },
    {
      slug: 'car-yearly-cost',
      cat: 'حمل‌و‌نقل',
      icon: 'car',
      img: '/assets/tool-cards/tool-car-yearly-cost-austria-2026.webp',
      title: 'هزینهٔ سالانهٔ خودرو',
      desc: 'بنزین، بیمه، مالیات، سرویس و لاستیک را جمع می‌زند تا بدانید نگه‌داشتن خودرو در سال چقدر می‌شود.',
      seo: 'هزینهٔ سالانهٔ نگهداری خودرو در اتریش ۲۰۲۶ را برآورد کنید: بنزین، بیمه، مالیات و سرویس. ببینید نگهداری خودرو در سال چقدر از بودجهٔ شما را می‌گیرد.',
      fields: [
        { key: 'km', label: 'کیلومتر در سال', type: 'number', value: 12000, min: 1000, step: 500 },
        { key: 'cons', label: 'مصرف (لیتر در ۱۰۰ کیلومتر)', type: 'number', value: 6.5, min: 2, max: 20, step: 0.1 },
        { key: 'price', label: 'قیمت سوخت (€/لیتر)', type: 'number', value: 1.62, min: 0.5, max: 4, step: 0.01 },
        { key: 'insurance', label: 'بیمهٔ سالانه (€)', type: 'number', value: 900, min: 0, step: 50 }
      ],
      run: function (v) {
        var km = Number(v.km || 0), L = km / 100 * Number(v.cons || 0), fuel = L * Number(v.price || 0);
        var tax = 260, service = 450, tires = 300, park = 240;
        var ins = Number(v.insurance || 0);
        var total = fuel + ins + tax + service + tires + park;
        return {
          rows: [
            ['سوخت (' + fa(L) + ' لیتر)', money(fuel)],
            ['بیمه', money(ins)],
            ['مالیات خودرو و موتور', money(tax)],
            ['سرویس و تعمیر', money(service)],
            ['لاستیک', money(tires)],
            ['پارکینگ', money(park)],
            ['جمع سالانه', money(total)],
            ['هزینهٔ هر کیلومتر', money(total / (km || 1))]
          ],
          headline: money(total),
          ok: true,
          note: 'مالیات موتور (Motorbezogene Versicherungssteuer) با قدرت موتور تغییر می‌کند؛ ارقام سرویس و پارکینگ متوسط وین است.'
        };
      }
    }
  ];

  /* نشانی فارسی هر ابزار؛ آدرس لاتین قدیمی به این نشانی ۳۰۱ می‌شود. */
  var PATHS = {
    'residence-checklist': 'چکلیست-مدارک-اقامت',
    'rwr-points': 'امتیاز-کارت-rwr',
    'graduation-residence': 'اقامت-فارغالتحصیلان',
    'residence-deadline': 'مهلت-تمدید-اقامت',
    'police-record': 'گواهی-عدم-سوءپیشینه',
    'marriage-divorce': 'ثبت-ازدواج-و-طلاق',
    'permanent-residence': 'اقامت-دائم-و-تابعیت',
    'financial-proof': 'تمکن-مالی',
    'brutto-netto': 'حقوق-ناخالص-به-خالص',
    'familienbonus': 'تخفیف-مالیاتی-فرزندان',
    'freelancer-tax': 'مالیات-فریلنسر',
    'property-purchase': 'هزینه-خرید-ملک',
    'nova-car': 'مالیات-خودرو',
    'living-compare': 'هزینه-زندگی-در-اتریش',
    'move-in-cost': 'هزینه-شروع-اجاره',
    'richtwert-rent': 'سقف-اجاره',
    'rent-increase': 'افزایش-اجاره',
    'vacation-pay': 'حقوق-13-و-14',
    'hourly-monthly': 'حقوق-ساعتی-و-ماهانه',
    'commute-cost': 'هزینه-رفت-و-آمد',
    'car-insurance': 'بیمه-خودرو',
    'kita-cost': 'هزینه-مهدکودک',
    'german-level': 'سطح-زبان-آلمانی',
    'exam-score': 'نمره-آزمون-زبان',
    'transit-ticket': 'بلیت-حملونقل',
    'license-conversion': 'تبدیل-گواهینامه',
    'german-letter': 'نامه-آلمانی',
    'route-check': 'انتخاب-مسیر-مهاجرت',
    'migration-budget': 'بودجه-مهاجرت',
    'overtime-pay': 'اضافه‌کاری',
    'grade-convert': 'تبدیل-معدل',
    'gmbh-cost': 'هزینه-ثبت-شرکت',
    'study-cost': 'هزینه-تحصیل-در-اتریش',
    'health-insurance': 'هزینه-بیمه-درمانی',
    'loan-mortgage': 'محاسبه-قسط-وام',
    'vacation-days': 'حق-مرخصی',
    'cpi-raise': 'افزایش-حقوق-با-تورم',
    'car-yearly-cost': 'هزینه-سالانه-خودرو'
  };
  TOOLS.forEach(function (t) { t.path = PATHS[t.slug] || t.slug; });

  window.OTR_TOOLS = { list: TOOLS, cats: ['اقامت و ویزا', 'مالیات و حقوق', 'مسکن و زندگی', 'کار و بیمه', 'زبان آلمانی', 'حمل‌و‌نقل', 'ابزارهای متنی'], fa: fa, money: money, pct: pct, faDate: faDate };
})();
