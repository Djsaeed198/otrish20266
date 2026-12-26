/* فرم «ارتباط با ما» — ثبت خودکار پیام در پنل مدیریت و Google Sheet
   ────────────────────────────────────────────────────────────────
   صفحه‌های «دربارهٔ ما» و «تماس» سه میدان دارند (نام، موضوع، پیام). این فایل
   یک دکمهٔ «ثبت پیام در سامانه» هم کنار همان میدان‌ها می‌گذارد تا پیام حتی
   وقتی بازدیدکننده واتساپ یا ایمیل را باز نمی‌کند، در پنل مدیریت و در شیت
   گوگل ثبت شود. دکمه‌های واتساپ و ایمیل هم مثل قبل کار می‌کنند و پیش از
   باز شدن، همان پیام را به سامانه می‌فرستند.

   میدان‌های فرم با id ثابت خوانده می‌شوند:
     about-quick-name / about-quick-topic / about-quick-msg
*/
(function () {
  'use strict';

  var SENT = {};
  var BUSY = false;

  function field(id) {
    return document.getElementById(id);
  }

  function fieldValue(id) {
    var el = field(id);
    if (!el) return '';
    return String(el.value == null ? '' : el.value).replace(/\s+/g, ' ').trim();
  }

  /* مقدار را طوری می‌نویسیم که React هم آن را ببیند؛ وگرنه کادر خالی می‌شود
     ولی متن دکمهٔ واتساپ همان متن قبلی می‌ماند. */
  function setNativeValue(el, value) {
    if (!el) return;
    try {
      var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (error) {
      el.value = value;
    }
  }

  /* روی موبایل پیام شناور حذف می‌شود تا روی دکمه‌ها نیفتد؛ همان متن در خط
     وضعیت زیر فرم دیده می‌شود. */
  function toast(text, bad) {
    if (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) return;
    try {
      var box = document.getElementById('otrish-contact-toast');
      if (!box) {
        box = document.createElement('div');
        box.id = 'otrish-contact-toast';
        box.setAttribute('role', 'status');
        box.setAttribute('dir', 'rtl');
        box.style.cssText = 'position:fixed;z-index:9999;inset-inline:16px;bottom:calc(76px + env(safe-area-inset-bottom));max-width:420px;margin:0 auto;padding:12px 16px;border-radius:14px;font-family:Vazirmatn,Tahoma,system-ui,sans-serif;font-size:13px;font-weight:700;line-height:1.9;text-align:center;box-shadow:0 18px 40px -18px rgba(0,0,0,.55);transition:opacity .3s';
        document.body.appendChild(box);
      }
      box.textContent = text;
      box.style.background = bad ? '#9e1b22' : '#0b2933';
      box.style.color = '#fff';
      box.style.opacity = '1';
      clearTimeout(box._timer);
      box._timer = setTimeout(function () { box.style.opacity = '0'; }, 7000);
    } catch (error) { /* نمایش پیام اختیاری است */ }
  }

  function send(payload) {
    try {
      return fetch('/api/contact-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive: true,
        body: JSON.stringify(payload)
      });
    } catch (error) {
      return Promise.reject(error);
    }
  }

  /* ---------- دکمهٔ ثبت مستقیم در سامانه ---------- */
  function statusLine() {
    return document.getElementById('about-quick-status');
  }

  function setStatus(text, bad) {
    var line = statusLine();
    if (!line) return;
    line.textContent = text || '';
    line.style.color = bad ? '#9e1b22' : '#0b6b3a';
  }

  function submitButton() {
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'about-quick-submit';
    button.className = 'inline-flex items-center gap-2 rounded-xl bg-[#0b2933] px-4 py-2.5 text-xs font-black text-[#ffc45c] shadow-xs transition hover:bg-[#144f62]';
    button.textContent = 'ثبت پیام در سامانه';
    button.addEventListener('click', function (event) {
      event.preventDefault();
      submitToPanel();
    });
    return button;
  }

  function injectButton() {
    if (document.getElementById('about-quick-submit')) return true;
    var msg = field('about-quick-msg');
    if (!msg || !field('about-quick-name')) return false;

    /* میدان پیام در یک بلوک قرار دارد؛ دکمه زیر همان بلوک و پیش از دکمه‌های
       واتساپ/ایمیل گذاشته می‌شود تا در هر دو صفحه یک‌شکل دیده شود. */
    var wrapper = msg.closest('div') || msg.parentNode;
    var host = wrapper && wrapper.parentNode;
    if (!host) return false;

    var row = document.createElement('div');
    row.className = 'mt-3 flex flex-wrap items-center gap-3';
    row.id = 'about-quick-actions';

    /* ایمیل اختیاری برای فرستادن تأییدیهٔ دریافت پیام. */
    var email = document.createElement('input');
    email.type = 'email';
    email.id = 'about-quick-email';
    email.name = 'email';
    email.dir = 'ltr';
    email.maxLength = 120;
    email.autocomplete = 'email';
    email.placeholder = 'ایمیل برای تأییدیه (اختیاری)';
    email.className = 'min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#0b2933] placeholder:text-slate-400 focus:border-[#0b2933] focus:outline-none';
    row.appendChild(email);

    var line = document.createElement('span');
    line.id = 'about-quick-status';
    line.setAttribute('role', 'status');
    line.setAttribute('aria-live', 'polite');
    line.className = 'text-[11px] font-bold text-[#0b6b3a]';

    row.appendChild(submitButton());
    row.appendChild(line);
    host.insertBefore(row, wrapper.nextSibling);
    return true;
  }

  function submitToPanel() {
    var name = fieldValue('about-quick-name');
    var topic = fieldValue('about-quick-topic');
    var message = fieldValue('about-quick-msg');
    var button = document.getElementById('about-quick-submit');

    if (name.length < 2) {
      setStatus('نام و نام خانوادگی را کامل بنویسید.', true);
      field('about-quick-name')?.focus();
      return;
    }
    if (!message && !topic) {
      setStatus('موضوع یا متن پیام را بنویسید.', true);
      field('about-quick-msg')?.focus();
      return;
    }

    var key = name + '\u0001' + topic + '\u0001' + message;
    if (BUSY) return;
    if (SENT[key]) {
      setStatus('همین پیام پیش‌تر ثبت شده است ✓');
      return;
    }

    BUSY = true;
    SENT[key] = true;
    if (button) {
      button.disabled = true;
      button.style.opacity = '0.6';
      button.textContent = 'در حال ثبت…';
    }
    setStatus('در حال ثبت پیام…');

    send({ name: name, topic: topic, message: message, email: fieldValue('about-quick-email'), path: location.pathname, channel: 'panel' })
      .then(function (response) {
        return response.json().catch(function () { return null; }).then(function (data) {
          return { status: response.status, data: data };
        });
      })
      .then(function (result) {
        var data = result.data || {};
        if (result.status === 201) {
          var code = data.code ? ' — کد پیگیری: ' + data.code : '';
          setStatus('پیام شما در سامانه ثبت شد ✓' + code);
          toast('پیام شما در پنل مدیریت و شیت گوگل ثبت شد ✓' + code);
          setNativeValue(field('about-quick-msg'), '');
          setNativeValue(field('about-quick-email'), '');
          return;
        }
        SENT[key] = false;
        if (result.status === 429) {
          setStatus('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
          toast('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
          return;
        }
        if (result.status === 403 || result.status === 400) {
          setStatus('پیام پذیرفته نشد؛ نام و متن را بررسی کنید.', true);
          return;
        }
        setStatus('ثبت انجام نشد؛ دوباره تلاش کنید یا در واتساپ پیام دهید.', true);
      })
      .catch(function () {
        SENT[key] = false;
        setStatus('ارتباط برقرار نشد؛ اتصال اینترنت را بررسی کنید.', true);
      })
      .then(function () {
        BUSY = false;
        if (button) {
          button.disabled = false;
          button.style.opacity = '1';
          button.textContent = 'ثبت پیام در سامانه';
        }
      });
  }

  /* واتساپ و ایمیل: پیش از باز شدن پیوند، همان پیام در سامانه ثبت می‌شود. */
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var link = target.closest('a[href]');
    if (!link) return;

    var href = link.getAttribute('href') || '';
    var whatsapp = href.indexOf('https://wa.me/436889763256') === 0;
    var email = href.indexOf('mailto:otrish.neshin@gmail.com') === 0;
    if (!whatsapp && !email) return;
    if (!field('about-quick-msg')) return;

    var name = fieldValue('about-quick-name');
    var topic = fieldValue('about-quick-topic');
    var message = fieldValue('about-quick-msg');
    if (name.length < 2) return;
    if (!message) return;

    var key = name + '\u0001' + topic + '\u0001' + message;
    if (SENT[key]) return;
    SENT[key] = true;

    send({ name: name, topic: topic, message: message, path: location.pathname, channel: whatsapp ? 'whatsapp' : 'email' })
      .then(function (response) {
        if (response && (response.status === 201 || response.status === 200)) {
          toast('پیام شما در پنل مدیریت و شیت گوگل ثبت شد ✓');
          setStatus('پیام شما در سامانه ثبت شد ✓');
          return;
        }
        SENT[key] = false;
        if (response && response.status === 429) toast('تعداد ارسال‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', true);
      })
      .catch(function () { SENT[key] = false; });
  }, true);

  /* دکمه پس از رندر شدن میدان‌ها ساخته می‌شود؛ اگر جایی دوباره رندر شد
     (مثلاً با بازگشت به صفحه) یک بار دیگر تلاش می‌شود. */
  function boot() {
    if (injectButton()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (injectButton() || tries >= 40) clearInterval(timer);
    }, 250);
  }

  document.addEventListener('focusin', function (event) {
    var target = event.target;
    if (!target || !target.id) return;
    if (target.id.indexOf('about-quick-') !== 0) return;
    injectButton();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 900); });
  } else {
    setTimeout(boot, 900);
  }
})();
