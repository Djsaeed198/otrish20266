/* ==========================================================================
   اتریش‌نشین — «قدم بعدی» در مقاله‌های هم‌موضوع ورود به اتریش
   روی مقاله‌هایی که موضوعشان به استقرار در اتریش مربوط است (ثبت نشانی، بیمه،
   حساب بانکی، اجاره، کارت اقامت، مدرسه و...) یک بلوک کوتاه به انتهای ستون
   مقاله اضافه می‌کند که به مقالهٔ کامل /settlement لینک می‌دهد.
   نقشهٔ slug ← جمله/لنگرمتن از data/article-settlement-links.json ساخته می‌شود؛
   نسخهٔ سرور-رندرشده هم در app.js همین لینک را دارد، پس اگر آن بلوک در صفحه
   مانده باشد این اسکریپت دوباره اضافه نمی‌کند.
   ========================================================================== */
(function () {
  'use strict';

  var LINKS = 
{
  "چکلیست_کامل_اولین_ماه_زندگی_در_اتریش": {
    "text": "برای اینکه هیچ گامی از این فهرست جا نیفتد",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "مراحل_ثبت_آدرس_پس_از_ورود": {
    "text": "این تازه گام اول است؛ ادامهٔ مسیر در",
    "label": "راهنمای گام‌به‌گام ۸ اقدام اداری پس از ورود"
  },
  "ثبت_نشانی_در_اتریش_و_meldezettel": {
    "text": "بعد از Meldezettel نوبت چه کاری است؟ ترتیب کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "نحوه_دریافت_کارت_بیمه_الکترونیکی_اتریش": {
    "text": "جای این کارت در مسیر استقرار کجاست؟ ببینید در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا e-card"
  },
  "مقایسه_سیستم_بانکی_اتریش_با_بانکداری_بینالمللی": {
    "text": "حساب بانکی بدون Meldezettel باز نمی‌شود؛ ترتیب درست در",
    "label": "برنامهٔ ۹۰ روز اول پس از ورود به اتریش"
  },
  "مراحل_درخواست_و_تمدید_کارت_اقامت": {
    "text": "کارت اقامت گام پنجم است، نه اول؛ مسیر کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بیمهٔ_درمانی_قانونی_و_e-card_در_اتریش": {
    "text": "کل مسیر استقرار (ثبت آدرس، اجاره، بانک، بیمه) در",
    "label": "راهنمای ۸ اقدام پس از ورود به اتریش"
  },
  "راهنمای_جامع_اجاره_خانه_در_اتریش": {
    "text": "اجاره‌نامه شرط کارت اقامت است؛ جای آن در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "ودیعهٔ_اجاره_و_تحویل_خانه_در_اتریش": {
    "text": "پس از تحویل خانه چه چیزی در انتظار شماست؟ در",
    "label": "گام‌های بعد از اجاره‌نامه تا کارت اقامت"
  },
  "زندگی_در_اتریش_راهنمای_جامع_۲۰۲۶": {
    "text": "برای هفتهٔ اول و ۹۰ روز اول، این فهرست دقیق‌تر است:",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "ثبتنام_کودک_در_مهدکودک_وین": {
    "text": "مدرسه و مهدکودک گام هفتم است؛ کل فهرست در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "۷_اشتباه_باطل_شدن_کارت_اقامت_اتریش": {
    "text": "بیشتر این اشتباه‌ها از بی‌ترتیبی گام‌ها می‌آید؛ ترتیب درست در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "چالشهای_اداری_مهاجران_در_اتریش": {
    "text": "برای رد کردن نوبت‌ها و پیگیری‌ها، نقشهٔ کار در",
    "label": "راهنمای ۸ اقدام اداری پس از ورود به اتریش"
  },
  "سیمکارت_و_اینترنت_خانگی_در_اتریش": {
    "text": "این کار در فهرست کجاست و بعدش چه می‌شود؟ در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بیمه_درمانی_در_اتریش_چگونه_کار_میکند": {
    "text": "ثبت‌نام بیمه بدون شمارهٔ بیمه و آدرس ممکن نیست؛ ترتیب در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا بیمه"
  },
  "اجاره_نامه_برای_سفارت_اتریش_ویزا_۲۰۲۶": {
    "text": "پس از رسیدن به اتریش، همین قرارداد گام دوم است؛ ادامه در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "سرویس_ثبت_آدرس_برخط_اتریش_digitaler": {
    "text": "ثبت آدرس آنلاین تنها گام اول است؛ هفت گام بعدی در",
    "label": "راهنمای گام‌به‌گام ۸ اقدام پس از ورود"
  },
  "افتتاح_حساب_بانکی_در_اتریش_۲۰۲۶_مقایسه_erste_bank_austria_n26": {
    "text": "حساب بانکی سومین گام است؛ ترتیب کامل هشت گام در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بررسی_بیمه_سلامت_در_اتریش": {
    "text": "ثبت بیمه بدون Meldezettel و شمارهٔ حساب ممکن نیست؛ ترتیب در",
    "label": "برنامهٔ ۸ گام استقرار در اتریش"
  },
  "اجاره_خانه_در_اتریش_برای_تازهواردان": {
    "text": "قرارداد اجاره پیش‌نیاز ثبت آدرس است؛ ادامهٔ مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "راهنمای_استفاده_از_خدمات_اینترنت": {
    "text": "سیم‌کارت و اینترنت گام دوم هفتهٔ اول است؛ فهرست کامل در",
    "label": "۸ اقدام پس از ورود؛ از ثبت آدرس تا e-card"
  },
  "نحوه_دریافت_و_استفاده_از_شناسه_دیجیتال": {
    "text": "ID Austria برای تمدید اقامت و امور مالیاتی لازم است؛ جایگاهش در مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "id_austria_چیست_و_چطور_از_خدمات": {
    "text": "فعال‌سازی ID Austria یکی از گام‌های ماه اول است؛ ترتیب کامل در",
    "label": "برنامهٔ ۸ گام استقرار در اتریش"
  },
  "حملونقل_عمومی_وین_در_۲۰۲۶": {
    "text": "کارت تردد سالانه بخشی از کارهای هفتهٔ اول است؛ فهرست کامل در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "بلیت_سالانه_۳۶۵_یورویی_وین_و_کارت_klimaticket_اتریش": {
    "text": "این بلیت را در چه مرحله‌ای بخرید؟ ترتیب کارها در",
    "label": "راهنمای ۸ اقدام اداری پس از ورود به اتریش"
  },
  "حملونقل_عمومی_و_klimaticket_در_اتریش": {
    "text": "خرید بلیت گام چهارم است؛ کل مسیر در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  },
  "اولین_کارهایی_که_بلافاصله_پس_از_ورود": {
    "text": "این فهرست را می‌توانید به‌صورت یک برنامهٔ کامل با مهلت و مدارک ببینید در",
    "label": "۸ اقدام ضروری پس از ورود به اتریش"
  }
}
;
  var URL = '/settlement?utm_source=article&utm_medium=internal&utm_campaign=settlement';

  function keyOf(value) {
    return String(value || '').replace(/\u200c/g, '').trim().toLowerCase();
  }

  function slugOf() {
    var m = /^\/article\/([^/?#]+)/.exec(location.pathname || '');
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return ''; }
  }

  function entry() {
    var slug = slugOf();
    if (!slug) return null;
    return LINKS[keyOf(slug)] || null;
  }

  function column() {
    var art = document.querySelector('article.min-h-screen') || document.querySelector('article[lang="fa"]');
    if (!art) return null;
    return art.querySelector('div.space-y-8') || art.querySelector('div.grid') || art;
  }

  function card(item) {
    var section = document.createElement('section');
    section.setAttribute('data-otr-sl', '1');
    section.setAttribute('dir', 'rtl');
    section.style.cssText = 'margin:30px 0 0;padding:18px 20px;border:1px solid #e6dccf;border-radius:16px;' +
      'background:#fdf7ec;text-align:right;box-shadow:0 1px 0 rgba(16,42,46,.04)';
    var head = document.createElement('h2');
    head.textContent = 'قدم بعدی: ترتیب کامل ۸ اقدام پس از ورود';
    head.style.cssText = 'margin:0 0 8px;font-size:18px;line-height:1.7;color:#102a2e';
    var para = document.createElement('p');
    para.style.cssText = 'margin:0;font-size:13.5px;line-height:2;color:#4a3b2a';
    para.appendChild(document.createTextNode((item.text || 'ترتیب درست این کارها') + ': '));
    var a = document.createElement('a');
    a.href = URL;
    a.textContent = item.label;
    a.style.cssText = 'color:#8a4b12;font-weight:800;text-decoration:none;border-bottom:1px dashed #d9b48a';
    para.appendChild(a);
    para.appendChild(document.createTextNode(' — مهلت‌ها، مدارک و ترتیب ۸ گام در یک صفحه.'));
    section.appendChild(head);
    section.appendChild(para);
    return section;
  }

  function run() {
    var item = entry();
    if (!item) return;
    if (document.querySelector('[data-otr-sl="1"]') || document.querySelector('.otrish-settlement-link')) return;
    var col = column();
    if (!col) return;
    col.appendChild(card(item));
  }

  var tries = 0;
  var timer = setInterval(function () {
    run();
    if (++tries > 120) clearInterval(timer);
  }, 700);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', run);
  window.addEventListener('popstate', function () { setTimeout(run, 300); });
})();
