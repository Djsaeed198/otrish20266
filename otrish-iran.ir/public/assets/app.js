/* =============================================================
   AUSTRIA SMART ASSESSMENT — موتور ارزیابی
   مبنا: پیوست‌های A/B/C قانون AuslBG و شرایط ۲۰۲۶ (migration.gv.at)
   ============================================================= */
'use strict';

/* ---------- ابزارها ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const faNum = v => String(v).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const num = v => faNum(Number(v).toLocaleString('en-US'));
const money = v => num(Math.round(v)) + ' €';
const pct = v => faNum(Math.round(v));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const LV = { none: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 };
const LV_LABEL = { none: 'بدون مدرک', A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2', C1: 'C1+' };
const EDU_LABEL = {
  phd: 'دکتری / فوق دکتری',
  master: 'کارشناسی ارشد',
  bachelor: 'کارشناسی',
  diploma: 'دیپلم با مدرک ورود به دانشگاه',
  vocational: 'فنی‌وحرفه‌ای / کاردانی',
  none: 'بدون مدرک دانشگاهی'
};
const MARITAL_LABEL = { single: 'مجرد', married: 'متأهل', registered: 'هم‌باشی ثبت‌شده' };

/* ---------- آیکون‌ها ---------- */
const ICONS = {
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4"/>',
  graduation: '<path d="M3 9.2 12 5l9 4.2-9 4.2-9-4.2Z"/><path d="M7 11.4v4.2c0 1.6 2.2 2.6 5 2.6s5-1 5-2.6v-4.2"/><path d="M21 9.2v5"/>',
  briefcase: '<rect x="3" y="8" width="18" height="11.5" rx="2.2"/><path d="M9 8V6.4A1.4 1.4 0 0 1 10.4 5h3.2A1.4 1.4 0 0 1 15 6.4V8"/><path d="M3 13.2h18"/>',
  chat: '<path d="M4 5.2h16v10.6H9.4L4 19.4V5.2Z"/><path d="M8.2 9.2h7.6M8.2 12.4h4.6"/>',
  coins: '<ellipse cx="12" cy="6.4" rx="6" ry="2.8"/><path d="M6 6.4v5c0 1.6 2.7 2.9 6 2.9s6-1.3 6-2.9v-5"/><path d="M6 11.4v5c0 1.6 2.7 2.9 6 2.9s6-1.3 6-2.9v-5"/>',
  target: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3.4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>',
  family: '<circle cx="8" cy="7.4" r="2.6"/><circle cx="16.8" cy="7.8" r="2.1"/><path d="M3 20v-1.7c0-2.6 2.2-4.3 5-4.3s5 1.7 5 4.3V20"/><path d="M14.2 12.4c2.7.3 4.3 2 4.3 4.1V20"/>',
  rocket: '<path d="M12 3c3 1.6 5 4.9 5 8.3 0 2-.6 3.6-1.6 4.9H8.6C7.6 14.9 7 13.3 7 11.3 7 7.9 9 4.6 12 3Z"/><circle cx="12" cy="10" r="1.7"/><path d="M8.6 16.2 6.4 20.4l4-1.3M15.4 16.2l2.2 4.2-4-1.3"/>',
  diamond: '<path d="M12 3.2 19 10l-7 11-7-11 7-6.8Z"/><path d="M5 10h14M9 10l3 10 3-10-3-6.4L9 10Z"/>',
  users: '<circle cx="9" cy="7.6" r="3"/><path d="M3.2 20v-1.5c0-2.9 2.6-4.7 5.8-4.7s5.8 1.8 5.8 4.7V20"/><path d="M16 5.2a3 3 0 0 1 0 5.6M17.6 13.9c2 .6 3.2 2 3.2 3.9V20"/>',
  star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8L12 3.6Z"/>',
  eu: '<rect x="3" y="6" width="18" height="12" rx="1.8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 4.4v2M12 17.6v2M4.6 12h2M17.4 12h2"/>',
  search: '<circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4.6 4.6"/>',
  home: '<path d="M4 11 12 4l8 7v9H4v-9Z"/><path d="M9.6 20v-5h4.8v5"/>',
  medical: '<path d="M10 3.4h4v6.6h6.6v4H14v6.6h-4V14H3.4v-4H10V3.4Z"/>',
  doc: '<path d="M6.4 3h7.4l4 4v14H6.4V3Z"/><path d="M13.6 3v4h4M9.4 12h5.2M9.4 15.8h5.2"/>',
  shield: '<path d="M12 3.2 19 6v5.4c0 4.2-2.9 7.4-7 8.4-4.1-1-7-4.2-7-8.4V6l7-2.8Z"/><path d="m9 11.8 2.2 2.2L15.4 10"/>',
  chart: '<path d="M4 20V10M10 20V4.6M16 20v-6.4M22 20H2"/>',
  check: '<path d="m5 12.8 4.3 4.2L19 7.4"/>',
  checklist: '<rect x="4" y="4" width="16" height="16" rx="2.4"/><path d="m7.6 9.4 1.6 1.6 3-3M7.6 15.4l1.6 1.6 3-3M14.4 9.8h3M14.4 15.8h3"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 2"/>',
  x: '<path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6"/>',
  alert: '<path d="M12 4 21 19.6H3L12 4Z"/><path d="M12 9.6v4.2M12 16.8v.2"/>',
  info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 10.6v5M12 8.2v.2"/>',
  arrow: '<path d="M14.4 6 8.4 12l6 6"/>',
  dots: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  bolt: '<path d="M13.4 3 6 13.4h5l-.6 7.6L18 10.6h-5.2L13.4 3Z"/>',
  lock: '<rect x="5" y="10.4" width="14" height="10" rx="2.2"/><path d="M8.4 10.4V8a3.6 3.6 0 0 1 7.2 0v2.4M12 14.6v2.4"/>',
  handshake: '<path d="M3 12.4 7 8.6l3.4 3.2 1.6-1.4 1.6 1.4L17 8.6l4 3.8-4.6 4.6-2-1.8-2.4 2.2-2.4-2.2-2 1.8L3 12.4Z"/>',
  print: '<path d="M7 8V3.6h10V8"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14.4h10v6H7v-6Z"/>',
  restart: '<path d="M4.4 12a7.6 7.6 0 1 0 2.4-5.5"/><path d="M4 4.4v4.2h4.2"/>',
  edit: '<path d="m4 20 1-4.6L16.4 4a2.2 2.2 0 0 1 3.2 0l.4.4a2.2 2.2 0 0 1 0 3.2L8.6 19 4 20Z"/><path d="m14.6 5.8 3.6 3.6"/>'
};
function svgIcon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.dots}</svg>`;
}
function ic(name, cls = '') {
  return `<span class="ic ${cls}">${svgIcon(name)}</span>`;
}
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach(el => {
    el.innerHTML = svgIcon(el.dataset.icon);
    el.removeAttribute('data-icon');
  });
}

/* ---------- داده‌ها ---------- */
const KEY_SALARY = 3465;          // حداقل حقوق ماهانه نیروی کلیدی ۲۰۲۶
const BLUE_SALARY_YEAR = 55678;   // حقوق سالانه بلوکارت اروپا ۲۰۲۶
const BLUE_SALARY_MONTH = Math.round(BLUE_SALARY_YEAR / 14); // ۳٬۹۷۷
const SUBSISTENCE = 1308;         // تمکن مالی ماهانه فرد مجرد ۲۰۲۶

const GOALS = {
  work: { label: 'کار', icon: 'briefcase', desc: 'استخدام با کارت قرمز-سفید-قرمز یا بلوکارت اروپا', routes: ['rwr-a', 'rwr-b', 'rwr-c', 'blue', 'seeker'] },
  study: { label: 'تحصیل', icon: 'graduation', desc: 'پذیرش دانشگاه و اقامت دانشجویی', routes: ['study'] },
  family: { label: 'الحاق خانواده', icon: 'family', desc: 'پیوستن به همسر یا خانواده مقیم اتریش', routes: ['family'] },
  business: { label: 'کارآفرینی و سرمایه‌گذاری', icon: 'rocket', desc: 'راه‌اندازی کسب‌وکار یا استارتاپ در اتریش', routes: ['founder'] },
  other: { label: 'سایر اهداف', icon: 'dots', desc: 'بررسی همه مسیرها بدون اولویت خاص', routes: [] }
};

const DOCS = [
  { id: 'passport', label: 'پاسپورت معتبر (بیش از ۶ ماه)', icon: 'doc' },
  { id: 'education', label: 'مدارک تحصیلی با ترجمه رسمی', icon: 'graduation' },
  { id: 'recognition', label: 'ارزیابی و تطبیق مدرک (Anerkennung)', icon: 'shield' },
  { id: 'experience', label: 'گواهی سابقه کار و بیمه', icon: 'briefcase' },
  { id: 'language', label: 'مدرک زبان آلمانی / انگلیسی', icon: 'chat' },
  { id: 'financial', label: 'تمکن مالی / گردش حساب بانکی', icon: 'coins' },
  { id: 'joboffer', label: 'قرارداد یا پیشنهاد شغلی کارفرما', icon: 'briefcase' },
  { id: 'housing', label: 'مسکن مناسب (اجاره‌نامه)', icon: 'home' },
  { id: 'insurance', label: 'بیمه درمانی معتبر', icon: 'medical' },
  { id: 'police', label: 'گواهی عدم سوءپیشینه', icon: 'shield' },
  { id: 'forms', label: 'فرم‌ها، عکس و مدارک هویتی', icon: 'checklist' },
  { id: 'admission', label: 'پذیرش دانشگاه یا مؤسسه اتریشی', icon: 'graduation' },
  { id: 'businessPlan', label: 'بیزنس‌پلن و مدارک سرمایه', icon: 'chart' },
  { id: 'sponsorDocs', label: 'مدارک اسپانسر و نسبت خانوادگی', icon: 'family' }
];
const DOC_STATUS = { yes: 'دارم', pending: 'در حال اخذ', no: 'ندارم' };

/* ---------- برند و کانال‌های تماس ----------
   برای برند و شماره خودتان فقط مقدارهای زیر را تغییر دهید. */
const BRAND = {
  fa: 'اتریش نشین',
  latin: 'OTRISH NESHIN',
  en: 'AUSTRIA SMART ASSESSMENT',
  enLine1: 'AUSTRIA SMART',
  enLine2: 'ASSESSMENT',
  short: 'سامانه هوشمند ارزیابی مهاجرت',
  tagline: 'سامانه هوشمند ارزیابی، تحلیل و پیشنهاد مسیر مهاجرت به اتریش',
  logo: 'assets/logo.svg',
  phone: '',        // نمونه: '+43 660 1234567'
  whatsapp: '+436889763256', // شماره واتساپ مقصد با کد کشور
  telegram: 'Otrish_neshin', // نام کاربری تلگرام مشاور بدون @
  formEndpoint: '', // آدرس سرویس امن برای ارسال خودکار درخواست (اختیاری)
  callmebotKey: '', // کلید CallMeBot برای ارسال خودکار به واتساپ (اختیاری)
  email: 'Otrish.neshin@gmail.com'
};

const state = {
  name: '', age: 29, marital: 'single', children: '0',
  education: 'master', field: 'mint', austriaStudies: 'none', research: false, awards: false,
  exp: 4, expAt: 0, job: '', shortage: false,
  german: 'A2', english: 'B1', otherLang: false,
  jobOffer: true, salary: 3800, savings: 15000, enCompany: false,
  admission: false, sponsor: false, capital: 0,
  goal: 'work', selectedRoute: null,
  docs: {}
};
DOCS.forEach(d => { state.docs[d.id] = 'pending'; });

/* ---------- ذخیره و بازیابی نتایج ---------- */
const SAVE_KEY = 'asa_assessment_v1';
let saveReady = false;

function saveAssessment() {
  if (!saveReady) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, at: Date.now(), step: currentStep, state }));
  } catch (e) { /* حافظه محلی در دسترس نیست */ }
}

function readSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!raw || !raw.state) return null;
    if (Date.now() - (raw.at || 0) > 1000 * 60 * 60 * 24 * 60) return null;
    return raw;
  } catch (e) { return null; }
}

function syncFormFromState() {
  FIELD_MAP.forEach(([id, key, type]) => {
    const el = $('#' + id);
    if (!el) return;
    if (type === 'bool') el.checked = !!state[key];
    else el.value = state[key];
  });
  $$('.seg[data-field]').forEach(seg => {
    const on = !!state[seg.dataset.field];
    $$('button', seg).forEach(b => b.classList.toggle('is-active', (b.dataset.value === '1') === on));
  });
}

function resetAssessment() {
  Object.assign(state, {
    name: '', age: 29, marital: 'single', children: '0',
    education: 'master', field: 'mint', austriaStudies: 'none', research: false, awards: false,
    exp: 4, expAt: 0, job: '', shortage: false,
    german: 'A2', english: 'B1', otherLang: false,
    jobOffer: true, salary: 3800, savings: 15000, enCompany: false,
    admission: false, sponsor: false, capital: 0,
    goal: 'work', selectedRoute: null, consult: null
  });
  DOCS.forEach(d => { state.docs[d.id] = 'pending'; });
  syncFormFromState();
  renderGoals();
}

function renderRestoreBanner(saved) {
  const panel = $('.wiz-panel');
  if (!panel || $('.restore')) return;
  const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(saved.at));
  const box = document.createElement('div');
  box.className = 'restore';
  box.innerHTML = `${ic('restart')}
    <div><b>ارزیابی قبلی شما بازیابی شد</b><small>آخرین ذخیره: ${date}</small></div>
    <button class="btn btn--sm" type="button" id="restore-continue">ادامه از مرحله ${num(Math.min(6, saved.step || 1))}</button>
    <button class="btn btn--ghost btn--sm" type="button" id="restore-fresh">شروع تازه</button>`;
  panel.before(box);
  $('#restore-continue').addEventListener('click', () => goStep(Math.min(6, saved.step || 1)));
  $('#restore-fresh').addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    resetAssessment();
    box.remove();
    goStep(1);
  });
}

/* ---------- برند ---------- */
function applyBrand() {
  $$('.brand__txt strong').forEach(el => { el.textContent = BRAND.fa; });
  $$('.brand__txt small').forEach(el => { el.textContent = BRAND.en; });
  $$('.hero__badge').forEach(el => { el.textContent = BRAND.fa; });
  const l1 = $('#brand-en-1'), l2 = $('#brand-en-2');
  if (l1) l1.textContent = BRAND.enLine1;
  if (l2) l2.textContent = BRAND.enLine2;
  $$('.hero__tag').forEach(el => { el.textContent = BRAND.tagline; });
  $$('.foot strong').forEach(el => { el.textContent = BRAND.fa; });
  $$('.foot .powered').forEach(el => { el.textContent = BRAND.latin + ' · ' + BRAND.short; });
}

function renderFooterContact() {
  const links = $('.foot__links');
  if (!links) return;
  const items = [];
  if (BRAND.phone) items.push(`<a href="tel:${BRAND.phone.replace(/\s/g, '')}">${BRAND.phone}</a>`);
  if (BRAND.whatsapp) items.push(`<a href="https://wa.me/${BRAND.whatsapp.replace(/\D/g, '')}" target="_blank" rel="noopener">واتساپ</a>`);
  if (BRAND.telegram) items.push(`<a href="https://t.me/${BRAND.telegram.replace(/^@/, '')}" target="_blank" rel="noopener">تلگرام</a>`);
  if (BRAND.email) items.push(`<a href="mailto:${BRAND.email}">${BRAND.email}</a>`);
  if (!items.length) return;
  const wrap = document.createElement('span');
  wrap.className = 'foot__tel';
  wrap.innerHTML = items.join('<span style="opacity:.4"> · </span>');
  links.appendChild(wrap);
}

/* ---------- فهرست ارزیابی‌های ذخیره‌شده ---------- */
const LIST_KEY = 'asa_saved_list_v1';

function readSavedList() {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

function writeSavedList(list) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch (e) {}
}

function savedDate(at) {
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at));
}

function snapshotAssessment() {
  const routes = buildRoutes();
  const route = routes.find(r => r.id === state.selectedRoute) || recommend(routes);
  const entry = {
    id: 'S' + Date.now(),
    at: Date.now(),
    name: state.name || '',
    route: route ? route.title : '',
    status: route ? route.finalStatus : '',
    score: route && route.points ? route.points.v : null,
    step: currentStep,
    state: JSON.parse(JSON.stringify(state))
  };
  const list = readSavedList();
  list.unshift(entry);
  writeSavedList(list.slice(0, 10));
  return entry;
}

function renderSavedList() {
  const box = $('#saved-list');
  if (!box) return;
  const list = readSavedList();
  if (!list.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="saved">
    <div class="saved__head">${ic('doc')}<b>ارزیابی‌های ذخیره‌شده</b><span class="pill pill--muted">${num(list.length)} مورد</span></div>
    <div class="saved__grid">
      ${list.map(e => `<article class="saved__card">
        <div class="saved__top"><b>${esc(e.name || 'بدون نام')}</b><small>${savedDate(e.at)}</small></div>
        <div class="saved__meta">
          ${e.route ? `<span>${esc(e.route)}</span>` : ''}
          ${e.status ? statusPill(e.status) : ''}
          ${e.score != null ? `<span>امتیاز ${num(e.score)}</span>` : ''}
        </div>
        <div class="saved__actions">
          <button class="btn btn--sm" type="button" data-open="${e.id}">بازکردن</button>
          <button class="btn btn--ghost btn--sm" type="button" data-del="${e.id}">حذف</button>
        </div>
      </article>`).join('')}
    </div>
  </div>`;
  $$('[data-open]', box).forEach(btn => btn.addEventListener('click', () => openSnapshot(btn.dataset.open)));
  $$('[data-del]', box).forEach(btn => btn.addEventListener('click', () => {
    writeSavedList(readSavedList().filter(x => x.id !== btn.dataset.del));
    renderSavedList();
  }));
}

