/* نقشهٔ کسب‌وکارها و فرم ثبت کسب‌وکار — صفحهٔ نیازمندی‌ها
   بدون وابستگی به باندل ری‌اکت؛ Leaflet فقط هنگام نمایش نقشه بارگذاری می‌شود. */
(function () {
  'use strict';
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; }); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };

  /* ---------------- نقشه ---------------- */
  var GROUP_EMOJI = {
    doctors: '🩺', admin: '🏛️', food: '🛒', restaurant: '🍽️', tourism: '🧭', beauty: '💅',
    ceremony: '🎉', shopping: '🛍️', events: '🎶', music: '🎻', cinema: '🎬', education: '🎓',
    auto: '🔧', tech: '💻', transport: '🚚', community: '🤝', other: '📌'
  };

  function loadLeaflet(done) {
    if (window.L) { done(); return; }
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/assets/leaflet/leaflet.css?v=1.9.4';
    document.head.appendChild(css);
    var script = document.createElement('script');
    script.src = '/assets/leaflet/leaflet.js?v=1.9.4';
    script.onload = function () { done(); };
    script.onerror = function () { done(new Error('leaflet_unavailable')); };
    document.body.appendChild(script);
  }

  function initMap() {
    var slot = document.getElementById('needs-map-slot');
    if (!slot) return;
    var section = document.createElement('section');
    section.className = 'ndx-map-sec';
    section.id = 'needs-map';
    section.innerHTML =
      '<div class="ndx-card">' +
        '<div class="ndx-head">' +
          '<div><h2>نقشهٔ کسب‌وکارهای فارسی‌زبان</h2>' +
          '<p>موقعیت کسب‌وکارهایی که نشانی جغرافیایی دارند روی نقشه نمایش داده می‌شود. برای دیدن صفحهٔ هر کسب‌وکار، روی نشانگر آن بزنید.</p></div>' +
          '<a class="ndx-badge" href="#needs-form">➕ ثبت کسب‌وکار شما</a>' +
        '</div>' +
        '<div class="ndx-map-tools" data-map-tools></div>' +
        '<div class="ndx-map-box" data-map-box><div class="ndx-map-fallback">در حال آماده‌سازی نقشه…</div></div>' +
        '<p class="ndx-map-count" data-map-count></p>' +
      '</div>';
    slot.appendChild(section);

    var box = section.querySelector('[data-map-box]');
    var countEl = section.querySelector('[data-map-count]');
    var tools = section.querySelector('[data-map-tools]');

    fetch('/data/needs-map.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('map_data_' + r.status)); })
      .then(function (data) {
        var items = (data && data.items) || [];
        if (!items.length) { box.innerHTML = '<div class="ndx-map-fallback">فعلاً موقعیت جغرافیایی برای نمایش روی نقشه ثبت نشده است.</div>'; return; }
        loadLeaflet(function (error) {
          if (error || !window.L) {
            box.innerHTML = '<div class="ndx-map-fallback">نقشه در این لحظه بارگذاری نشد. می‌توانید از فهرست پایین صفحه استفاده کنید.</div>';
            return;
          }
          box.innerHTML = '';
          if (window.L.Icon && window.L.Icon.Default) {
            window.L.Icon.Default.imagePath = '/assets/leaflet/images/';
          }
          var map = window.L.map(box, { scrollWheelZoom: false, zoomControl: true }).setView([48.2082, 16.3738], 11);
          window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 18,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
          }).addTo(map);

          var groups = {};
          items.forEach(function (item) { groups[item.group] = (groups[item.group] || 0) + 1; });
          var labels = {};
          Array.prototype.forEach.call(document.querySelectorAll('[data-chip]'), function (chip) {
            var clone = chip.cloneNode(true);
            var small = clone.querySelector('small');
            if (small) small.remove();
            labels[chip.getAttribute('data-chip')] = clone.textContent.trim();
          });

          var layer = null;
          function render(group) {
            if (layer) { map.removeLayer(layer); }
            var subset = group === 'all' ? items : items.filter(function (i) { return i.group === group; });
            layer = window.L.layerGroup();
            subset.forEach(function (item) {
              var marker = window.L.marker([item.lat, item.lng], { title: item.title });
              marker.bindPopup(
                '<div class="ndx-pop"><b dir="ltr" style="display:block;text-align:right">' + esc(item.title) + '</b>' +
                (item.fa ? '<span style="display:block;font-size:11.5px;font-weight:700;color:#5d6b70">' + esc(item.fa) + '</span>' : '') +
                '<small>' + esc(item.category || '') + (item.region ? ' · ' + esc(item.region) : '') + '</small>' +
                (item.address ? '<span dir="ltr" style="display:block;font-size:11px;line-height:1.9;margin:4px 0;text-align:right;unicode-bidi:plaintext">📍 ' + esc(item.address) + '</span>' : '') +
                '<a href="' + esc(item.path) + '">مشاهدهٔ صفحه ←</a></div>'
              );
              marker.addTo(layer);
            });
            layer.addTo(map);
            if (subset.length) {
              var bounds = window.L.latLngBounds(subset.map(function (i) { return [i.lat, i.lng]; }));
              map.fitBounds(bounds.pad(0.2), { maxZoom: 13 });
            }
            countEl.textContent = fa(subset.length) + ' کسب‌وکار روی نقشه' + (group === 'all' ? ' از ' + fa(items.length) + ' مورد دارای موقعیت' : '');
          }

          tools.innerHTML = ['all'].concat(Object.keys(groups).sort(function (a, b) { return groups[b] - groups[a]; }))
            .map(function (key) {
              var label = key === 'all' ? 'همه' : (GROUP_EMOJI[key] || '📌') + ' ' + (labels[key] || key);
              return '<button type="button" class="ndx-map-chip" data-map-chip="' + esc(key) + '" aria-pressed="' + (key === 'all') + '">' +
                esc(label) + ' <small>(' + fa(key === 'all' ? items.length : groups[key]) + ')</small></button>';
            }).join('');

          tools.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-map-chip]');
            if (!btn) return;
            Array.prototype.forEach.call(tools.querySelectorAll('[data-map-chip]'), function (other) {
              other.setAttribute('aria-pressed', String(other === btn));
            });
            render(btn.getAttribute('data-map-chip'));
          });

          render('all');
        });
      })
      .catch(function () {
        box.innerHTML = '<div class="ndx-map-fallback">نقشه در این لحظه در دسترس نیست.</div>';
      });
  }

  /* ---------------- فرم ثبت کسب‌وکار ---------------- */
  function initForm() {
    var slot = document.getElementById('needs-form-slot');
    if (!slot) return;

    var options = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-chip]'), function (chip) {
      var key = chip.getAttribute('data-chip');
      if (!key || key === 'all') return;
      var clone = chip.cloneNode(true);
      var small = clone.querySelector('small');
      if (small) small.remove();
      options.push({ key: key, label: clone.textContent.trim() });
    });
    if (!options.length) {
      options = [
        { key: 'doctors', label: 'پزشکان' }, { key: 'restaurant', label: 'رستوران‌ها و کافه' },
        { key: 'food', label: 'مواد غذایی' }, { key: 'admin', label: 'امور اداری' },
        { key: 'beauty', label: 'زیبایی' }, { key: 'tech', label: 'فنی و دیجیتال' }
      ];
    }

    var section = document.createElement('section');
    section.className = 'ndx-form-wrap';
    section.id = 'needs-form';
    section.innerHTML =
      '<div class="ndx-card">' +
        '<div class="ndx-head">' +
          '<div><h2>کسب‌وکار خود را به فهرست اضافه کنید</h2>' +
          '<p>اگر کسب‌وکار یا خدمتی برای فارسی‌زبانان در اتریش دارید، اطلاعات آن را اینجا ثبت کنید. درخواست شما در پنل مدیریت ذخیره می‌شود و به ایمیل مدیر ارسال می‌گردد؛ پس از بررسی، کسب‌وکار شما به فهرست اضافه یا اطلاعات فعلی اصلاح می‌شود.</p></div>' +
        '</div>' +
        '<form class="ndx-form" data-needs-form novalidate>' +
          '<div class="ndx-field">' +
            '<label for="ndx-business">نام کسب‌وکار <span>*</span></label>' +
            '<input id="ndx-business" name="business" type="text" maxlength="120" required autocomplete="organization" placeholder="مثلاً رستوران زعفران">' +
          '</div>' +
          '<div class="ndx-field">' +
            '<label for="ndx-category">دستهٔ خدمت <span>*</span></label>' +
            '<select id="ndx-category" name="category" required>' +
              '<option value="">انتخاب کنید…</option>' +
              options.map(function (o) { return '<option value="' + esc(o.label) + '">' + esc(o.label) + '</option>'; }).join('') +
              '<option value="سایر">سایر</option>' +
            '</select>' +
          '</div>' +
          '<div class="ndx-field">' +
            '<label for="ndx-city">شهر یا منطقه <span>*</span></label>' +
            '<input id="ndx-city" name="city" type="text" maxlength="80" required placeholder="مثلاً وین، منطقه ۱۰">' +
          '</div>' +
          '<div class="ndx-field">' +
            '<label for="ndx-phone">شمارهٔ تماس <span>*</span></label>' +
            '<input id="ndx-phone" name="phone" type="tel" maxlength="30" required dir="ltr" inputmode="tel" placeholder="+43 660 000 0000">' +
            '<small>شماره‌ای که می‌خواهید در فهرست نمایش داده شود.</small>' +
          '</div>' +
          '<div class="ndx-field wide">' +
            '<label for="ndx-address">نشانی</label>' +
            '<input id="ndx-address" name="address" type="text" maxlength="200" placeholder="خیابان، شماره، کد پستی">' +
          '</div>' +
          '<div class="ndx-field">' +
            '<label for="ndx-website">وب‌سایت</label>' +
            '<input id="ndx-website" name="website" type="text" maxlength="200" dir="ltr" placeholder="example.at">' +
          '</div>' +
          '<div class="ndx-field">' +
            '<label for="ndx-email">ایمیل</label>' +
            '<input id="ndx-email" name="email" type="email" maxlength="120" dir="ltr" autocomplete="email" placeholder="name@example.com">' +
          '</div>' +
          '<div class="ndx-field wide">' +
            '<label for="ndx-message">توضیح کوتاه</label>' +
            '<textarea id="ndx-message" name="message" maxlength="600" placeholder="خدمات، ساعت کاری یا نکته‌ای که بهتر است در فهرست ذکر شود."></textarea>' +
          '</div>' +
          '<div class="ndx-honeypot" aria-hidden="true"><label for="ndx-company">Company</label><input id="ndx-company" name="honeypot" type="text" tabindex="-1" autocomplete="off"></div>' +
          '<div class="ndx-submit">' +
            '<button type="submit" data-needs-submit>ارسال برای بررسی</button>' +
            '<span class="ndx-msg" data-needs-msg role="status" aria-live="polite"></span>' +
          '</div>' +
          '<p class="ndx-note">ارسال این فرم به معنی تأیید نمایش اطلاعات در فهرست عمومی نیازمندی‌هاست. اگر شماره یا نشانی کسب‌وکاری را اشتباه می‌بینید، همین فرم را با اطلاعات درست پر کنید.</p>' +
        '</form>' +
      '</div>';
    slot.appendChild(section);

    var form = section.querySelector('[data-needs-form]');
    var button = section.querySelector('[data-needs-submit]');
    var message = section.querySelector('[data-needs-msg]');

    function say(text, ok) {
      message.textContent = text;
      message.className = 'ndx-msg ' + (ok ? 'ok' : 'err');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var data = {};
      Array.prototype.forEach.call(form.elements, function (field) {
        if (field.name) data[field.name] = String(field.value || '').trim();
      });
      if (!data.business || data.business.length < 2) { say('نام کسب‌وکار را کامل بنویسید.', false); return; }
      if (!data.category) { say('دستهٔ خدمت را انتخاب کنید.', false); return; }
      if (!data.city) { say('شهر یا منطقه را بنویسید.', false); return; }
      if (!/^[+0-9۰-۹\s\-()]{6,}$/.test(data.phone || '')) { say('شمارهٔ تماس معتبر نیست.', false); return; }

      button.disabled = true;
      say('در حال ارسال…', true);
      fetch('/api/needs-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) {
          return { status: response.status, body: body };
        });
      }).then(function (result) {
        button.disabled = false;
        if (result.status === 201 && result.body.ok) {
          form.reset();
          say('ثبت شد. کد پیگیری شما: ' + (result.body.code || '') + ' — به‌زودی بررسی می‌شود.', true);
          return;
        }
        if (result.status === 429) { say('تعداد ارسال‌ها زیاد بود؛ کمی بعد دوباره تلاش کنید.', false); return; }
        if (result.status === 400) { say('اطلاعات کامل نیست؛ فیلدهای ستاره‌دار را بررسی کنید.', false); return; }
        say('ارسال انجام نشد؛ لطفاً دوباره تلاش کنید یا به otrish.neshin@gmail.com ایمیل بزنید.', false);
      }).catch(function () {
        button.disabled = false;
        say('ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید.', false);
      });
    });
  }

  function boot() {
    if (!document.getElementById('needs-extras-css')) {
      var css = document.createElement('link');
      css.id = 'needs-extras-css';
      css.rel = 'stylesheet';
      css.href = '/assets/needs-extras.css?v=20261127';
      document.head.appendChild(css);
    }
    initMap();
    initForm();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
