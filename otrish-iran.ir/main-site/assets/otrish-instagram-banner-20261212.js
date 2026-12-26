/* کادر اینستاگرام (بنر بنفش–صورتی) در همهٔ مقاله‌ها.
   متن کادر از تیتر همان مقاله ساخته می‌شود و کل کادر یک لینک به
   پیج اینستاگرام اتریش‌نشین است. */
(function () {
  'use strict';
  var LINK = 'https://www.instagram.com/Otrish__iran';
  var ID = 'otr-ig-banner';

  var CSS = [
    '#otr-ig-banner{margin:34px 0}',
    '#otr-ig-banner .otr-igb-card{position:relative;overflow:hidden;display:flex;flex-wrap:wrap;align-items:center;gap:18px 22px;padding:24px 26px;border:3px solid #fff;border-radius:26px;background:linear-gradient(100deg,#9a86ef 0%,#b862e8 34%,#e62cb1 72%,#f61ba3 100%);box-shadow:0 18px 40px -22px rgba(90,20,120,.55);text-decoration:none;transition:transform .18s ease,box-shadow .18s ease}',
    '#otr-ig-banner .otr-igb-card:hover,#otr-ig-banner .otr-igb-card:focus-visible{transform:translateY(-1px);box-shadow:0 22px 46px -22px rgba(90,20,120,.7)}',
    '#otr-ig-banner .otr-igb-card:after{content:"";position:absolute;inset-inline-end:-40px;top:-40px;width:180px;height:180px;border-radius:38px;background:rgba(255,255,255,.12);transform:rotate(12deg);pointer-events:none}',
    '#otr-ig-banner .otr-igb-text{flex:1 1 260px;min-width:0;position:relative;z-index:1}',
    '#otr-ig-banner .otr-igb-l1,#otr-ig-banner .otr-igb-l2{margin:0;color:#300d43;font-weight:900;line-height:1.7;letter-spacing:-.2px;text-shadow:-1px -1px 0 rgba(255,255,255,.85),1px -1px 0 rgba(255,255,255,.85),-1px 1px 0 rgba(255,255,255,.85),1px 1px 0 rgba(255,255,255,.85),0 2px 6px rgba(70,0,80,.28)}',
    '#otr-ig-banner .otr-igb-l1{font-size:19px}',
    '#otr-ig-banner .otr-igb-l2{font-size:21px}',
    '#otr-ig-banner .otr-igb-icon{flex:0 0 auto;width:74px;height:74px;position:relative;z-index:1;filter:drop-shadow(0 10px 18px rgba(60,10,80,.35))}',
    '#otr-ig-banner .otr-igb-icon svg{display:block;width:100%;height:100%}',
    '@media (max-width:520px){',
    '#otr-ig-banner{margin:26px 0}',
    '#otr-ig-banner .otr-igb-card{padding:18px 16px;gap:12px;border-radius:22px}',
    '#otr-ig-banner .otr-igb-text{flex:1 1 176px;text-align:start}',
    '#otr-ig-banner .otr-igb-l1{font-size:15px}',
    '#otr-ig-banner .otr-igb-l2{font-size:17px}',
    '#otr-ig-banner .otr-igb-icon{width:52px;height:52px}',
    '}'
  ].join('');

  var ICON = '<svg viewBox="0 0 64 64" role="img" aria-label="اینستاگرام">' +
    '<defs><linearGradient id="otrIgbG" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#7b5cf0"/><stop offset=".45" stop-color="#c62ec4"/><stop offset=".75" stop-color="#f0326f"/><stop offset="1" stop-color="#ff9a3c"/>' +
    '</linearGradient></defs>' +
    '<rect x="2" y="2" width="60" height="60" rx="17" fill="url(#otrIgbG)"/>' +
    '<rect x="2" y="2" width="60" height="60" rx="17" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>' +
    '<rect x="16.5" y="16.5" width="31" height="31" rx="9.5" fill="none" stroke="#fff" stroke-width="3.4"/>' +
    '<circle cx="32" cy="32" r="7.6" fill="none" stroke="#fff" stroke-width="3.4"/>' +
    '<circle cx="43.5" cy="20.5" r="2.4" fill="#fff"/></svg>';

  /* تیتر مقاله: اول h1 صفحه، بعد عنوان مرورگر. */
  function articleTitle() {
    var h1 = document.querySelector('h1');
    if (h1) {
      var t = String(h1.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) return t;
    }
    var doc = String(document.title || '').split('|')[0].split(' - ')[0].replace(/\s+/g, ' ').trim();
    return doc;
  }

  /* دو خط کادر از تیتر مقاله: پیش و پس از «؛». اگر «؛» نبود، تیتر در خط دوم می‌آید. */
  function linesFor(title) {
    var t = String(title || '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var i = t.indexOf('؛');
    if (i > 3 && i < t.length - 3) return [t.slice(0, i + 1), t.slice(i + 1).trim()];
    return ['اینستاگرام اتریش‌نشین؛', t];
  }

  function build() {
    if (document.getElementById(ID)) return true;
    if (!linesFor(articleTitle())) return false;
    var column = null;
    var related = document.getElementById('related-articles-heading');
    var relatedSection = related ? related.closest('section') : null;
    if (relatedSection && relatedSection.parentElement) column = relatedSection.parentElement;

    var instagramSection = document.getElementById('instagram');
    if (instagramSection && instagramSection.tagName !== 'SECTION') {
      instagramSection = instagramSection.closest('section');
    }
    if (!column && instagramSection && instagramSection.parentElement) column = instagramSection.parentElement;
    if (!column) {
      var faq = document.getElementById('faq');
      if (faq) {
        var faqSection = faq.tagName === 'SECTION' ? faq : faq.closest('section');
        if (faqSection && faqSection.parentElement) column = faqSection.parentElement;
      }
    }
    if (!column) return false;

    if (!document.getElementById('otr-igb-style')) {
      var style = document.createElement('style');
      style.id = 'otr-igb-style';
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    var section = document.createElement('section');
    section.id = ID;
    section.setAttribute('aria-label', 'اینستاگرام اتریش‌نشین');
    section.innerHTML =
      '<a class="otr-igb-card" href="' + LINK + '" target="_blank" rel="noopener">' +
        '<div class="otr-igb-text">' +
          '<p class="otr-igb-l1"></p>' +
          '<p class="otr-igb-l2"></p>' +
        '</div>' +
        '<span class="otr-igb-icon" aria-hidden="true">' + ICON + '</span>' +
      '</a>';

    var faq = document.getElementById('faq');
    var faqSection = faq ? (faq.tagName === 'SECTION' ? faq : faq.closest('section')) : null;

    if (instagramSection && instagramSection.id !== ID) instagramSection.appendChild(section);
    else if (faqSection && faqSection.parentElement === column) column.insertBefore(section, faqSection.nextSibling);
    else if (relatedSection && relatedSection.parentElement === column) column.insertBefore(section, relatedSection);
    else column.appendChild(section);
    return true;
  }

  /* متن کادر را با تیتر فعلی صفحه هم‌خوان نگه می‌دارد. */
  function sync() {
    var lines = linesFor(articleTitle());
    if (!lines) return false;
    if (!document.getElementById(ID) && !build()) return false;
    var box = document.getElementById(ID);
    if (!box) return false;
    var l1 = box.querySelector('.otr-igb-l1');
    var l2 = box.querySelector('.otr-igb-l2');
    if (l1 && l1.textContent !== lines[0]) l1.textContent = lines[0];
    if (l2 && l2.textContent !== lines[1]) l2.textContent = lines[1];
    return true;
  }

  /* صفحه با ری‌اکت ساخته می‌شود؛ چند ثانیه نگهبان می‌گذاریم. */
  function start() {
    if (window.__otrIgBannerStarted) return;
    window.__otrIgBannerStarted = true;
    sync();
    var stable = 0;
    var ticks = 0;
    var timer = setInterval(function () {
      ticks += 1;
      if (sync()) stable += 1; else stable = 0;
      if (stable >= 12 || ticks > 300) clearInterval(timer);
    }, 500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