function openSnapshot(id) {
  const entry = readSavedList().find(x => x.id === id);
  if (!entry || !entry.state) return;
  Object.assign(state, entry.state);
  state.docs = state.docs || {};
  DOCS.forEach(d => { if (!state.docs[d.id]) state.docs[d.id] = 'pending'; });
  syncFormFromState();
  renderGoals();
  goStep(Math.min(6, entry.step || 1));
}

/* ---------- امتیازدهی ---------- */
function scoreA(s) {
  let qp = 0, qd = 'بدون مدرک عالی';
  if (s.education === 'phd') { qp = 40; qd = 'دکتری / فوق دکتری'; }
  else if ((s.education === 'master' || s.education === 'bachelor') && s.field === 'mint') { qp = 30; qd = 'تحصیل عالی در رشته MINT'; }
  else if (s.education === 'master' || s.education === 'bachelor') { qp = 20; qd = 'تحصیل عالی چهارساله'; }

  let extra = (s.research ? 20 : 0) + (s.awards ? 20 : 0);
  if (!qp) extra = 0;
  const q = Math.min(40, qp + extra);
  if (extra) qd += ' + پژوهش/جوایز';

  const exp = Math.min(20, s.exp * 2 + s.expAt * 20);
  const best = Math.max(LV[s.german], LV[s.english]);
  const langBase = best >= 2 ? 10 : best === 1 ? 5 : 0;
  const lang = Math.min(10, langBase + (s.otherLang ? 5 : 0));
  const age = s.age <= 35 ? 20 : s.age <= 40 ? 15 : s.age <= 45 ? 10 : 0;
  const at = s.austriaStudies === 'complete' ? 10 : s.austriaStudies === 'partial' ? 5 : 0;

  return {
    total: q + exp + lang + age + at, max: 100, need: 70,
    parts: [
      { k: 'تحصیلات و تخصص', v: qd, p: q, max: 40 },
      { k: 'سابقه کار', v: `${num(s.exp)} سال` + (s.expAt ? ` (${num(s.expAt)} سال در اتریش)` : ''), p: exp, max: 20 },
      { k: 'زبان (آلمانی یا انگلیسی)', v: `آلمانی ${LV_LABEL[s.german]} / انگلیسی ${LV_LABEL[s.english]}`, p: lang, max: 10 },
      { k: 'سن', v: `${num(s.age)} سال`, p: age, max: 20 },
      { k: 'تحصیل در اتریش', v: s.austriaStudies === 'complete' ? 'تکمیل‌شده' : s.austriaStudies === 'partial' ? 'نیمه‌کاره' : 'ندارد', p: at, max: 10 }
    ]
  };
}

function langPoints(s, germanMax) {
  const g = LV[s.german];
  const ge = g >= 3 ? germanMax.high : g === 2 ? germanMax.mid : g === 1 ? germanMax.low : 0;
  const e = LV[s.english] >= 3 ? 10 : LV[s.english] === 2 ? 5 : 0;
  const other = s.otherLang ? 5 : 0;
  return { g: ge, e, other, total: Math.min(25, ge + e + other) };
}

function scoreB(s) {
  const q = s.shortage && s.education !== 'none' ? 30 : 0;
  const exp = Math.min(20, s.exp * 2 + s.expAt * 4);
  const lp = langPoints(s, { low: 5, mid: 10, high: 15 });
  const age = s.age <= 30 ? 15 : s.age <= 40 ? 10 : s.age <= 50 ? 5 : 0;
  const bonus = s.enCompany ? 5 : 0;
  return {
    total: Math.min(90, q + exp + lp.total + age + bonus), max: 90, need: 55,
    parts: [
      { k: 'تحصیلات فنی در حرفه کمبود', v: s.shortage ? (q ? 'تأیید‌شده' : 'بدون مدرک مرتبط') : 'حرفه در فهرست کمبود نیست', p: q, max: 30 },
      { k: 'سابقه کار', v: `${num(s.exp)} سال` + (s.expAt ? ` (${num(s.expAt)} سال در اتریش)` : ''), p: exp, max: 20 },
      { k: 'زبان (آلمانی + انگلیسی + زبان دیگر)', v: `آلمانی ${LV_LABEL[s.german]} / انگلیسی ${LV_LABEL[s.english]}`, p: lp.total, max: 25 },
      { k: 'سن', v: `${num(s.age)} سال`, p: age, max: 15 },
      { k: 'انگلیسی زبان اصلی شرکت', v: s.enCompany ? 'بله' : 'خیر', p: bonus, max: 5 }
    ]
  };
}

function scoreC(s) {
  let q = 0, qd = 'بدون تخصص متناسب';
  if (['bachelor', 'master', 'phd'].includes(s.education)) { q = 30; qd = 'تحصیل عالی سه‌ساله و بیشتر'; }
  else if (s.education === 'diploma') { q = 25; qd = 'مدرک ورود به دانشگاه'; }
  else if (s.education === 'vocational') { q = 20; qd = 'تحصیلات حرفه‌ای / تخصص'; }
  const exp = Math.min(20, s.exp * 2 + s.expAt * 4);
  const lp = langPoints(s, { low: 5, mid: 10, high: 15 });
  const age = s.age <= 30 ? 15 : s.age <= 40 ? 10 : 0;
  const bonus = s.enCompany ? 5 : 0;
  return {
    total: Math.min(90, q + exp + lp.total + age + bonus), max: 90, need: 55,
    parts: [
      { k: 'تحصیلات و تخصص', v: qd, p: q, max: 30 },
      { k: 'سابقه کار', v: `${num(s.exp)} سال` + (s.expAt ? ` (${num(s.expAt)} سال در اتریش)` : ''), p: exp, max: 20 },
      { k: 'زبان (آلمانی + انگلیسی + زبان دیگر)', v: `آلمانی ${LV_LABEL[s.german]} / انگلیسی ${LV_LABEL[s.english]}`, p: lp.total, max: 25 },
      { k: 'سن', v: `${num(s.age)} سال`, p: age, max: 15 },
      { k: 'انگلیسی زبان اصلی شرکت', v: s.enCompany ? 'بله' : 'خیر', p: bonus, max: 5 }
    ]
  };
}

