/* ردیابی تبدیل‌های اتریش‌نشین در GA4
 *
 * تا امروز GA4 فقط بازدید می‌شمارد و هیچ رویدادی ندارد؛ یعنی نمی‌شود فهمید
 * کدام کلمه به تماس یا فرم می‌رسد. این فایل دو چیز را می‌فرستد:
 *   contact_click  — کلیک روی تلفن، واتساپ، تلگرام یا ایمیل
 *   generate_lead  — پاسخ موفق فرم‌های سایت (تماس، پس از ورود، نیازمندی)
 *
 * به gtag وابسته نیست: اگر gtag نباشد، رویداد در dataLayer می‌ماند.
 */
(function () {
  if (window.__otrishConversions) return;
  window.__otrishConversions = true;

  var LEAD_ENDPOINTS = {
    '/api/contact-message': 'contact_message',
    '/api/after-arrival': 'after_arrival',
    '/api/needs-listing': 'needs_listing',
    '/api/requests': 'assessment'  /* فرم ارزیابی مسیر اقامت */
  };

  function send(name, params) {
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', name, params || {});
      } else if (Array.isArray(window.dataLayer)) {
        var payload = { event: name };
        for (var key in params || {}) if (Object.prototype.hasOwnProperty.call(params, key)) payload[key] = params[key];
        window.dataLayer.push(payload);
      }
    } catch (error) {
      /* ردیابی هرگز نباید تجربهٔ کاربر را خراب کند */
    }
  }

  function pathOf(url) {
    try {
      return new URL(url, window.location.origin).pathname;
    } catch (error) {
      return '';
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    var anchor = target && target.closest ? target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    var method = '';
    if (/^tel:/i.test(href)) method = 'phone';
    else if (/wa\.me|whatsapp/i.test(href)) method = 'whatsapp';
    else if (/^mailto:/i.test(href)) method = 'email';
    else if (/^https?:\/\/(www\.)?(t\.me|telegram)/i.test(href)) method = 'telegram';
    if (!method) return;
    send('contact_click', { method: method, page_path: window.location.pathname, link_url: href.slice(0, 120) });
  }, true);

  if (typeof window.fetch === 'function') {
    var originalFetch = window.fetch;
    window.fetch = function (input) {
      var request = originalFetch.apply(this, arguments);
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var form = LEAD_ENDPOINTS[pathOf(url)];
      if (form) {
        request.then(function (response) {
          if (response && response.ok) send('generate_lead', { form: form, page_path: window.location.pathname });
        }).catch(function () {});
      }
      return request;
    };
  }

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.getAttribute) return;
    var name = LEAD_ENDPOINTS[pathOf(form.getAttribute('action') || '')];
    if (name) send('lead_form_submit', { form: name, page_path: window.location.pathname });
  }, true);
})();
