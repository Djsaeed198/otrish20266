/* بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش ۲۰۲۶ و Familienbonus Plus.
   ابزار تعاملی انتهای مقالهٔ /article/austria-government-benefits-2026 و
   مقالهٔ /article/Familienbonus_Plus_در_اتریش_۲۰۲۶.
   سرور این بخش را در HTML اولیه نمی‌گذارد چون React محتوای #root را از نو
   می‌سازد؛ این اسکریپت بخش را یک بار، درست پیش از بخش پرسش‌های متداول
   (انتهای محتوای مقاله) اضافه می‌کند و نتیجه را بر اساس انتخاب کاربر
   به‌صورت تقریبی نشان می‌دهد. نتیجه جنبهٔ اطلاع‌رسانی دارد و جایگزین
   تصمیم رسمی نهادهای اتریش نیست. */
(function () {
  'use strict';
  var WIDGET_ID = 'otr-benefits-check';
  var STYLE_ID = 'otr-benefits-check-style';
  var PATH_BENEFITS = '/article/austria-government-benefits-2026';
  var PATH_FAMILIENBONUS = '/article/Familienbonus_Plus_در_اتریش_۲۰۲۶';

  function normPath(value) {
    var out = String(value || '');
    try { out = decodeURIComponent(out); } catch (e) { /* keep raw */ }
    out = out.replace(/\/+$/, '');
    try { if (out.normalize) out = out.normalize('NFC'); } catch (e) { /* ignore */ }
    return out;
  }
  function pageMode() {
    var path = normPath(location.pathname);
    if (path === PATH_BENEFITS) return 'benefits';
    if (path === normPath(PATH_FAMILIENBONUS)) return 'familienbonus';
    return '';
  }

  var STATES = [
    ['wien', 'وین (Wien)'],
    ['noe', 'نیدراوترایش (Niederösterreich)'],
    ['ooe', 'اوبراوترایش (Oberösterreich)'],
    ['stmk', 'اشتایرمارک (Steiermark)'],
    ['tirol', 'تیرول (Tirol)'],
    ['ktn', 'کرنتن (Kärnten)'],
    ['sbg', 'زالتسبورگ (Salzburg)'],
    ['vbg', 'فورارلبرگ (Vorarlberg)'],
    ['bgl', 'بورگنلاند (Burgenland)']
  ];
  var RESIDENCE = [
    ['perm', 'اقامت دائم (Daueraufenthalt / Niederlassungsbewilligung)'],
    ['rwr', 'اقامت کاری قرمز-سفید-قرمز (RWR)'],
    ['blue', 'کارت آبی اروپا (Blaue Karte)'],
    ['family', 'اقامت خانوادگی'],
    ['student', 'اقامت دانشجویی'],
    ['eu', 'تابعیت اتریش یا اتحادیهٔ اروپا'],
    ['asylum', 'پناهندگی یا حمایت موقت'],
    ['unknown', 'مطمئن نیستم']
  ];
  var EMPLOYMENT = [
    ['full', 'شاغل تمام‌وقت'],
    ['part', 'شاغل پاره‌وقت'],
    ['self', 'خودکارآفرین'],
    ['unemployed', 'بیکار / جویای کار'],
    ['student', 'دانشجو'],
    ['retired', 'بازنشسته'],
    ['homemaker', 'خانه‌دار']
  ];

  var CSS = ''
    + '#' + WIDGET_ID + '{scroll-margin-top:6rem;border:1px solid #e3ddd3;border-radius:1.5rem;background:#fff;padding:1.5rem;box-shadow:0 1px 2px rgba(0,0,0,.05);color:#102a2e;font-family:Vazirmatn,system-ui,-apple-system,sans-serif;direction:rtl}'
    + '@media(min-width:640px){#' + WIDGET_ID + '{padding:2rem}}'
    + '#' + WIDGET_ID + ' .obc-h2{margin:0;font-size:1.25rem;font-weight:800;line-height:1.8;color:#102a2e}'
    + '#' + WIDGET_ID + ' .obc-lead{margin:.6rem 0 0;font-size:.93rem;line-height:2;color:#3d5256}'
    + '#' + WIDGET_ID + ' .obc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px 16px;margin-top:1.25rem}'
    + '#' + WIDGET_ID + ' .obc-field{display:flex;flex-direction:column;gap:6px;min-width:0}'
    + '#' + WIDGET_ID + ' .obc-field label{font-size:.8rem;font-weight:800;color:#102a2e}'
    + '#' + WIDGET_ID + ' .obc-field select,#' + WIDGET_ID + ' .obc-field input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #e3ddd3;border-radius:12px;background:#fbfaf7;color:#102a2e;font-family:inherit;font-size:.88rem;line-height:1.7;outline:none}'
    + '#' + WIDGET_ID + ' .obc-field select:focus,#' + WIDGET_ID + ' .obc-field input:focus{border-color:#0b2933;box-shadow:0 0 0 3px rgba(11,41,51,.12)}'
    + '#' + WIDGET_ID + ' .obc-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:1.15rem}'
    + '#' + WIDGET_ID + ' .obc-btn{appearance:none;border:0;cursor:pointer;border-radius:999px;background:#0b2933;color:#ffc45c;font-family:inherit;font-size:.9rem;font-weight:800;padding:11px 24px;line-height:1.6}'
    + '#' + WIDGET_ID + ' .obc-hint{font-size:.78rem;color:#6d6353;line-height:1.9}'
    + '#' + WIDGET_ID + ' .obc-summary{margin-top:1.15rem;border-radius:18px;background:#0b2933;color:#fff;padding:16px 18px;line-height:2;font-size:.9rem}'
    + '#' + WIDGET_ID + ' .obc-summary strong{color:#ffc45c;font-weight:800}'
    + '#' + WIDGET_ID + ' .obc-list{display:flex;flex-direction:column;gap:10px;margin-top:1rem}'
    + '#' + WIDGET_ID + ' .obc-item{border:1px solid #ece7df;border-radius:16px;background:#fbfaf7;padding:13px 15px}'
    + '#' + WIDGET_ID + ' .obc-item-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}'
    + '#' + WIDGET_ID + ' .obc-item-title{font-size:.9rem;font-weight:800;color:#102a2e;line-height:1.8}'
    + '#' + WIDGET_ID + ' .obc-badge{display:inline-block;font-size:.72rem;font-weight:800;border-radius:999px;padding:3px 11px;border:1px solid transparent;white-space:nowrap}'
    + '#' + WIDGET_ID + ' .obc-badge--likely{background:#e7f6ec;border-color:#b7e2c4;color:#166534}'
    + '#' + WIDGET_ID + ' .obc-badge--check{background:#fff4e0;border-color:#f3d9a4;color:#92400e}'
    + '#' + WIDGET_ID + ' .obc-badge--unlikely{background:#fde8e8;border-color:#f5c2c2;color:#991b1b}'
    + '#' + WIDGET_ID + ' .obc-badge--none{background:#f1f0ee;border-color:#ddd9d2;color:#6d6353}'
    + '#' + WIDGET_ID + ' .obc-amount{margin-top:5px;font-size:.86rem;font-weight:800;color:#9a3412;line-height:1.9}'
    + '#' + WIDGET_ID + ' .obc-note{margin-top:4px;font-size:.78rem;line-height:1.95;color:#4a6266}'
    + '#' + WIDGET_ID + ' .obc-note a{color:#9a3412;font-weight:800;text-decoration:none}'
    + '#' + WIDGET_ID + ' .obc-danger{margin-top:1rem;border:1px solid #f5c2c2;border-radius:14px;background:#fdf2f2;padding:11px 14px;font-size:.8rem;line-height:1.95;color:#7f1d1d}'
    + '#' + WIDGET_ID + ' .obc-disclaimer{margin:1rem 0 0;border-top:1px dashed #e3ddd3;padding-top:12px;font-size:.76rem;line-height:1.95;color:#6d6353}';

  var STATUS = {
    likely: { label: 'احتمال زیاد', cls: 'likely' },
    check: { label: 'نیاز به بررسی', cls: 'check' },
    unlikely: { label: 'بعید / محدود', cls: 'unlikely' },
    none: { label: 'مربوط نیست', cls: 'none' }
  };

  function faNum(value, digits) {
    var n = Number(value);
    if (!isFinite(n)) return String(value);
    try {
      return n.toLocaleString('fa-IR', { maximumFractionDigits: typeof digits === 'number' ? digits : 2 });
    } catch (e) {
      return String(Math.round(n * 100) / 100);
    }
  }
  function euro(value, digits) { return faNum(value, digits) + ' یورو'; }
  function stateLabel(key) {
    for (var i = 0; i < STATES.length; i++) if (STATES[i][0] === key) return STATES[i][1];
    return key;
  }
  function toLatinDigits(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[^0-9.]/g, '');
  }
  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function options(list) {
    return list.map(function (row) {
      return '<option value="' + esc(row[0]) + '">' + esc(row[1]) + '</option>';
    }).join('');
  }

  function widgetHtml(mode) {
    var isFb = mode === 'familienbonus';
    var kids = '';
    for (var i = 0; i <= 5; i++) {
      kids += '<option value="' + i + '"' + (i === 0 ? ' selected' : '') + '>' + (i === 5 ? '۵ یا بیشتر' : faNum(i, 0)) + '</option>';
    }
    return ''
      + '<h2 class="obc-h2">' + (isFb ? 'بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند' : 'بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش') + '</h2>'
      + '<p class="obc-lead">' + (isFb ? 'ایالت، نوع اقامت، اشتغال، درآمد خالص ماهانهٔ خانوار و تعداد فرزندان را انتخاب کنید تا ببینید تقریباً چه مبلغی از Familienbonus Plus و کمک‌هزینه‌های فرزند برای شما ممکن است. این بررسی سریع، تقریبی و غیررسمی است.' : 'ایالت، نوع اقامت، اشتغال، درآمد خالص ماهانهٔ خانوار و تعداد فرزندان را انتخاب کنید تا ببینید تقریباً کدام کمک‌هزینه‌ها برای شما ممکن است. این بررسی سریع، تقریبی و غیررسمی است.') + '</p>'
      + '<form class="obc-form" novalidate>'
      + '<div class="obc-grid">'
      + '<div class="obc-field"><label for="obc-state">ایالت محل زندگی</label><select id="obc-state" name="state">' + options(STATES) + '</select></div>'
      + '<div class="obc-field"><label for="obc-residence">نوع اقامت</label><select id="obc-residence" name="residence">' + options(RESIDENCE) + '</select></div>'
      + '<div class="obc-field"><label for="obc-employment">وضعیت اشتغال</label><select id="obc-employment" name="employment">' + options(EMPLOYMENT) + '</select></div>'
      + '<div class="obc-field"><label for="obc-income">درآمد خالص ماهانهٔ خانوار (یورو)</label><input id="obc-income" name="income" type="number" inputmode="numeric" min="0" step="50" value="2500" placeholder="مثلاً 2500"></div>'
      + '<div class="obc-field"><label for="obc-children">تعداد فرزندان زیر ۱۸ سال</label><select id="obc-children" name="children">' + kids + '</select></div>'
      + '</div>'
      + '<div class="obc-actions"><button type="submit" class="obc-btn">بررسی واجد شرایط بودن</button><span class="obc-hint">نتیجه با هر تغییر به‌روز می‌شود.</span></div>'
      + '</form>'
      + '<div class="obc-results" id="obc-results" aria-live="polite"></div>'
      + '<p class="obc-disclaimer"><strong>سلب مسئولیت:</strong> این ابزار فقط بررسی اولیه و تقریبی است و جایگزین تصمیم رسمی نهادهای دولتی اتریش یا مشاورهٔ حقوقی و مالیاتی نیست. ملاک نهایی، مقررات رسمی فدرال و ایالت محل زندگی شماست. برای بررسی دقیق‌تر پرونده می‌توانید <a href="/contact">با اتریش‌نشین در ارتباط باشید</a>.</p>';
  }

  function itemHtml(item) {
    var st = STATUS[item.status] || STATUS.check;
    return ''
      + '<div class="obc-item">'
      + '<div class="obc-item-head"><span class="obc-item-title">' + esc(item.title) + '</span><span class="obc-badge obc-badge--' + st.cls + '">' + st.label + '</span></div>'
      + (item.amount ? '<div class="obc-amount">' + item.amount + '</div>' : '')
      + (item.note ? '<div class="obc-note">' + item.note + '</div>' : '')
      + '</div>';
  }

  function compute(values, mode) {
    var isFb = mode === 'familienbonus';
    var n = values.children;
    var income = values.income;
    var state = values.state;
    var res = values.residence;
    var emp = values.employment;
    var stateName = stateLabel(state);
    var items = [];
    var thirdCountry = res !== 'eu';
    var taxPayer = emp === 'full' || emp === 'part' || emp === 'self' || emp === 'retired';
    var isStudent = emp === 'student' || res === 'student';
    var lowIncome = 1800 + 450 * n;
    var midIncome = 2800 + 550 * n;
    var monthlyMin = 0;
    var monthlyMax = 0;
    var taxCreditMax = 0;

    function add(title, status, amount, note) {
      items.push({ title: title, status: status, amount: amount || '', note: note || '' });
    }

    /* ۱) Familienbeihilfe + Kinderabsetzbetrag */
    if (n > 0) {
      var perMin = 138.4 + 70.9;
      var perMax = 171.8 + 70.9;
      monthlyMin = perMin * n;
      monthlyMax = perMax * n;
      var fbStatus = (res === 'asylum' || res === 'unknown') ? 'check' : 'likely';
      add('کمک‌هزینهٔ فرزند (Familienbeihilfe + Kinderabsetzbetrag)', fbStatus,
        'حدود ' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + ' در ماه برای ' + faNum(n, 0) + ' فرزند',
        'برای هر فرزند زیر ۱۸ سال: بین ۱۳۸٫۴۰ تا ۱۷۱٫۸۰ یورو (بر اساس سن) به‌علاوهٔ ۷۰٫۹۰ یورو Kinderabsetzbetrag. افزایش Geschwisterstaffelung برای دو فرزند یا بیشتر در این تخمین لحاظ نشده است.'
        + (res === 'asylum' ? ' برای پناهندگی یا حمایت موقت، نوع حمایت و شرایط اقامت تعیین‌کننده است.' : '')
        + (res === 'unknown' ? ' چون نوع اقامت مشخص نیست، ممکن است شرایط اقامتی متفاوت باشد.' : ''));
    } else {
      add('کمک‌هزینهٔ فرزند (Familienbeihilfe)', 'none', '', 'فرزند زیر ۱۸ سال ندارید؛ مشمول این کمک‌هزینه نیستید.');
    }

    /* ۲) Familienbonus Plus */
    if (n > 0) {
      taxCreditMax = 2000 * n;
      var fbNote = 'اعتبار مالیاتی است و از مالیات بر درآمد کسر می‌شود؛ تا سقف ۲٬۰۰۰ یورو در سال (۱۶۶٫۶۸ یورو در ماه) برای هر فرزند زیر ۱۸ سال و ۷۰۰ یورو در سال برای فرزند ۱۸ سال به بالا در صورت ادامهٔ Familienbeihilfe. فقط وقتی اثر دارد که مالیات بر درآمد بپردازید و نمی‌تواند مالیات را منفی کند.'
        + (isFb ? ' شرط پایه، استحقاق Familienbeihilfe است؛ اعتبار را می‌توان از طریق کارفرما (ماهانه) یا اظهارنامه مالیاتی (سالانه) مطالبه کرد. برای مقایسه با کمک‌هزینه‌ها، <a href="/article/austria-government-benefits-2026">راهنمای کمک‌هزینه‌های دولتی اتریش ۲۰۲۶</a> را ببینید.' : '');
      if (taxPayer) {
        add('تخفیف مالیاتی خانواده (Familienbonus Plus)', income >= 1200 ? 'likely' : 'check',
          'تا ' + euro(taxCreditMax, 0) + ' در سال (سقف)',
          fbNote);
      } else {
        add('تخفیف مالیاتی خانواده (Familienbonus Plus)', 'check',
          'تا ' + euro(taxCreditMax, 0) + ' در سال (اگر مالیات بپردازید)',
          fbNote);
      }
      if (isFb && res !== 'eu' && res !== 'perm' && res !== 'rwr' && res !== 'blue' && res !== 'family') {
        items[items.length - 1].status = 'check';
        items[items.length - 1].note += ' نوع اقامت انتخاب‌شده را از نظر استحقاق Familienbeihilfe بررسی کنید.';
      }
      if (isFb && (!taxPayer || income < 1200)) {
        add('مکمل مالیاتی فرزند (Kindermehrbetrag)', 'check',
          'مبلغ و شرایط جداگانه',
          'وقتی مالیات قابل پرداخت کمتر از Familienbonus Plus باشد، کل اعتبار به پول نقد تبدیل نمی‌شود؛ در این حالت ممکن است Kindermehrbetrag مطرح شود. شرایط را در اظهارنامهٔ مالیاتی یا با مشاور مالیاتی بررسی کنید.');
      }
    } else {
      add('تخفیف مالیاتی خانواده (Familienbonus Plus)', 'none', '',
        'فرزند زیر ۱۸ سال ندارید؛ مشمول این تخفیف مالیاتی نیستید.'
        + (isFb ? ' اگر فرزند ۱۸ سال به بالا دارید که Familienbeihilfe می‌گیرد، اعتبار کاهش‌یافته تا ۷۰۰ یورو در سال مطرح است.' : ''));
    }

    /* ۳) Wohnbeihilfe */
    var wbStatus = income <= lowIncome ? 'likely' : (income <= midIncome ? 'check' : 'unlikely');
    add('کمک‌هزینهٔ مسکن (Wohnbeihilfe)', wbStatus,
      'مبلغ متغیر؛ به ایالت، اجاره و درآمد بستگی دارد',
      'سقف درآمد و شرایط در ' + stateName + ' جداست؛ مستأجر بودن و قرارداد اجاره هم لازم است. '
      + (wbStatus === 'likely' ? 'با درآمد و بعد خانوار شما، بررسی درخواست منطقی است.' : wbStatus === 'check' ? 'بستگی به سقف درآمد ایالت شما دارد.' : 'با این درآمد معمولاً از سقف درآمدی ایالت بالاتر هستید.') );

    /* ۴) Heizkostenzuschuss */
    if (state === 'stmk') {
      if (res === 'eu') {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'likely',
          '۳۴۰ یورو برای فصل ۲۰۲۶/۲۰۲۷',
          'شرایط: حداقل ۵ سال اقامت اصلی در اشتایرمارک و رعایت سقف درآمد خانوار. مهلت درخواست: ۱ اکتبر ۲۰۲۶ تا ۲۶ فوریه ۲۰۲۷.');
      } else if (res === 'unknown') {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'check',
          '۳۴۰ یورو برای فصل ۲۰۲۶/۲۰۲۷',
          'در برنامهٔ اشتایرمارک برای ۲۰۲۶/۲۰۲۷ اتباع کشورهای ثالث واجد شرایط نیستند؛ اگر تابعیت اتحادیهٔ اروپا دارید، بررسی کنید.');
      } else {
        add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss اشتایرمارک)', 'unlikely', '',
          'در برنامهٔ اشتایرمارک برای ۲۰۲۶/۲۰۲۷، اتباع کشورهای ثالث واجد شرایط نیستند؛ اقامت قانونی به‌تنهایی کافی نیست.');
      }
    } else if (income <= lowIncome) {
      add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss)', 'check',
        'مبلغ بسته به ایالت (نمونه: ۳۴۰ یورو در اشتایرمارک)',
        'برنامهٔ گرمایش به ایالت ' + stateName + ' بستگی دارد و سقف درآمد هر ایالت جداست؛ با درآمد و بعد خانوار شما بررسی آن منطقی است.');
    } else {
      add('کمک‌هزینهٔ گرمایش (Heizkostenzuschuss)', 'unlikely',
        'مبلغ و شرایط هر ایالت جداست',
        'این کمک‌ها معمولاً مخصوص خانوارهای کم‌درآمد است؛ اگر برنامهٔ ایالت ' + stateName + ' سقف بالاتری دارد، درخواست را بررسی کنید.');
    }

    /* ۵) Studienbeihilfe */
    if (isStudent) {
      add('کمک‌هزینهٔ تحصیلی (Studienbeihilfe)', 'check',
        'تا ۱٬۰۷۲ یورو در ماه (حداکثر پایه)',
        (n > 0 ? 'برای دانشجویان دارای فرزند، ۱۴۴ یورو در ماه برای هر فرزند اضافه می‌شود. ' : '')
        + 'مبلغ به درآمد، سن، وضعیت تأهل و پیشرفت تحصیلی بستگی دارد؛ برای اتباع خارجی نوع اقامت و سابقهٔ اقامت هم بررسی می‌شود. صرف اقامت دانشجویی کافی نیست.');
    }

    /* ۶) Bildungsförderung */
    if (emp === 'unemployed') {
      add('حمایت آموزشی (Bildungsförderung / AMS)', 'likely',
        'هزینهٔ دوره (متغیر)',
        'AMS در شرایط مشخص ممکن است هزینهٔ دورهٔ آموزشی و بازآموزی را بپوشاند؛ درخواست باید پیش از شروع دوره ثبت شود.'
        + (state === 'wien' ? ' برای ساکنان وین، waff Bildungskonto هم بین ۵۰۰ تا ۵٬۰۰۰ یورو اعتبار حمایتی دارد.' : ''));
    } else if (state === 'wien') {
      add('حمایت آموزشی (waff Bildungskonto و AMS)', 'check',
        '۵۰۰ تا ۵٬۰۰۰ یورو اعتبار حمایتی (waff)',
        'برای ساکنان وین؛ AMS و Arbeiterkammer هم برنامه‌های آموزشی دارند. شرایط هر برنامه جداگانه بررسی می‌شود.');
    } else {
      add('حمایت آموزشی (Bildungsförderung)', 'check',
        'متغیر؛ بسته به دوره و برنامه',
        'برنامه‌های AMS و Arbeiterkammer و ایالت ' + stateName + ' برای آموزش و ارتقای مهارت وجود دارد؛ بسته به دوره قابل بررسی است.');
    }

    /* ۷) Mehrkindzuschlag */
    if (n >= 3) {
      var annual = income * 12;
      add('کمک‌هزینهٔ خانواده‌های دارای چند فرزند (Mehrkindzuschlag)',
        annual <= 55000 ? 'likely' : 'check',
        euro(24.4, 2) + ' در ماه برای هر فرزند سوم و بعدی',
        (annual <= 55000
          ? 'به شرط اینکه درآمد مشمول مالیاتی سال قبل بیش از ۵۵٬۰۰۰ یورو نباشد؛ سالانه از طریق اظهارنامه مالیاتی یا Arbeitnehmerveranlagung درخواست می‌شود.'
          : 'با درآمد تقریبی سالانهٔ شما ممکن است از سقف ۵۵٬۰۰۰ یورو (درآمد مشمول مالیاتی) بالاتر باشید؛ شرایط درآمدی را بررسی کنید.'));
    }

    /* جمع‌بندی */
    var summary = '';
    if (isFb) {
      if (n > 0) {
        summary = 'اعتبار اسمی Familienbonus Plus برای ' + faNum(n, 0) + ' فرزند زیر ۱۸ سال: <strong>تا ' + euro(taxCreditMax, 0) + '</strong> در سال';
        if (taxPayer && income >= 1200) {
          summary += ' — کمک نقدی Familienbeihilfe: حدود <strong>' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + '</strong> در ماه';
        } else {
          summary += ' — اما با وضعیت شغلی و درآمد فعلی، مالیات قابل پرداخت ممکن است کافی نباشد و اثر کامل این اعتبار قطعی نیست';
        }
      } else {
        summary = 'برای فرزند زیر ۱۸ سال، Familienbonus Plus محاسبه نمی‌شود. اگر فرزند ۱۸ سال به بالا دارید که Familienbeihilfe می‌گیرد، اعتبار کاهش‌یافته تا ۷۰۰ یورو در سال مطرح است؛ گزینه‌های مسکن، گرمایش و آموزش را در فهرست زیر ببینید.';
      }
      items.sort(function (a, b) {
        var af = a.title.indexOf('Familienbonus Plus') >= 0 ? 0 : 1;
        var bf = b.title.indexOf('Familienbonus Plus') >= 0 ? 0 : 1;
        return af - bf;
      });
    } else if (n > 0) {
      summary += 'جمع تقریبی کمک‌های نقدی ماهانه: <strong>' + euro(monthlyMin - monthlyMin % 1, 0) + ' تا ' + euro(monthlyMax - monthlyMax % 1, 0) + '</strong> در ماه';
      if (taxCreditMax > 0) {
        summary += (taxPayer ? ' — اعتبار مالیاتی خانواده تا <strong>' + euro(taxCreditMax, 0) + '</strong> در سال' : ' — اعتبار مالیاتی خانواده (در صورت پرداخت مالیات) تا <strong>' + euro(taxCreditMax, 0) + '</strong> در سال');
      }
    } else {
      summary = 'با این مشخصات، کمک نقدی ماهانهٔ مربوط به فرزند پیش‌بینی نمی‌شود؛ گزینه‌های مسکن، گرمایش و آموزش را در فهرست زیر ببینید.';
    }

    var html = '<div class="obc-summary">' + summary + '</div>';
    if (res === 'asylum') {
      html += '<div class="obc-danger">برای پناهندگی یا حمایت موقت، نوع حمایت (Asylberechtigt یا subsidiär Schutzberechtigt) و مدت اقامت تعیین‌کننده است؛ این نتیجه فقط تقریبی است و باید با مرجع رسمی بررسی شود.</div>';
    }
    html += '<div class="obc-list">' + items.map(itemHtml).join('') + '</div>';
    return html;
  }

  function readValues(form) {
    var incomeEl = form.querySelector('#obc-income');
    var raw = toLatinDigits(incomeEl && incomeEl.value);
    var income = raw ? parseFloat(raw) : 0;
    if (!isFinite(income) || income < 0) income = 0;
    var childrenEl = form.querySelector('#obc-children');
    var children = parseInt(childrenEl && childrenEl.value, 10);
    if (!isFinite(children) || children < 0) children = 0;
    if (children > 5) children = 5;
    return {
      state: form.querySelector('#obc-state').value,
      residence: form.querySelector('#obc-residence').value,
      employment: form.querySelector('#obc-employment').value,
      income: income,
      children: children
    };
  }

  function update(form, mode) {
    var host = form.closest ? form.closest('#' + WIDGET_ID) : form.parentElement;
    var out = (host || form).querySelector('#obc-results');
    if (!out) return;
    try {
      out.innerHTML = compute(readValues(form), mode);
    } catch (e) {
      out.innerHTML = '<div class="obc-note">محاسبه انجام نشد؛ گزینه‌ها را دوباره انتخاب کنید.</div>';
    }
  }

  function build(mode) {
    var el = document.createElement('section');
    el.id = WIDGET_ID;
    el.setAttribute('aria-label', mode === 'familienbonus' ? 'بررسی اولیهٔ واجد شرایط بودن Familienbonus Plus و کمک‌هزینه‌های فرزند' : 'بررسی اولیهٔ واجد شرایط بودن کمک‌هزینه‌های دولتی اتریش');
    el.innerHTML = widgetHtml(mode);
    var form = el.querySelector('form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        update(form, mode);
      });
      form.addEventListener('change', function () { update(form, mode); });
      form.addEventListener('input', function () { update(form, mode); });
      update(form, mode);
    }
    return el;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function scrollToWidget() {
    var el = document.getElementById(WIDGET_ID);
    if (!el) return false;
    try { el.scrollIntoView({ behavior: 'instant', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    return true;
  }

  function ensure() {
    var mode = pageMode();
    if (!mode) return;
    if (document.getElementById(WIDGET_ID)) return;
    var root = document.getElementById('root');
    if (!root) return;
    /* محتوای مقاله را React می‌سازد؛ بخش پرسش‌های متداول نشانهٔ آماده بودن آن است. */
    var faq = root.querySelector('section#faq');
    var summary = root.querySelector('section#summary');
    if (!faq && !summary) return;
    injectStyle();
    var el = build(mode);
    if (faq && faq.parentElement) {
      faq.parentElement.insertBefore(el, faq);
    } else if (summary && summary.parentElement) {
      summary.parentElement.insertBefore(el, summary.nextSibling);
    } else {
      root.appendChild(el);
    }
    if (location.hash === '#' + WIDGET_ID) setTimeout(scrollToWidget, 80);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; ensure(); }, 120);
  }

  ensure();
  var root = document.getElementById('root');
  if (root && window.MutationObserver) {
    try {
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    } catch (e) { /* ignore */ }
  }
  setInterval(ensure, 700);
  window.addEventListener('popstate', schedule);
  /* لینک‌های داخلی به بخش بررسی اولیه (مثلاً از خلاصهٔ بالای مقاله) پس از تزریق ابزار مستقیم به آن برسند. */
  document.addEventListener('click', function (ev) {
    var target = ev.target;
    var link = target && target.closest ? target.closest('a[href="#' + WIDGET_ID + '"]') : null;
    if (!link) return;
    ev.preventDefault();
    try { if (history.replaceState) history.replaceState(null, '', '#' + WIDGET_ID); } catch (e) { /* ignore */ }
    if (scrollToWidget()) return;
    var tries = 0;
    var timer = setInterval(function () {
      ensure();
      tries++;
      if (scrollToWidget() || tries > 25) clearInterval(timer);
    }, 100);
  });
})();