/* ---------- ساخت مسیرها ---------- */
const STATUS_META = {
  ok: { t: 'واجد شرایط', cls: 'ok', icon: 'check' },
  warn: { t: 'نیازمند تکمیل', cls: 'warn', icon: 'alert' },
  no: { t: 'فاقد شرایط', cls: 'no', icon: 'x' }
};

function cond(t, ok, d, fix) {
  return { t, ok: !!ok, d: d || '', fix: fix || '' };
}

function monthlyNeed(s) {
  return SUBSISTENCE + (s.marital !== 'single' ? 756 : 0) + Number(s.children) * 202;
}

function buildRoutes() {
  const s = state;
  const a = scoreA(s), b = scoreB(s), c = scoreC(s);
  const tertiary = ['bachelor', 'master', 'phd'].includes(s.education);
  const salaryYear = (Number(s.salary) || 0) * 14;
  const ins = s.docs.insurance === 'yes';
  const hous = s.docs.housing === 'yes';
  const need = monthlyNeed(s);
  const workDocs = ['passport', 'education', 'recognition', 'experience', 'language', 'financial', 'joboffer', 'housing', 'insurance', 'police'];
  const routes = [];

  routes.push({
    id: 'rwr-a', title: 'نیروی بسیار ماهر', en: 'RWR · Besonders Hochqualifizierte', basis: 'آنکس A — AuslBG',
    icon: 'star', goal: 'work', docs: workDocs,
    summary: 'امتیازمحورترین مسیر؛ برای متخصصان با مدرک عالی، سابقه و زبان.',
    points: { v: a.total, max: a.max, need: a.need, parts: a.parts },
    conds: [
      cond('امتیاز حداقل ۷۰ از ۱۰۰', a.total >= a.need, `امتیاز فعلی شما ${num(a.total)} است`, 'کسب امتیاز از زبان، سابقه یا پژوهش'),
      cond('تحصیل عالی چهارساله یا بالاتر', ['master', 'phd'].includes(s.education), EDU_LABEL[s.education], 'تکمیل یا ارزیابی مدرک کارشناسی ارشد'),
      cond('پیشنهاد شغلی متناسب', s.jobOffer, s.jobOffer ? 'دارید' : 'ندارید', 'دریافت پیشنهاد شغلی یا درخواست ویزای D جست‌وجوی کار'),
      cond('بیمه درمانی', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'تهیه بیمه درمانی معتبر برای اتریش')
    ]
  });

  routes.push({
    id: 'rwr-b', title: 'نیروی ماهر در مشاغل کمبود', en: 'RWR · Fachkräfte in Mangelberufen', basis: 'آنکس B — AuslBG',
    icon: 'users', goal: 'work', docs: workDocs,
    summary: 'برای حرفه‌های فهرست کمبود ۲۰۲۶ با آموزش فنی متناسب و قرارداد کاری.',
    points: { v: b.total, max: b.max, need: b.need, parts: b.parts },
    conds: [
      cond('حرفه در فهرست مشاغل کمبود ۲۰۲۶', s.shortage, s.shortage ? 'اعلام شده' : 'اعلام نشده', 'بررسی فهرست Fachkräfteverordnung ۲۰۲۶'),
      cond('تحصیلات فنی در همان حرفه', s.shortage && s.education !== 'none', s.education !== 'none' ? EDU_LABEL[s.education] : 'بدون مدرک', 'تکمیل آموزش فنی‌وحرفه‌ای در حرفه هدف'),
      cond('امتیاز حداقل ۵۵ از ۹۰', b.total >= b.need, `امتیاز فعلی شما ${num(b.total)} است`, 'افزایش امتیاز زبان و سابقه کار'),
      cond('پیشنهاد شغلی و حقوق قرارداد جمعی', s.jobOffer, s.jobOffer ? 'دارید' : 'ندارید', 'دریافت قرارداد مطابق قرارداد جمعی (KV)')
    ]
  });

  routes.push({
    id: 'rwr-c', title: 'سایر نیروهای کلیدی', en: 'RWR · Sonstige Schlüsselkräfte', basis: 'آنکس C — AuslBG',
    icon: 'diamond', goal: 'work', docs: workDocs,
    summary: 'پرمصرف‌ترین مسیر کاری؛ آزمون امتیاز ۵۵ از ۹۰ و حقوق حداقل ۳٬۴۶۵ یورو.',
    points: { v: c.total, max: c.max, need: c.need, parts: c.parts },
    conds: [
      cond('مدرک یا تخصص متناسب با شغل', s.education !== 'none', EDU_LABEL[s.education], 'ارزیابی مدرک و تعیین شغل متناسب'),
      cond('امتیاز حداقل ۵۵ از ۹۰', c.total >= c.need, `امتیاز فعلی شما ${num(c.total)} است`, 'کسب امتیاز بیشتر از زبان یا سابقه'),
      cond('حقوق ماهانه حداقل ۳٬۴۶۵ یورو', Number(s.salary) >= KEY_SALARY, `پیشنهاد فعلی: ${money(s.salary)}`, 'مذاکره برای رسیدن به حداقل حقوق قانونی'),
      cond('پیشنهاد شغلی', s.jobOffer, s.jobOffer ? 'دارید' : 'ندارید', 'دریافت پیشنهاد شغلی رسمی از کارفرما')
    ]
  });

  routes.push({
    id: 'blue', title: 'بلوکارت اتحادیه اروپا', en: 'Blaue Karte EU', basis: 'NAG § 42',
    icon: 'eu', goal: 'work', docs: ['passport', 'education', 'recognition', 'joboffer', 'financial', 'housing', 'insurance', 'police'],
    summary: 'بدون آزمون امتیاز؛ مدرک سه‌ساله و حقوق سالانه ۵۵٬۶۷۸ یورو.',
    points: null,
    conds: [
      cond('مدرک دانشگاهی سه‌ساله یا ۳ سال تجربه ICT', tertiary || s.exp >= 3, tertiary ? EDU_LABEL[s.education] : `${num(s.exp)} سال تجربه`, 'تکمیل مدرک یا مستندسازی تجربه ICT'),
      cond('قرارداد کاری حداقل ۶ ماه', s.jobOffer, s.jobOffer ? 'دارید' : 'ندارید', 'دریافت قرارداد شش‌ماهه یا بیشتر'),
      cond('حقوق سالانه حداقل ۵۵٬۶۷۸ یورو', salaryYear >= BLUE_SALARY_YEAR, `حقوق سالانه فعلی: ${money(salaryYear)}`, `رساندن حقوق ماهانه به حداقل ${money(BLUE_SALARY_MONTH)}`),
      cond('بیمه درمانی', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'تهیه بیمه درمانی معتبر')
    ]
  });

  routes.push({
    id: 'seeker', title: 'ویزای جست‌وجوی کار (Visa D)', en: 'Visum D zur Arbeitssuche', basis: '۶ ماه اقامت',
    icon: 'search', goal: 'work', docs: ['passport', 'education', 'recognition', 'financial', 'insurance', 'language', 'police'],
    summary: 'برای افراد بسیار ماهر بدون پیشنهاد شغلی؛ شش ماه فرصت جست‌وجوی کار.',
    points: { v: a.total, max: a.max, need: a.need, parts: a.parts },
    conds: [
      cond('امتیاز حداقل ۷۰ در آنکس A', a.total >= a.need, `امتیاز فعلی شما ${num(a.total)} است`, 'افزایش امتیاز پیش از درخواست ویزا'),
      cond('تحصیل عالی چهارساله یا بالاتر', ['master', 'phd'].includes(s.education), EDU_LABEL[s.education], 'تکمیل یا ارزیابی مدرک عالی'),
      cond('تمکن مالی دوره اقامت', Number(s.savings) >= 6000, `پس‌انداز اعلامی: ${money(s.savings)}`, 'تأمین و مستندسازی تمکن مالی'),
      cond('بیمه درمانی / سفر', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'تهیه بیمه درمانی معتبر')
    ]
  });

  routes.push({
    id: 'study', title: 'تحصیل در اتریش', en: 'Aufenthaltsbewilligung Studierender', basis: 'اقامت دانشجویی',
    icon: 'graduation', goal: 'study', docs: ['passport', 'education', 'admission', 'financial', 'housing', 'insurance', 'police'],
    summary: 'پذیرش دانشگاه، تمکن مالی ماهانه و بیمه درمانی؛ مسیر تبدیل به بازار کار.',
    points: null,
    conds: [
      cond('پذیرش دانشگاه یا مؤسسه اتریشی', s.admission, s.admission ? 'دارید' : 'ندارید', 'درخواست پذیرش و دریافت نامه رسمی'),
      cond('تمکن مالی سالانه', Number(s.savings) >= need * 12 || s.sponsor, `نیاز ماهانه: ${money(need)}`, `تأمین حدود ${money(need * 12)} برای یک سال`),
      cond('بیمه درمانی', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'تهیه بیمه درمانی دانشجویی'),
      cond('مسکن مناسب', hous, hous ? 'تأیید شد' : 'تأیید نشده', 'تهیه اجاره‌نامه یا خوابگاه'),
      cond('مدرک زبان (توصیه‌ای)', LV[s.german] >= 3 || LV[s.english] >= 3, `آلمانی ${LV_LABEL[s.german]} / انگلیسی ${LV_LABEL[s.english]}`, 'ارتقای زبان به B1 برای پذیرش و اقامت')
    ]
  });

  routes.push({
    id: 'family', title: 'الحاق خانواده', en: 'RWR-Karte plus', basis: 'NAG — Familiennachzug',
    icon: 'family', goal: 'family', docs: ['passport', 'sponsorDocs', 'financial', 'housing', 'insurance', 'police', 'language'],
    summary: 'پیوستن به همسر یا خانواده مقیم اتریش با کارت قرمز-سفید-قرمز پلاس.',
    points: null,
    conds: [
      cond('اسپانسر مقیم اتریش', s.sponsor, s.sponsor ? 'دارید' : 'ندارید', 'مستندسازی اقامت و نسبت خانوادگی اسپانسر'),
      cond('مسکن مناسب برای همه اعضا', hous, hous ? 'تأیید شد' : 'تأیید نشده', 'تهیه مسکن متناسب با تعداد اعضای خانواده'),
      cond('بیمه درمانی همه اعضا', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'پوشش بیمه برای تمام اعضای خانواده'),
      cond('تمکن مالی / درآمد اسپانسر', Number(s.savings) >= 5000, `نیاز ماهانه تقریبی: ${money(need)}`, 'مستندسازی درآمد پایدار اسپانسر'),
      cond('آلمانی A1 برای اعضای ۱۴+ سال', LV[s.german] >= 1, `آلمانی ${LV_LABEL[s.german]}`, 'گذراندن آزمون A1 پیش از درخواست')
    ]
  });

  routes.push({
    id: 'founder', title: 'کارآفرینی و استارتاپ', en: 'RWR für Gründer · Start-up', basis: 'بررسی موردی',
    icon: 'rocket', goal: 'business', docs: ['passport', 'businessPlan', 'financial', 'housing', 'insurance', 'police'],
    summary: 'بیزنس‌پلن نوآور، سرمایه حداقل ۳۰٬۰۰۰ یورو و تجربه مرتبط.',
    points: null,
    conds: [
      cond('بیزنس‌پلن و مدارک سرمایه', s.docs.businessPlan === 'yes', s.docs.businessPlan === 'yes' ? 'تأیید شد' : 'تأیید نشده', 'تدوین بیزنس‌پلن و مستندسازی سرمایه'),
      cond('سرمایه حداقل ۳۰٬۰۰۰ یورو', Number(s.capital) >= 30000, `سرمایه اعلامی: ${money(s.capital)}`, 'تأمین حداقل سرمایه راهنما'),
      cond('تجربه مرتبط حداقل ۲ سال', Number(s.exp) >= 2, `${num(s.exp)} سال`, 'مستندسازی تجربه مدیریتی یا تخصصی'),
      cond('زبان آلمانی یا انگلیسی', LV[s.german] >= 1 || LV[s.english] >= 1, `آلمانی ${LV_LABEL[s.german]} / انگلیسی ${LV_LABEL[s.english]}`, 'ارتقای زبان برای اداره کسب‌وکار'),
      cond('بیمه درمانی', ins, ins ? 'تأیید شد' : 'تأیید نشده', 'تهیه بیمه درمانی معتبر')
    ]
  });

  return routes.map(decorate);
}

function decorate(r) {
  const hard = r.conds.filter(c => c.hard !== false);
  const met = hard.filter(c => c.ok).length;
  r.metCount = met;
  r.totalCount = hard.length;
  const ratio = met / hard.length;
  r.legalOk = met === hard.length;
  r.status = r.legalOk ? 'ok' : ratio >= 0.6 ? 'warn' : 'no';

  const req = r.docs;
  const readySum = req.reduce((t, id) => t + (state.docs[id] === 'yes' ? 1 : state.docs[id] === 'pending' ? 0.5 : 0), 0);
  r.readiness = req.length ? readySum / req.length : 0;
  r.docMissing = req.filter(id => state.docs[id] !== 'yes');
  r.docPending = req.filter(id => state.docs[id] === 'pending');

  const goalHit = GOALS[state.goal].routes.includes(r.id);
  r.fit = Math.round(
    ratio * 55 +
    (r.points ? Math.min(1, r.points.v / r.points.max) * 20 : 10) +
    r.readiness * 20 +
    (goalHit ? 5 : 0)
  );

  if (!r.legalOk) r.finalStatus = 'no';
  else if (r.docMissing.length) r.finalStatus = 'warn';
  else r.finalStatus = 'ok';

  r.pointsGap = r.points ? Math.max(0, r.points.need - r.points.v) : 0;
  return r;
}

function recommend(routes) {
  const goalRoutes = GOALS[state.goal].routes;
  const ranked = [...routes].sort((x, y) => y.fit - x.fit);
  return ranked.find(r => goalRoutes.includes(r.id) && r.status === 'ok')
    || ranked.find(r => r.status === 'ok')
    || ranked.find(r => goalRoutes.includes(r.id) && r.status === 'warn')
    || ranked[0];
}
function activeRoute() {
  const routes = buildRoutes();
  return routes.find(r => r.id === state.selectedRoute) || recommend(routes);
}

/* ---------- متن‌های کمکی ---------- */
function statusPill(key, extra = '') {
  const m = STATUS_META[key];
  return `<span class="pill pill--${m.cls}">${ic(m.icon)} ${m.t}${extra}</span>`;
}
function pointsBar(v, max, need) {
  const p = Math.min(100, Math.round((v / max) * 100));
  const cls = v >= need ? 'is-ok' : 'is-bad';
  return `<div class="pts">
    <div class="pts__label"><span>امتیاز شما: <b>${num(v)}</b> از ${num(max)}</span><span>حد نصاب: ${num(need)}</span></div>
    <div class="pts__bar"><i class="${cls}" style="width:${p}%"></i></div>
  </div>`;
}
function docStatusLabel(st) { return DOC_STATUS[st] || ''; }

/* ---------- گام ۱ و ۲: فرم‌ها ---------- */
const FIELD_MAP = [
  ['f-name', 'name', 'text'], ['f-age', 'age', 'num'], ['f-marital', 'marital', 'text'], ['f-children', 'children', 'text'],
  ['f-education', 'education', 'text'], ['f-field', 'field', 'text'], ['f-austria-studies', 'austriaStudies', 'text'],
  ['f-research', 'research', 'bool'], ['f-awards', 'awards', 'bool'],
  ['f-exp', 'exp', 'num'], ['f-exp-at', 'expAt', 'num'], ['f-job', 'job', 'text'],
  ['f-german', 'german', 'text'], ['f-english', 'english', 'text'], ['f-other-lang', 'otherLang', 'bool'],
  ['f-salary', 'salary', 'num'], ['f-savings', 'savings', 'num'], ['f-en-company', 'enCompany', 'bool'],
  ['f-capital', 'capital', 'num']
];

function bindFields() {
  FIELD_MAP.forEach(([id, key, type]) => {
    const el = $('#' + id);
    if (!el) return;
    const evt = type === 'bool' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      state[key] = type === 'bool' ? el.checked : type === 'num' ? (Number(el.value) || 0) : el.value;
      clearRoutePickOnProfileChange(key);
      saveAssessment();
    });
  });

  $$('.seg[data-field]').forEach(seg => {
    const key = seg.dataset.field;
    seg.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      state[key] = btn.dataset.value === '1';
      $$('button', seg).forEach(b => b.classList.toggle('is-active', b === btn));
      if (key === 'jobOffer' || key === 'admission' || key === 'sponsor' || key === 'shortage') clearRoutePickOnProfileChange(key);
      saveAssessment();
    });
  });
}

function clearRoutePickOnProfileChange() {
  // انتخاب دستی مسیر با تغییر پروفایل باطل می‌شود تا پیشنهاد تازه محاسبه شود
  state.selectedRoute = null;
}

function renderGoals() {
  const box = $('#goals');
  if (!box) return;
  box.innerHTML = Object.entries(GOALS).map(([key, g]) => `
    <button type="button" class="goal ${state.goal === key ? 'is-active' : ''}" data-goal="${key}">
      ${ic(g.icon)}
      <b>${g.label}</b>
      <span>${g.desc}</span>
    </button>`).join('');
  $$('.goal', box).forEach(btn => btn.addEventListener('click', () => {
    state.goal = btn.dataset.goal;
    renderGoals();
    saveAssessment();
  }));
}

/* ---------- گام ۳: موتور قوانین ---------- */
function renderStep3() {
  const routes = buildRoutes();
  const best = recommend(routes);
  $$('#step3-body').forEach(box => {
    box.innerHTML = `
      <div class="step-head">
        <span class="step-head__badge">۳</span>
        <div>
          <h3>موتور قوانین مهاجرت اتریش</h3>
          <p>هر هشت مسیر قانونی با پروفایل شما تطبیق داده شد؛ وضعیت قانونی هر مسیر بر اساس پیوست‌های A/B/C و شرایط ۲۰۲۶ است.</p>
        </div>
        <span class="step-head__note">${statusPill(best.status)} پیشنهاد فعلی</span>
      </div>
      <div class="route-grid">
        ${routes.map(routeCard).join('')}
      </div>
      <div class="hint" style="margin-top:16px">${ic('info')}<span>این لایه فقط شرایط قانونی را می‌سنجد. در گام بعد، مدارک شما وضعیت را به «واجد شرایط» یا «نیازمند تکمیل» نهایی می‌کند.</span></div>
    `;
  });
  $$('#step3-body .route__pick').forEach(btn => btn.addEventListener('click', () => {
    state.selectedRoute = state.selectedRoute === btn.dataset.id ? null : btn.dataset.id;
    renderStep3();
    saveAssessment();
  }));
}

function routeCard(r) {
  const picked = state.selectedRoute === r.id;
  const top = r.conds.slice(0, 4);
  return `<article class="route ${picked ? 'is-picked' : ''}">
    <div class="route__top">
      <span class="route__ico">${ic(r.icon)}</span>
      <div style="flex:1">
        <b>${r.title}</b>
        <small>${r.en}</small>
      </div>
      ${statusPill(r.status)}
    </div>
    <div class="route__meta"><span>${r.basis} · ${r.metCount} از ${r.totalCount} شرط</span><span>${r.summary}</span></div>
    ${r.points ? pointsBar(r.points.v, r.points.max, r.points.need) : `<div class="route__meta"><span>بدون آزمون امتیاز — شرایط مدارک محور</span></div>`}
    <ul class="conds">
      ${top.map(c => `<li>${ic(c.ok ? 'check' : 'x', c.ok ? 'ic--ok' : 'ic--no')}<span>${c.t}${c.d ? ` — <small style="color:#8A7358">${c.d}</small>` : ''}</span></li>`).join('')}
      ${r.conds.length > 4 ? `<li>${ic('dots')}<span>${num(r.conds.length - 4)} شرط دیگر در گزارش نهایی</span></li>` : ''}
    </ul>
    <button type="button" class="route__pick" data-id="${r.id}">${picked ? '✓ این مسیر انتخاب شد' : 'انتخاب این مسیر'}</button>
  </article>`;
}

/* ---------- گام ۴: مدارک ---------- */
function renderStep4() {
  const route = activeRoute();
  const box = $('#step4-body');
  if (!box) return;
  box.innerHTML = `
    <div class="step-head">
      <span class="step-head__badge">۴</span>
      <div>
        <h3>کنترل مدارک و شرایط</h3>
        <p>وضعیت هر مدرک را مشخص کنید؛ موارد الزامی مسیر «${route.title}» با برچسب مشخص شده‌اند.</p>
      </div>
    </div>
    <div class="readiness">
      ${ic('checklist')}
      <div style="font-size:12.5px;font-weight:700;color:var(--red-3)">آمادگی مدارک این مسیر</div>
      <div class="readiness__bar"><i id="ready-fill" style="width:${Math.round(route.readiness * 100)}%"></i></div>
      <div style="font-size:12.5px;font-weight:800;color:var(--red)" id="ready-pct">${pct(route.readiness * 100)}٪</div>
    </div>
    <div class="doc-list">
      ${DOCS.map(d => {
        const required = route.docs.includes(d.id);
        return `<div class="doc ${required ? 'is-required' : ''}">
          <div class="doc__name">${ic(d.icon)}<span>${d.label}${required ? '<span class="doc__tag">الزامی این مسیر</span>' : ''}</span></div>
          <div class="seg seg--status" data-doc="${d.id}">
            ${['yes', 'pending', 'no'].map(v => `<button type="button" data-value="${v}" class="${state.docs[d.id] === v ? 'is-active' : ''}">${DOC_STATUS[v]}</button>`).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="hint" style="margin-top:14px">${ic('info')}<span>مدارک رسمی باید ترجمه شده و در برخی موارد گواهی apostille داشته باشند؛ ارزیابی مدرک (Anerkennung) برای مشاغل تنظیم‌شده الزامی است.</span></div>
  `;
  $$('#step4-body .seg[data-doc]').forEach(seg => {
    seg.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const id = seg.dataset.doc;
      state.docs[id] = btn.dataset.value;
      $$('button', seg).forEach(b => b.classList.toggle('is-active', b === btn));
      saveAssessment();
      const r = activeRoute();
      const fill = $('#ready-fill'), label = $('#ready-pct');
      if (fill) fill.style.width = Math.round(r.readiness * 100) + '%';
      if (label) label.textContent = pct(r.readiness * 100) + '٪';
    });
  });
}

/* ---------- گام ۵: تصمیم ---------- */
function renderStep5() {
  const routes = buildRoutes();
  const route = routes.find(r => r.id === state.selectedRoute) || recommend(routes);
  const box = $('#step5-body');
  if (!box) return;

  const st = route.finalStatus;
  const risk = riskScore(route);
  const alts = routes.filter(r => r.id !== route.id && r.status !== 'no')
    .sort((x, y) => y.fit - x.fit).slice(0, 2);

  const gaugePct = route.points
    ? Math.min(100, Math.round((route.points.v / route.points.max) * 100))
    : Math.round(route.readiness * 100);
  const gaugeLabel = route.points ? `${num(route.points.v)} / ${num(route.points.max)}` : `${pct(route.readiness * 100)}٪`;
  const gaugeSub = route.points ? `حد نصاب ${num(route.points.need)}` : 'آمادگی مدارک';
  const gaugeColor = route.points
    ? (route.points.v >= route.points.need ? 'var(--ok)' : route.pointsGap <= 10 ? 'var(--gold)' : 'var(--bad)')
    : route.readiness >= 0.85 ? 'var(--ok)' : route.readiness >= 0.5 ? 'var(--gold)' : 'var(--bad)';

  box.innerHTML = `
    <div class="step-head">
      <span class="step-head__badge">۵</span>
      <div>
        <h3>موتور تصمیم‌گیری</h3>
        <p>محاسبه امتیاز، بررسی شرایط الزامی، ارزیابی ریسک پرونده و پیشنهاد مسیر جایگزین.</p>
      </div>
      <span class="step-head__note">${statusPill(st)}</span>
    </div>

    <div class="decision">
      <div class="gauge-wrap">
        <div class="gauge" style="--pct:${gaugePct};--col:${gaugeColor}">
          <div class="gauge__in"><strong>${gaugeLabel}</strong><span>${gaugeSub}</span></div>
        </div>
        <div>
          <div style="font-size:13px;font-weight:800;color:var(--red-3)">${route.title}</div>
          <div class="gauge-line">${route.en}</div>
          <div class="gauge-line" style="margin-top:6px">${route.points ? (route.pointsGap ? `${num(route.pointsGap)} امتیاز تا حد نصاب` : 'به حد نصاب رسیده‌اید') : `${route.metCount} از ${route.totalCount} شرط تأیید شد`}</div>
        </div>
      </div>

      <div>
        <div class="verdict verdict--${st}">
          <div class="verdict__row">${statusPill(st)}<span class="pill pill--muted">${route.basis}</span></div>
          <h4>${verdictTitle(route)}</h4>
          <p>${verdictText(route)}</p>
        </div>

        ${route.points ? `
        <div class="breakdown-wrap" style="margin-bottom:14px">
          <table class="breakdown">
            <thead><tr><th>معیار</th><th>وضعیت شما</th><th>امتیاز</th></tr></thead>
            <tbody>
              ${route.points.parts.map(p => `<tr><td>${p.k}</td><td>${p.v}</td><td>${num(p.p)} / ${num(p.max)}</td></tr>`).join('')}
            </tbody>
            <tfoot><tr><td>جمع کل</td><td>حد نصاب این مسیر: ${num(route.points.need)}</td><td>${num(route.points.v)} / ${num(route.points.max)}</td></tr></tfoot>
          </table>
        </div>` : `
        <div class="report__block" style="margin-bottom:14px">
          <h4>${ic('info')} این مسیر آزمون امتیاز ندارد</h4>
          <p style="font-size:12.5px;color:#55432F">${route.id === 'blue' ? `شرط کلیدی، حقوق سالانه ۵۵٬۶۷۸ یورو (حداقل ${money(BLUE_SALARY_MONTH)} ماهانه) و مدرک سه‌ساله است.` : route.id === 'study' ? `شرط کلیدی، پذیرش دانشگاه و تمکن مالی ماهانه ${money(monthlyNeed(state))} است.` : route.id === 'family' ? 'شرط کلیدی، اقامت اسپانسر، مسکن مناسب و بیمه درمانی است.' : 'شرط کلیدی، بیزنس‌پلن و سرمایه حداقل ۳۰٬۰۰۰ یورو است.'}</p>
        </div>`}

        <h4 style="font-size:13.5px;color:var(--red-3);margin:0 0 8px">بررسی شرط الزامی</h4>
        <div class="checks">
          ${route.conds.map(c => `<div class="check">${ic(c.ok ? 'check' : 'x', c.ok ? 'ic--ok' : 'ic--no')}<div><b>${c.t}</b><small>${c.d || ''}</small></div></div>`).join('')}
        </div>

        <div class="risk">
          ${ic('alert')}
          <div style="flex:1">
            <div style="font-size:12.5px;font-weight:800;color:var(--red-3)">ریسک پرونده: ${risk.label}</div>
            <div class="risk__meter"><i style="right:${risk.pos}%"></i></div>
            <small>${risk.note}</small>
          </div>
        </div>

        ${alts.length ? `
        <h4 style="font-size:13.5px;color:var(--red-3);margin:18px 0 4px">مسیرهای جایگزین پیشنهادی</h4>
        <div class="alt-grid">
          ${alts.map(a => `<div class="alt"><b>${a.title}</b><span>${a.metCount} از ${a.totalCount} شرط · ${a.points ? `امتیاز ${num(a.points.v)}` : `آمادگی مدارک ${pct(a.readiness * 100)}٪`}</span><span>${a.summary}</span></div>`).join('')}
        </div>` : ''}
      </div>
    </div>
  `;
}

function sumParts(parts) { return parts.reduce((t, p) => t + p.p, 0); }

function verdictTitle(r) {
  if (r.finalStatus === 'ok') return `شما برای مسیر «${r.title}» واجد شرایط هستید`;
  if (r.finalStatus === 'warn') return `مسیر «${r.title}» در دسترس است؛ پرونده نیازمند تکمیل است`;
  return `در حال حاضر شرایط مسیر «${r.title}» کامل نیست`;
}

function verdictText(r) {
  if (r.finalStatus === 'ok') {
    return `تمام ${num(r.totalCount)} شرط الزامی این مسیر برآورده شده و مدارک پرونده کامل است. گام بعدی، تشکیل پرونده و درخواست رسمی از سفارت اتریش یا اداره مهاجرت است.`;
  }
  if (r.finalStatus === 'warn') {
    const missing = r.docMissing.length;
    return `شرایط قانونی این مسیر برآورده شده است، اما ${num(missing)} مدرک هنوز تأیید نشده. با تکمیل مدارک، وضعیت پرونده به «واجد شرایط» تغییر می‌کند.`;
  }
  const failed = r.conds.filter(c => !c.ok).length;
  return `${num(failed)} شرط الزامی برآورده نشده است${r.points && r.pointsGap ? ` و ${num(r.pointsGap)} امتیاز تا حد نصاب فاصله دارید` : ''}. گزارش نهایی، برنامه جبران این شکاف‌ها و مسیر جایگزین را نشان می‌دهد.`;
}

function riskScore(r) {
  const failed = r.conds.filter(c => !c.ok).length;
  const missing = r.docMissing.length;
  const gap = r.points ? Math.max(0, r.pointsGap) : 0;
  const raw = failed * 2.4 + missing * 0.9 + gap / 8;
  const pos = Math.min(96, Math.round(raw * 11));
  const label = raw <= 1.5 ? 'کم' : raw <= 4 ? 'متوسط' : 'بالا';
  const note = raw <= 1.5
    ? 'پرونده منسجم است؛ احتمال موفقیت بالا و فقط جزئیات اداری باقی مانده است.'
    : raw <= 4
      ? 'با تکمیل مدارک ناقص و رفع شروط باقی‌مانده، ریسک به‌طور محسوس کاهش می‌یابد.'
      : 'چند شکاف کلیدی وجود دارد؛ پیش از درخواست، تقویت زبان، سابقه یا مسیر جایگزین را جدی بگیرید.';
  return { raw, pos, label, note };
}

/* ---------- گام ۶: گزارش نهایی ---------- */
function renderStep6() {
  const routes = buildRoutes();
  const route = routes.find(r => r.id === state.selectedRoute) || recommend(routes);
  const box = $('#step6-body');
  if (!box) return;
  const s = state;
  const risk = riskScore(route);
  const today = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long' }).format(new Date());
  const plan = buildPlan(route);
  const name = esc(s.name || 'متقاضی گرامی');

  box.innerHTML = `
    <div class="report">
      <div class="report-print-head">
        <strong>AUSTRIA SMART ASSESSMENT</strong>
        <span style="font-size:10pt;color:#77644F">گزارش ارزیابی مهاجرت · ${today}</span>
      </div>

      <div class="report__head">
        <div class="report__brand">
          <img class="brand__logo" src="${BRAND.logo}" alt="${BRAND.fa}">
          <div>
            <strong>${BRAND.fa}</strong>
            <small>${BRAND.en} · ${BRAND.short}</small>
          </div>
          <div class="report__date">تاریخ صدور گزارش<br>${today}</div>
        </div>
        <h3 class="report__title">گزارش جامع ارزیابی مسیر مهاجرت — ${name}</h3>
        <p class="report__sub">تحلیل بر پایه پیوست‌های A/B/C قانون AuslBG، شرایط بلوکارت اروپا و الزامات اقامتی ۲۰۲۶.</p>
        <div class="verdict verdict--${route.finalStatus}">
          <div class="verdict__row">${statusPill(route.finalStatus)}<span class="pill pill--muted">${route.basis}</span>${route.points ? `<span class="pill pill--muted">امتیاز ${num(route.points.v)} از ${num(route.points.max)}</span>` : ''}</div>
          <h4>${verdictTitle(route)}</h4>
          <p>${verdictText(route)}</p>
        </div>
      </div>

      <div class="report__block">
        <h4>${ic('user')} خلاصه پروفایل متقاضی</h4>
        <ul class="chips">
          <li>سن: <b>${num(s.age)} سال</b></li>
          <li>وضعیت: <b>${MARITAL_LABEL[s.marital]}</b></li>
          <li>فرزندان: <b>${num(s.children)}</b></li>
          <li>تحصیلات: <b>${EDU_LABEL[s.education]}</b></li>
          <li>رشته: <b>${s.field === 'mint' ? 'MINT' : 'سایر'}</b></li>
          <li>سابقه کار: <b>${num(s.exp)} سال</b></li>
          <li>آلمانی: <b>${LV_LABEL[s.german]}</b></li>
          <li>انگلیسی: <b>${LV_LABEL[s.english]}</b></li>
          <li>هدف: <b>${GOALS[s.goal].label}</b></li>
          <li>پیشنهاد شغلی: <b>${s.jobOffer ? 'دارد' : 'ندارد'}</b></li>
          <li>حقوق پیشنهادی: <b>${money(s.salary)}</b></li>
        </ul>
      </div>

      <div class="report-grid">
        <div class="report__block">
          <h4>${ic('chart')} ${route.points ? 'ریز امتیازها' : 'وضعیت شرایط کلیدی'}</h4>
          ${route.points ? `
          <div class="breakdown-wrap">
            <table class="breakdown">
              <thead><tr><th>معیار</th><th>وضعیت</th><th>امتیاز</th></tr></thead>
              <tbody>${route.points.parts.map(p => `<tr><td>${p.k}</td><td>${p.v}</td><td>${num(p.p)} / ${num(p.max)}</td></tr>`).join('')}</tbody>
              <tfoot><tr><td>جمع</td><td>حد نصاب ${num(route.points.need)}</td><td>${num(route.points.v)} / ${num(route.points.max)}</td></tr></tfoot>
            </table>
          </div>` : `
          <div class="checks">
            ${route.conds.map(c => `<div class="check">${ic(c.ok ? 'check' : 'x', c.ok ? 'ic--ok' : 'ic--no')}<div><b>${c.t}</b><small>${c.d}</small></div></div>`).join('')}
          </div>`}
        </div>

        <div class="report__block">
          <h4>${ic('target')} وضعیت همه مسیرها</h4>
          <div class="breakdown-wrap">
            <table class="breakdown">
              <thead><tr><th>مسیر</th><th>وضعیت</th><th>امتیاز / آمادگی</th></tr></thead>
              <tbody>
                ${routes.map(r => `<tr><td>${r.title}</td><td><span class="pill pill--${STATUS_META[r.finalStatus].cls}">${STATUS_META[r.finalStatus].t}</span></td><td>${r.points ? `${num(r.points.v)} از ${num(r.points.max)}` : `${pct(r.readiness * 100)}٪`}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="report__block">
        <h4>${ic('checklist')} کنترل مدارک مسیر «${route.title}»</h4>
        <div class="breakdown-wrap">
          <table class="breakdown">
            <thead><tr><th>مدرک</th><th>وضعیت</th><th>الزامی</th></tr></thead>
            <tbody>
              ${DOCS.map(d => {
                const req = route.docs.includes(d.id);
                const st = state.docs[d.id];
                return `<tr><td>${d.label}</td><td><span class="pill pill--${st === 'yes' ? 'ok' : st === 'pending' ? 'warn' : 'no'}">${DOC_STATUS[st]}</span></td><td>${req ? 'بله' : '—'}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="report-grid">
        <div class="report__block">
          <h4>${ic('clock')} برنامه اقدام (گام‌های بعدی)</h4>
          <div class="plan">
            ${plan.map(phase => `<div class="plan__phase"><h5>${phase.title}</h5><ul>${phase.items.map(i => `<li>${i}</li>`).join('')}</ul></div>`).join('')}
          </div>
        </div>
        <div class="report__block">
          <h4>${ic('alert')} ارزیابی ریسک پرونده</h4>
          <p style="font-size:12.5px;color:#55432F"><b>سطح ریسک: ${risk.label}</b> — ${risk.note}</p>
          <div class="risk__meter" style="margin:12px 0 6px"><i style="right:${risk.pos}%"></i></div>
          <p style="font-size:11.5px;color:var(--muted)">شاخص بر پایه ${num(route.conds.filter(c => !c.ok).length)} شرط برآورده‌نشده، ${num(route.docMissing.length)} مدرک تأییدنشده${route.points ? ` و ${num(route.pointsGap)} امتیاز فاصله تا حد نصاب` : ''} محاسبه شده است.</p>
          <div class="hint" style="margin-top:12px">${ic('info')}<span>مسیر پیشنهادی: <b>${route.title}</b>${route.finalStatus !== 'ok' ? ' — با تکمیل موارد بالا شانس موفقیت افزایش می‌یابد.' : ' — آماده تشکیل پرونده.'}</span></div>
        </div>
      </div>

      <p class="disclaimer">این گزارش یک ارزیابی راهنمای اولیه بر اساس داده‌های خوداظهاری شما و قوانین منتشرشده در سال ۲۰۲۶ است و مشاوره حقوقی رسمی محسوب نمی‌شود. تصمیم نهایی درباره صدور اقامت و مجوز کار با مقامات اتریشی (AMS، سفارت و اداره مهاجرت مانند MA35) است و شرایط قانونی ممکن است تغییر کند. پیش از هر اقدام، صحت مدارک را با یک مشاور رسمی بررسی کنید.</p>

      <p class="export-note">بایگانی داده‌ها: <a href="#" id="link-json">دریافت خروجی JSON</a></p>

      ${consultBlock(route)}

      <div class="report-actions">
        <div class="btn-row">
          <button class="btn" type="button" id="btn-print">${ic('print')} گزارش یک‌صفحه‌ای / PDF</button>
          <button class="btn btn--ghost" type="button" id="btn-download">${ic('doc')} دانلود فایل ارزیابی</button>
          <button class="btn btn--ghost" type="button" id="btn-save-report">${ic('doc')} ذخیره ارزیابی</button>
          <button class="btn btn--ghost" type="button" id="btn-edit">${ic('edit')} ویرایش اطلاعات</button>
        </div>
        <button class="btn btn--ghost" type="button" id="btn-restart">${ic('restart')} ارزیابی جدید</button>
      </div>

      ${printSheet(route)}
    </div>
  `;

  const printBtn = $('#btn-print');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
  const downloadBtn = $('#btn-download');
  if (downloadBtn) downloadBtn.addEventListener('click', () => exportAssessmentHtml(route));
  const jsonLink = $('#link-json');
  if (jsonLink) jsonLink.addEventListener('click', e => { e.preventDefault(); exportAssessmentJson(route); });

  const saveReportBtn = $('#btn-save-report');
  if (saveReportBtn) saveReportBtn.addEventListener('click', () => {
    snapshotAssessment();
    renderSavedList();
    saveReportBtn.textContent = '✓ ارزیابی ذخیره شد';
    saveReportBtn.disabled = true;
  });
  const editBtn = $('#btn-edit');
  if (editBtn) editBtn.addEventListener('click', () => goStep(1));
  const restartBtn = $('#btn-restart');
  if (restartBtn) restartBtn.addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    resetAssessment();
    const banner = $('.restore');
    if (banner) banner.remove();
    goStep(1);
  });

  bindConsult(route);
}

/* ---------- درخواست مشاوره ---------- */
function toLatinDigits(v) {
  return String(v)
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}

function normalizePhone(v) {
  return toLatinDigits(v).replace(/[\s\-()]/g, '');
}

function consultSummary(route) {
  return [
    ['مسیر پیشنهادی', route.title],
    ['وضعیت ارزیابی', STATUS_META[route.finalStatus].t],
    ['امتیاز', route.points ? `${num(route.points.v)} از ${num(route.points.max)} (حد نصاب ${num(route.points.need)})` : 'بدون آزمون امتیاز'],
    ['مدارک تأییدنشده', `${num(route.docMissing.length)} مورد`],
    ['هدف مهاجرت', GOALS[state.goal].label],
    ['سن / مدرک', `${num(state.age)} سال / ${EDU_LABEL[state.education]}`]
  ];
}

function consultBlock(route) {
  if (state.consult) {
    const c = state.consult;
    const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(c.at));
    return `<section class="report__block consult" id="consult-receipt">
      <div class="receipt">
        <div class="receipt__top">
          ${ic('check', 'ic--ok')}
          <h4 style="margin:0;font-size:14.5px;color:var(--red-3)">درخواست مشاوره ثبت شد</h4>
          <span class="receipt__code">${c.code}</span>
        </div>
        <p style="font-size:12.5px;color:#55432F">${esc(c.name)} عزیز، درخواست شما همراه با خلاصه ارزیابی ثبت شد. کارشناس برای هماهنگی وقت مشاوره با شماره <b dir="ltr">${esc(c.phone)}</b> تماس می‌گیرد.</p>
        <ul class="receipt__meta">
          <li><b>نام</b>${esc(c.name)}</li>
          <li><b>شماره تماس</b><span dir="ltr">${esc(c.phone)}</span></li>
          ${c.message ? `<li><b>توضیحات</b>${esc(c.message)}</li>` : ''}
          <li><b>تاریخ ثبت</b>${date}</li>
          ${consultSummary(route).map(([k, v]) => `<li><b>${k}</b>${v}</li>`).join('')}
        </ul>
        <div class="consult__actions" style="margin-top:2px">
          ${contactChannels(route).join('')}
          <button class="btn btn--ghost btn--sm" type="button" id="consult-copy">${ic('doc')} کپی متن درخواست</button>
          <button class="btn btn--ghost btn--sm" type="button" id="consult-edit">${ic('edit')} ویرایش درخواست</button>
        </div>
        <div class="delivery" id="delivery-status"><span>در حال ارسال درخواست…</span></div>
        <p style="font-size:12px;color:#55432F;margin:2px 0 0">وضعیت این درخواست را با کد <b dir="ltr">${c.code}</b> و همین شماره در <a href="track.html?code=${encodeURIComponent(c.code)}" style="color:var(--red);font-weight:700">صفحه پیگیری</a> ببینید.</p>
        <span class="consult__note">درخواست شما همراه خلاصه ارزیابی ذخیره شد؛ نسخه پشتیبان را می‌توانید از دکمه‌های بالا هم بفرستید.</span>
      </div>
    </section>`;
  }

  return `<section class="report__block consult" id="consult-block">
    <h4>${ic('chat')} درخواست مشاوره تخصصی</h4>
    <p style="font-size:12.5px;color:#55432F">برای بررسی پرونده توسط کارشناس، نام و شماره تماس خود را وارد کنید. خلاصه ارزیابی (مسیر پیشنهادی، امتیاز و مدارک ناقص) به‌صورت خودکار همراه درخواست ثبت می‌شود.</p>
    <form id="consult-form" novalidate>
      <div class="consult__grid">
        <label class="field"><span>نام و نام خانوادگی</span><input id="c-name" type="text" autocomplete="name" value="${esc(state.name)}" placeholder="مثلاً سارا محمدی"></label>
        <label class="field"><span>شماره تماس</span><input id="c-phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="0912 345 6789"></label>
      </div>
      <label class="field field--full" style="margin-top:10px"><span>توضیحات (اختیاری)</span><textarea id="c-message" rows="2" maxlength="300" placeholder="اگر نکته‌ای هست بنویسید؛ مثلاً برای فرزندم مدرسه می‌خواهم."></textarea></label>
      <div class="error" id="consult-error"></div>
      <div class="consult__actions">
        <button class="btn btn--gold" type="submit">${ic('check')} ثبت درخواست مشاوره</button>
        <span class="consult__note">شماره شما فقط برای هماهنگی مشاوره استفاده می‌شود.</span>
      </div>
    </form>
  </section>`;
}

function persistConsult(route) {
  try {
    const key = 'asa_consult_requests';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    list.push({
      code: state.consult.code,
      at: state.consult.at,
      name: state.consult.name,
      phone: state.consult.phone,
      message: state.consult.message || '',
      route: route.id,
      routeTitle: route.title,
      status: route.finalStatus,
      score: route.points ? route.points.v : null,
      need: route.points ? route.points.need : null,
      docsMissing: route.docMissing.length,
      profile: {
        age: state.age, education: state.education, field: state.field,
        exp: state.exp, german: state.german, english: state.english,
        goal: state.goal, salary: state.salary, savings: state.savings
      }
    });
    localStorage.setItem(key, JSON.stringify(list));
  } catch (err) { /* حافظه محلی در دسترس نیست */ }
}

/* ---------- ارسال واقعی درخواست ---------- */
async function sendToChannels(route) {
  const box = $('#delivery-status');
  if (!box || !state.consult) return;
  const text = buildConsultMessage(route);
  const payload = {
    name: state.consult.name,
    phone: state.consult.phone,
    code: state.consult.code,
    route: route.title,
    status: STATUS_META[route.finalStatus].t,
    score: route.points ? route.points.v : '',
    docsMissing: route.docMissing.length,
    message: text,
    _subject: `درخواست مشاوره ${state.consult.code} — ${state.consult.name}`,
    _template: 'table',
    _captcha: 'false'
  };
  const lines = [];

  // ایمیل — تحویل واقعی با FormSubmit (نیاز به یک‌بار تأیید صندوق)
  try {
    const res = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(BRAND.email), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    const ok = data.success === true || data.success === 'true';
    const needsActivation = /activat/i.test(data.message || '');
    lines.push(ok ? 'ایمیل: ارسال شد ✓' : needsActivation ? 'ایمیل: لینک تأیید به صندوق شما فرستاده شد — یک‌بار تأیید کنید' : 'ایمیل: ارسال خودکار ممکن نشد — از دکمه ایمیل استفاده کنید');
  } catch (e) {
    lines.push('ایمیل: ارسال خودکار ممکن نشد — از دکمه ایمیل استفاده کنید');
  }

  // واتساپ — ارسال خودکار با CallMeBot در صورت تنظیم شماره و کلید
  if (BRAND.whatsapp && BRAND.callmebotKey) {
    try {
      const digits = BRAND.whatsapp.replace(/\D/g, '');
      await fetch(`https://api.callmebot.com/whatsapp.php?phone=${digits}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(BRAND.callmebotKey)}`, { mode: 'no-cors' });
      lines.push('واتساپ: پیام ارسال شد ✓');
    } catch (e) {
      lines.push('واتساپ: ارسال خودکار ممکن نشد — از دکمه واتساپ استفاده کنید');
    }
  } else if (BRAND.whatsapp) {
    lines.push('واتساپ: دکمه ارسال آماده است');
  } else {
    lines.push('واتساپ: شماره‌ای تنظیم نشده است');
  }

  if (box) box.innerHTML = lines.map(l => `<span>${l}</span>`).join('');
}

function bindConsult(route) {
  const form = $('#consult-form');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const nameEl = $('#c-name');
      const phoneEl = $('#c-phone');
      const err = $('#consult-error');
      const name = (nameEl.value || '').trim();
      const phone = normalizePhone(phoneEl.value || '');
      const msgEl = $('#c-message');
      const note = msgEl ? (msgEl.value || '').trim().slice(0, 300) : '';
      const showErr = msg => { err.textContent = msg; err.classList.add('is-on'); };
      err.classList.remove('is-on');
      if (name.length < 3) return showErr('لطفاً نام و نام خانوادگی را کامل وارد کنید.');
      if (!/^\+?\d{10,15}$/.test(phone)) return showErr('شماره تماس معتبر نیست؛ نمونه: ۰۹۱۲۳۴۵۶۷۸۹ یا +۴۳۶۶۰…');

      state.consult = {
        name,
        phone,
        message: note,
        code: 'ASA-' + String(Date.now()).slice(-6),
        at: new Date().toISOString()
      };
      state.name = name;
      persistConsult(route);

      // ذخیره روی سرور تا در پنل مدیریت همه دستگاه‌ها دیده شود
      try {
        fetch('/api/requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: state.consult.code,
            name,
            phone,
            message: note,
            route: route.title,
            routeId: route.id,
            status: route.finalStatus,
            score: route.points ? route.points.v : null,
            need: route.points ? route.points.need : null,
            docsMissing: route.docMissing.length,
            profile: {
              age: state.age, education: state.education, field: state.field,
              exp: state.exp, german: state.german, english: state.english,
              goal: state.goal, salary: state.salary, savings: state.savings
            }
          })
        }).catch(() => {});
      } catch (e) { /* سرور در دسترس نیست؛ نسخه محلی ذخیره شد */ }

      // ارسال خودکار با نقطه اتصال سروری (توکن بات باید سمت سرور بماند، نه در مرورگر)
      if (BRAND.formEndpoint) {
        try {
          fetch(BRAND.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: state.consult.code,
              at: state.consult.at,
              name: state.consult.name,
              phone: state.consult.phone,
              route: route.title,
              status: route.finalStatus,
              score: route.points ? route.points.v : null,
              need: route.points ? route.points.need : null,
              docsMissing: route.docMissing.length,
              message: buildConsultMessage(route)
            })
          }).catch(() => {});
        } catch (e) { /* نقطه اتصال در دسترس نیست */ }
      }
      saveAssessment();
      renderStep6();
      sendToChannels(route);
      const receipt = $('#consult-receipt');
      if (receipt) receipt.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  const edit = $('#consult-edit');
  if (edit) edit.addEventListener('click', () => {
    state.consult = null;
    renderStep6();
  });

  const copyBtn = $('#consult-copy');
  if (copyBtn) copyBtn.addEventListener('click', async () => {
    const text = buildConsultMessage(route);
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = '✓ متن کپی شد';
    } catch (e) {
      window.prompt('متن درخواست را کپی کنید:', text);
    }
  });
}

/* ---------- پیام و کانال‌های تماس ---------- */
function buildConsultMessage(route) {
  const c = state.consult;
  return [
    `درخواست مشاوره — ${BRAND.fa}`,
    `نام: ${c.name}`,
    `شماره تماس: ${c.phone}`,
    `کد پیگیری: ${c.code}`,
    ...consultSummary(route).map(([k, v]) => `${k}: ${v}`),
    `سابقه کار: ${state.exp} سال | آلمانی: ${LV_LABEL[state.german]} | انگلیسی: ${LV_LABEL[state.english]}`,
    `مدرک: ${EDU_LABEL[state.education]} | حقوق پیشنهادی: ${state.salary} €`,
    ...(c.message ? [`توضیحات: ${c.message}`] : [])
  ].join('\n');
}

function contactChannels(route) {
  if (!state.consult) return [];
  const text = buildConsultMessage(route);
  const out = [];
  const wa = (BRAND.whatsapp || '').replace(/\D/g, '');
  if (wa) {
    out.push(`<a class="btn btn--gold btn--sm" href="https://wa.me/${wa}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${ic('chat')} ارسال در واتساپ</a>`);
  }
  if (BRAND.email) {
    out.push(`<a class="btn btn--ghost btn--sm" href="mailto:${BRAND.email}?subject=${encodeURIComponent('درخواست مشاوره ' + state.consult.code)}&body=${encodeURIComponent(text)}">${ic('doc')} ارسال با ایمیل</a>`);
  }
  const tgUser = (BRAND.telegram || '').replace(/^@/, '');
  const tgHref = tgUser
    ? `https://t.me/${tgUser}?text=${encodeURIComponent(text)}`
    : `https://t.me/share/url?url=${encodeURIComponent(location.origin + location.pathname)}&text=${encodeURIComponent(text)}`;
  out.push(`<a class="btn btn--ghost btn--sm" href="${tgHref}" target="_blank" rel="noopener">${ic('chat')} ارسال در تلگرام</a>`);
  if (BRAND.phone) {
    out.push(`<a class="btn btn--ghost btn--sm" href="tel:${BRAND.phone.replace(/\s/g, '')}">${ic('chat')} تماس تلفنی</a>`);
  }
  if (!out.length) {
    out.push(`<span class="consult__note">شماره یا ایمیل مشاوره هنوز تنظیم نشده است؛ متن درخواست را کپی کنید.</span>`);
  }
  return out;
}

/* ---------- گزارش یک‌صفحه‌ای (چاپ) ---------- */
function printSheet(route) {
  const s = state;
  const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date());
  const plan = buildPlan(route).flatMap(p => p.items).slice(0, 7);
  const scoreRows = route.points
    ? route.points.parts.map(p => `<tr><td>${p.k}</td><td>${p.v}</td><td>${num(p.p)} از ${num(p.max)}</td></tr>`).join('')
    : route.conds.map(c => `<tr><td>${c.t}</td><td colspan="2">${c.ok ? 'تأیید شده' : 'ناقص'}</td></tr>`).join('');
  const routesRows = buildRoutes().map(r => `<tr><td>${r.title}</td><td>${STATUS_META[r.finalStatus].t}</td><td>${r.points ? num(r.points.v) + ' از ' + num(r.points.max) : pct(r.readiness * 100) + '٪ آماده'}</td></tr>`).join('');
  const missing = route.docMissing.length
    ? route.docMissing.slice(0, 5).map(id => (DOCS.find(d => d.id === id) || {}).label).join('، ') + (route.docMissing.length > 5 ? ' و …' : '')
    : 'همه مدارک این مسیر تأیید شده است.';
  const risk = riskScore(route);

  return `<section class="print-sheet">
    <header class="ps-head">
      <div class="ps-brand">
        <span class="ps-logo"><img src="${BRAND.logo}" alt=""></span>
        <div><strong>${BRAND.fa}</strong><small>${BRAND.en} · گزارش ارزیابی یک‌صفحه‌ای</small></div>
      </div>
      <div class="ps-meta">${date}${state.consult ? `<br>کد پیگیری: ${state.consult.code}` : ''}</div>
    </header>
    <h1 class="ps-title">گزارش ارزیابی مهاجرت — ${esc(s.name || 'متقاضی گرامی')}</h1>
    <div class="ps-verdict">
      <span class="ps-pill ps-pill--${route.finalStatus}">${STATUS_META[route.finalStatus].t}</span>
      <b>${route.title}</b>
      <span>${route.basis}</span>
      ${route.points ? `<span class="ps-score">امتیاز ${num(route.points.v)} از ${num(route.points.max)} · حد نصاب ${num(route.points.need)}</span>` : `<span class="ps-score">بدون آزمون امتیاز</span>`}
    </div>
    <div class="ps-cols">
      <div class="ps-box">
        <h5>پروفایل متقاضی</h5>
        <ul class="ps-chips">
          <li>سن ${num(s.age)}</li><li>${EDU_LABEL[s.education]}</li><li>سابقه ${num(s.exp)} سال</li>
          <li>آلمانی ${LV_LABEL[s.german]}</li><li>انگلیسی ${LV_LABEL[s.english]}</li>
          <li>هدف: ${GOALS[s.goal].label}</li><li>حقوق ${money(s.salary)}</li>
          <li>پیشنهاد شغلی: ${s.jobOffer ? 'دارد' : 'ندارد'}</li>
        </ul>
      </div>
      <div class="ps-box">
        <h5>${route.points ? 'ریز امتیازها' : 'شرایط کلیدی'}</h5>
        <table class="ps-table">${scoreRows}</table>
      </div>
    </div>
    <div class="ps-cols">
      <div class="ps-box">
        <h5>برنامه اقدام پیشنهادی</h5>
        <ol class="ps-plan">${plan.map(t => `<li>${t}</li>`).join('')}</ol>
      </div>
      <div class="ps-box">
        <h5>وضعیت هشت مسیر</h5>
        <table class="ps-table">${routesRows}</table>
      </div>
    </div>
    <div class="ps-foot">
      <div><b>${num(route.docMissing.length)} مدرک تأییدنشده:</b> ${missing}</div>
      <div><b>ریسک پرونده:</b> ${risk.label} — ${num(route.conds.filter(c => !c.ok).length)} شرط برآورده‌نشده · ${num(route.docMissing.length)} مدرک تأییدنشده</div>
      ${(BRAND.phone || BRAND.email) ? `<div class="ps-contact">تماس مشاوره: ${BRAND.phone || ''}${BRAND.phone && BRAND.email ? ' · ' : ''}${BRAND.email || ''}</div>` : ''}
      <div class="ps-legal">این گزارش ارزیابی راهنما بر پایه قوانین ۲۰۲۶ است و جایگزین مشاوره حقوقی رسمی نیست؛ تصمیم نهایی با مقامات اتریشی (AMS/MA35) است.</div>
    </div>
  </section>`;
}

/* ---------- خروجی فایل ارزیابی ---------- */
const EXPORT_CSS = `
@page{size:A4;margin:10mm}
*{box-sizing:border-box}
body{margin:0;padding:22px;background:#FBF5E9;font-family:'Vazirmatn',Tahoma,'Segoe UI',sans-serif;color:#241A12;line-height:1.75}
.wrap{max-width:794px;margin:0 auto;background:#fff;border:1px solid #E7DAC2;border-radius:12px;padding:26px 30px;box-shadow:0 20px 40px -32px rgba(74,30,16,.5)}
.bar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.bar button{font-family:inherit;font-size:12px;font-weight:700;color:#fff;background:#8C0F1D;border:1px solid #C5A253;border-radius:99px;padding:8px 16px;cursor:pointer}
.bar span{font-size:11px;color:#77644F}
.ps-head{display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid #C5A253;padding-bottom:10px;margin-bottom:14px}
.ps-brand{display:flex;align-items:center;gap:10px}
.ps-logo{width:46px;height:46px;border-radius:50%;display:block;overflow:hidden;background:#fff;border:1px solid #E4CFA2;flex:0 0 auto}
.ps-logo img{width:100%;height:100%;object-fit:cover;display:block}
.ps-brand strong{display:block;font-size:15px;color:#6B0A15}
.ps-brand small{display:block;font-size:11.5px;color:#77644F}
.ps-meta{text-align:left;font-size:11.5px;color:#77644F}
.ps-title{font-size:21px;font-weight:800;color:#6B0A15;margin:0 0 10px}
.ps-verdict{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #E4CFA2;background:#FFFBF0;border-radius:8px;padding:10px 12px;margin-bottom:12px}
.ps-verdict b{font-size:15px;color:#6B0A15}
.ps-verdict span{font-size:12px;color:#55432F}
.ps-score{margin-inline-start:auto;font-weight:800;color:#8C0F1D;font-size:12.5px}
.ps-pill{font-size:11px;font-weight:800;padding:2px 9px;border-radius:20px}
.ps-pill--ok{background:#E9F6EE;color:#1F7A4D}
.ps-pill--warn{background:#FCF3DF;color:#A9740F}
.ps-pill--no{background:#FBEAEB;color:#A31220}
.ps-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.ps-box{border:1px solid #E7DAC2;border-radius:8px;padding:10px 12px}
.ps-box h5{margin:0 0 7px;font-size:12.5px;color:#8C0F1D}
.ps-box h5::before{content:"";display:inline-block;width:6px;height:6px;background:#C5A253;transform:rotate(45deg);margin-inline-end:6px}
.ps-chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:5px}
.ps-chips li{font-size:11.5px;background:#FBF2DF;border-radius:20px;padding:2px 9px;color:#4A3A2B}
.ps-table{width:100%;border-collapse:collapse;font-size:11.5px}
.ps-table td{padding:4px 5px;border-bottom:1px dashed #EADFC8}
.ps-table td:last-child{text-align:left;color:#8C0F1D;font-weight:700;white-space:nowrap}
.ps-plan{margin:0;padding-inline-start:18px;font-size:11.5px;display:grid;gap:2px}
.ps-plan li::marker{color:#C5A253}
.ps-foot{border-top:1px solid #E7DAC2;padding-top:9px;display:grid;gap:4px;font-size:11px;color:#77644F}
.ps-foot b{color:#6B0A15}
.ps-contact{color:#55432F}
.ps-legal{font-size:10px;line-height:1.6}
.print-sheet{display:block!important}
@media print{body{background:#fff;padding:0}.wrap{border:0;box-shadow:none;border-radius:0;padding:0;max-width:none}.bar{display:none}}
@media (max-width:640px){.ps-cols{grid-template-columns:1fr}}
`;

function assessmentExport(route) {
  const routes = buildRoutes();
  return {
    app: BRAND.en,
    brand: BRAND.fa,
    version: 1,
    generatedAt: new Date().toISOString(),
    trackingCode: state.consult ? state.consult.code : null,
    applicant: {
      name: state.name, age: state.age, marital: state.marital, children: state.children,
      education: state.education, field: state.field,
      experienceYears: state.exp, austriaExperienceYears: state.expAt,
      german: state.german, english: state.english,
      goal: state.goal, jobOffer: state.jobOffer, salary: state.salary, savings: state.savings
    },
    recommendation: {
      id: route.id, title: route.title, basis: route.basis, status: route.finalStatus,
      points: route.points ? { value: route.points.v, max: route.points.max, need: route.points.need } : null,
      readinessPercent: Math.round(route.readiness * 100),
      unmetConditions: route.conds.filter(c => !c.ok).map(c => c.t),
      documentsMissing: route.docMissing.map(id => (DOCS.find(d => d.id === id) || {}).label || id)
    },
    routes: routes.map(r => ({
      id: r.id, title: r.title, basis: r.basis, status: r.finalStatus,
      points: r.points ? r.points.v : null,
      need: r.points ? r.points.need : null,
      readinessPercent: Math.round(r.readiness * 100),
      missingDocs: r.docMissing.length
    })),
    documents: DOCS.map(d => ({ id: d.id, label: d.label, status: state.docs[d.id], required: route.docs.includes(d.id) })),
    actionPlan: buildPlan(route),
    consultRequest: state.consult ? Object.assign({}, state.consult) : null,
    disclaimer: 'این ارزیابی راهنما بر پایه قوانین ۲۰۲۶ است و جایگزین مشاوره حقوقی رسمی نیست؛ تصمیم نهایی با مقامات اتریشی است.'
  };
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportAssessmentJson(route) {
  const code = state.consult ? state.consult.code : String(Date.now()).slice(-8);
  downloadFile(`assessment-${code}.json`, JSON.stringify(assessmentExport(route), null, 2), 'application/json;charset=utf-8');
}

async function exportAssessmentHtml(route) {
  const sheet = document.querySelector('.print-sheet');
  if (!sheet) return;
  let body = sheet.outerHTML;
  try {
    const svg = await fetch(BRAND.logo).then(r => r.text());
    if (svg) body = body.split(BRAND.logo).join('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  } catch (e) { /* لوگو در دسترس نیست */ }
  const code = state.consult ? state.consult.code : String(Date.now()).slice(-8);
  const doc = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>گزارش ارزیابی — ${esc(state.name || 'متقاضی')}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${EXPORT_CSS}</style>
</head>
<body>
<div class="wrap">
  <div class="bar"><span>پرونده ${code} · ${BRAND.fa}</span><button onclick="window.print()">چاپ / ذخیره PDF</button></div>
  ${body}
</div>
</body>
</html>`;
  downloadFile(`assessment-${code}.html`, doc, 'text/html;charset=utf-8');
}

/* ---------- برنامه اقدام ---------- */
function buildPlan(route) {
  const s = state;
  const urgent = [], short = [], mid = [];
  const docLabel = id => (DOCS.find(d => d.id === id) || {}).label || id;

  route.docs.forEach(id => {
    const st = state.docs[id];
    if (st === 'yes') return;
    const text = `تأمین، ترجمه رسمی و آماده‌سازی: ${docLabel(id)}`;
    (st === 'no' ? urgent : short).push(text);
  });

  route.conds.filter(c => !c.ok).forEach(c => {
    if (c.fix) short.push(c.fix);
  });

  if (route.points && route.pointsGap > 0) {
    mid.push(`کسب ${num(route.pointsGap)} امتیاز دیگر برای رسیدن به حد نصاب ${num(route.points.need)}`);
    if (LV[s.german] < 3) mid.push('ارتقای آلمانی به B1 (۱۵ امتیاز در آنکس B و C، ۱۰ امتیاز در آنکس A)');
    if (LV[s.english] < 3) mid.push('ارتقای انگلیسی به B1 (۱۰ امتیاز در مسیرهای کاری)');
    if (Number(s.exp) < 6) mid.push('افزودن سابقه کار مستند (هر سال ۲ امتیاز)');
  }

  if (route.id === 'blue') mid.push(`مذاکره برای درج حقوق سالانه حداقل ${money(BLUE_SALARY_YEAR)} در قرارداد`);
  if (['rwr-a', 'rwr-b', 'rwr-c'].includes(route.id)) mid.push('هماهنگی با کارفرما برای اعلام آگهی به AMS و تأییدیه بازار کار');
  if (route.id === 'study') mid.push('آماده‌سازی انگیزه‌نامه، ریزنمرات و مدارک تمکن برای سفارت');
  if (route.id === 'family') mid.push('آماده‌سازی مدارک نسبت خانوادگی و اثبات مسکن کافی');
  if (route.id === 'founder') mid.push('ارزیابی بیزنس‌پلن توسط مشاور رسمی و تثبیت سرمایه در حساب اتریش');
  if (route.id === 'seeker') mid.push('آماده‌سازی رزومه اروپایی و برنامه جست‌وجوی کار شش‌ماهه');

  mid.push('رزرو وقت سفارت و بررسی فهرست مدارک رسمی همان سفارت');
  mid.push('کنترل اعتبار پاسپورت و هماهنگی زمان‌بندی اقامت');

  const dedupe = arr => [...new Set(arr)];
  const m = dedupe(mid);
  const u = dedupe(urgent), sh = dedupe(short);
  const firstStep = u.length ? u.slice(0, 3) : sh.slice(0, 2);
  const nextStep = sh.filter(t => !firstStep.includes(t)).slice(0, 5);
  const fixes = route.conds.filter(c => !c.ok && c.fix).map(c => c.fix).slice(0, 4);
  const phases = [];
  phases.push({
    title: 'فوری — ۰ تا ۱ ماه',
    items: firstStep.length ? firstStep : ['اعتبار پاسپورت و مدارک هویتی را کنترل کنید و رزرو وقت سفارت را بررسی کنید.']
  });
  phases.push({
    title: 'کوتاه‌مدت — ۱ تا ۳ ماه',
    items: nextStep.length ? nextStep : (fixes.length ? fixes : ['همه مدارک تأیید شده‌اند؛ تشکیل پرونده و ارسال درخواست رسمی را آغاز کنید.'])
  });
  phases.push({ title: 'میان‌مدت — ۳ تا ۶ ماه', items: m.slice(0, 5) });
  return phases;
}

/* ---------- ناوبری ---------- */
const STEP_LABELS = ['پروفایل', 'هدف', 'قوانین', 'مدارک', 'تصمیم', 'گزارش'];
let currentStep = 1;

function renderStepper() {
  const box = $('#stepper');
  if (!box) return;
  box.innerHTML = STEP_LABELS.map((label, i) => {
    const n = i + 1;
    const cls = n === currentStep ? 'is-current' : n < currentStep ? 'is-done' : '';
    return `<button type="button" class="stepper__item ${cls}" data-step="${n}"><b>${num(n)}</b><span>${label}</span></button>`;
  }).join('');
  $$('.stepper__item', box).forEach(btn => btn.addEventListener('click', () => {
    const n = Number(btn.dataset.step);
    if (n <= currentStep || validateStep(currentStep)) goStep(n);
  }));
}

function renderStep(n) {
  if (n === 2) renderGoals();
  if (n === 3) renderStep3();
  if (n === 4) renderStep4();
  if (n === 5) renderStep5();
  if (n === 6) renderStep6();
}

function goStep(n, scrollToWizard = true) {
  currentStep = Math.min(6, Math.max(1, n));
  $$('.step').forEach(sec => sec.classList.toggle('is-active', Number(sec.dataset.step) === currentStep));
  renderStep(currentStep);
  renderStepper();
  const bar = $('#wiz-bar');
  if (bar) bar.style.width = Math.round((currentStep / 6) * 100) + '%';
  const prev = $('#btn-prev'), next = $('#btn-next');
  if (prev) prev.disabled = currentStep === 1;
  if (next) next.textContent = currentStep === 6 ? 'چاپ گزارش' : 'مرحله بعد';
  const anchor = $('#wizard');
  if (scrollToWizard && anchor) window.scrollTo({ top: anchor.offsetTop - 70, behavior: 'smooth' });
  saveAssessment();
}

function validateStep(n) {
  if (n !== 1) return true;
  const age = Number(state.age);
  const err = $('#step1-error');
  const valid = age >= 18 && age <= 70;
  if (err) err.classList.toggle('is-on', !valid);
  if (!valid) $('#f-age') && $('#f-age').focus();
  return valid;
}

/* ---------- راه‌اندازی ---------- */
function init() {
  hydrateIcons();
  bindFields();
  renderGoals();
  renderStepper();
  applyBrand();
  renderFooterContact();

  $('#btn-next').addEventListener('click', () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < 6) goStep(currentStep + 1);
    else window.print();
  });
  $('#btn-prev').addEventListener('click', () => { if (currentStep > 1) goStep(currentStep - 1); });

  const saveBtn = $('#btn-save');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      snapshotAssessment();
      renderSavedList();
      const original = saveBtn.innerHTML;
      saveBtn.innerHTML = '✓ ذخیره شد';
      saveBtn.disabled = true;
      setTimeout(() => { saveBtn.innerHTML = original; saveBtn.disabled = false; }, 1800);
    });
  }
  renderSavedList();

  const saved = readSaved();
  if (saved) {
    Object.assign(state, saved.state);
    state.docs = state.docs || {};
    DOCS.forEach(d => { if (!state.docs[d.id]) state.docs[d.id] = 'pending'; });
    syncFormFromState();
    renderGoals();
    renderRestoreBanner(saved);
  }

  goStep(1, false);
  saveReady = true;
}

document.addEventListener('DOMContentLoaded', init);
