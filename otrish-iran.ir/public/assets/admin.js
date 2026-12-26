/* ==========================================
   پنل مدیریت سروری — ورود مدیر و درخواست‌ها
   ========================================== */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const faDigit = v => String(v).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const num = v => faDigit(Number(v).toLocaleString('en-US'));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STATUS_LABEL = { ok: 'واجد شرایط', warn: 'نیازمند تکمیل', no: 'فاقد شرایط' };
const FOLLOW_LABEL = { new: 'جدید', progress: 'در حال پیگیری', done: 'پاسخ داده شد' };
const EDU_LABEL = { phd: 'دکتری', master: 'کارشناسی ارشد', bachelor: 'کارشناسی', diploma: 'دیپلم', vocational: 'فنی‌وحرفه‌ای', none: 'بدون مدرک' };
const GOAL_LABEL = { work: 'کار', study: 'تحصیل', family: 'الحاق خانواده', business: 'کارآفرینی', other: 'سایر' };

/* ---------- برچسب و گروه‌بندی پاسخ‌های کامل فرم ارزیابی ---------- */
const DETAIL_LABELS = {
  education: { diploma: 'دیپلم', vocational: 'کاردانی / فنی‌وحرفه‌ای', bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکترا', none: 'بدون مدرک دانشگاهی' },
  marital: { single: 'مجرد', married: 'متأهل', registered: 'هم‌باشی ثبت‌شده', divorced: 'جدا شده' },
  children: { '0': 'بدون فرزند', '1': '۱ فرزند', '2': '۲ فرزند', '3': '۳ فرزند', '4': '۴ فرزند یا بیشتر' },
  experience: { '0': 'بدون سابقه', '1': 'کمتر از ۲ سال', '3': '۲ تا ۵ سال', '7': '۵ تا ۱۰ سال', '12': 'بیش از ۱۰ سال' },
  insuredYears: { none: 'سابقهٔ بیمه‌ای ندارم', '1': 'کمتر از ۱ سال', '3': '۱ تا ۳ سال', '5': '۳ تا ۵ سال', '7': 'بیشتر از ۵ سال' },
  german: { none: 'بدون آلمانی', A1: 'A1 — مقدماتی', A2: 'A2 — پایه', B1: 'B1 — متوسط', B2: 'B2 — متوسط بالا', C1: 'C1 و بالاتر' },
  english: { none: 'مبتدی', A2: 'A2', B1: 'B1 — متوسط', B2: 'B2', C1: 'C1 و بالاتر', test: 'آیلتس / تافل' },
  jobOffer: { no: 'ندارم', progress: 'در حال مذاکره', yes: 'قرارداد دارم' },
  funds: { '1': 'کمتر از ۵٬۰۰۰ یورو', '2': '۵٬۰۰۰ تا ۱۵٬۰۰۰ یورو', '3': '۱۵٬۰۰۰ تا ۳۰٬۰۰۰ یورو', '4': 'بیش از ۳۰٬۰۰۰ یورو' },
  workRoute: { unsure: 'هنوز مشخص نیست', rwr: 'RWR Card', bluecard: 'بلوکارت', jobsearch: 'ویزای جست‌وجوی کار', shortage: 'مشاغل کمبود' },
  investmentRoute: { unsure: 'هنوز مشخص نیست', startup: 'استارتاپ / خوداشتغالی', gmbh: 'ثبت شرکت GmbH', privatier: 'استقلال مالی (Privatier)' },
  priorApplication: { no: 'اقدام نکرده‌ام', yes: 'اقدام کرده‌ام', rejected: 'اقدام کرده‌ام و رد شده‌ام' },
  rwrCheck: { no: 'بررسی نکرده‌ام', yes: 'بله، امتیاز کافی دارم', low: 'بله، کمبود دارم' },
  shortage: { unknown: 'نمی‌دانم', yes: 'بله', no: 'خیر' },
  recognition: { no: 'انجام نداده‌ام', progress: 'در جریان است', yes: 'انجام شده', unknown: 'نمی‌دانم لازم است یا نه' },
  certificate: { no: 'ندارم', progress: 'در حال آماده‌سازی', yes: 'دارم' },
  admission: { no: 'ندارم', progress: 'در حال اقدام', yes: 'دارم' },
  gap: { '0': 'بدون گپ', '2': '۱ تا ۳ سال', '5': '۳ تا ۷ سال', '8': 'بیش از ۷ سال' },
  businessPlan: { no: 'ندارم', draft: 'در دست تهیه', yes: 'آماده دارم' },
  company: { no: 'ندارم', iran: 'فقط در ایران', abroad: 'در کشور دیگری ثبت شده' },
  management: { no: 'ندارم', yes: 'دارم' },
  mvp: { no: 'ندارم', progress: 'در حال توسعه', yes: 'دارم' },
  accelerator: { no: 'ندارم', progress: 'در حال اقدام', yes: 'دارم' },
  directorInAustria: { no: 'ندارم', progress: 'در حال جست‌وجو', yes: 'دارم' },
  legalAdvisor: { yes: 'بله', no: 'خیر', later: 'بعداً تصمیم می‌گیرم' },
  sponsorStatus: { unknown: 'نمی‌دانم', temp: 'اقامت موقت', pr: 'اقامت دائم', citizen: 'تابعیت اتریش', bluecard: 'بلوکارت / RWR' },
  housing: { no: 'هنوز نداریم', progress: 'در حال جست‌وجو', yes: 'آماده است' },
  marriageDocs: { yes: 'دارم و ترجمهٔ رسمی هم دارم', partial: 'دارم، ترجمه ندارم', no: 'ندارم' },
  portfolio: { no: 'ندارم', basic: 'نمونه‌های پراکنده', strong: 'پورتفولیوی حرفه‌ای' },
  culturalContract: { no: 'ندارم', progress: 'در حال مذاکره', yes: 'دارم' },
  austriaHistory: { no: 'ندارم', yes: 'دارم' },
  cash: { '1': 'کمتر از ۵٬۰۰۰ یورو', '2': '۵٬۰۰۰ تا ۲۰٬۰۰۰ یورو', '3': '۲۰٬۰۰۰ تا ۵۰٬۰۰۰ یورو', '4': 'بیشتر از ۵۰٬۰۰۰ یورو' },
  healthInsurance: { yes: 'بله، بیمهٔ معتبر دارم', progress: 'در حال تهیه', no: 'ندارم' },
  rentalContract: { no: 'ندارم', progress: 'در حال جست‌وجو', yes: 'دارم' },
  criminalRecord: { no: 'ندارم', yes: 'دارم (توضیح می‌دهم)' },
  passiveIncome: { none: 'ندارم' },
  lifeAbroad: { no: 'ندارم', yes: 'دارم' }
};
const DETAIL_MONEY = new Set(['salary', 'capital', 'netIncome', 'sponsorIncome']);
const DETAIL_NUM = new Set(['gpa']);
const DETAIL_BOOL = new Set(['spouseJoins', 'newsletter']);
const DETAIL_GROUPS = [
  { t: 'مشخصات فردی', f: [
    ['جنسیت', 'gender'], ['ملیت', 'nationality'], ['کشور محل سکونت', 'residence'],
    ['شهر / ایالت', 'city'], ['سال تولد', 'birthYear'], ['وضعیت تأهل', 'marital'],
    ['فرزندان همراه', 'children'], ['همسر همراه', 'spouseJoins'], ['تلفن ثابت', 'landline'],
    ['ایمیل', 'email'], ['روش تماس', 'contactMethod'], ['بهترین زمان تماس', 'contactTime']
  ] },
  { t: 'مسیر و زمان‌بندی', f: [
    ['مسیر کاری', 'workRoute'], ['مسیر سرمایه‌گذاری', 'investmentRoute'],
    ['اقدام قبلی', 'priorApplication'], ['زمان‌بندی مهاجرت', 'timeline'],
    ['سابقهٔ اتریش / شنگن', 'austriaHistory'], ['توضیح سابقه', 'austriaHistoryNote'],
    ['هدف اقامت', 'residenceGoal']
  ] },
  { t: 'تحصیل', f: [
    ['بالاترین مدرک', 'education'], ['رشتهٔ تحصیلی', 'studyField'], ['دانشگاه', 'university'],
    ['ارزیابی مدرک', 'recognition'], ['مقطع هدف', 'studyLevel'], ['دانشگاه هدف', 'targetUniversity'],
    ['معدل', 'gpa'], ['قصد پس از تحصیل', 'afterStudy'], ['پذیرش', 'admission'],
    ['وقفهٔ تحصیلی', 'gap'], ['مدرک زبان', 'certificate'], ['جزئیات مدرک زبان', 'certificateName']
  ] },
  { t: 'کار و زبان', f: [
    ['عنوان شغلی', 'job'], ['سابقهٔ کار', 'experience'], ['سابقهٔ بیمه', 'insuredYears'],
    ['گواهینامه / مدرک فنی', 'license'], ['زبان آلمانی', 'german'], ['زبان انگلیسی', 'english'],
    ['Job Offer', 'jobOffer'], ['حقوق پیشنهادی', 'salary'], ['بررسی RWR', 'rwrCheck'],
    ['مشاغل کمبود', 'shortage']
  ] },
  { t: 'سرمایه و کسب‌وکار', f: [
    ['سرمایهٔ اولیه', 'capital'], ['تمکن مالی', 'funds'], ['منبع درآمد', 'income'],
    ['طرح کسب‌وکار', 'businessPlan'], ['شرکت', 'company'], ['حوزهٔ کاری', 'businessField'],
    ['سابقهٔ مدیریت', 'management'], ['MVP', 'mvp'], ['شتاب‌دهنده', 'accelerator'],
    ['بازار هدف', 'targetMarket'], ['نام شرکت', 'companyName'], ['پرسنل', 'staff'],
    ['مدیر مقیم اتریش', 'directorInAustria'], ['مشاور حقوقی', 'legalAdvisor']
  ] },
  { t: 'خانواده', f: [
    ['نسبت', 'relation'], ['وضعیت اقامت حامی', 'sponsorStatus'], ['درآمد حامی', 'sponsorIncome'],
    ['مسکن', 'housing'], ['اسناد ازدواج / فرزند', 'marriageDocs']
  ] },
  { t: 'مالی و سوابق', f: [
    ['درآمد خالص ماهانه', 'netIncome'], ['درآمد غیرفعال', 'passiveIncome'], ['نقد در بانک', 'cash'],
    ['منشأ سرمایه', 'capitalSource'], ['بیمهٔ سلامت', 'healthInsurance'], ['اجاره‌نامه', 'rentalContract'],
    ['سوءپیشینه', 'criminalRecord'], ['آشنایی مالیاتی', 'taxKnowledge'],
    ['اقامت در کشور دیگر', 'otherResidence'], ['ریجکت شنگن', 'schengenRejection'],
    ['تجربهٔ زندگی خارج', 'lifeAbroad']
  ] },
  { t: 'دربارهٔ متقاضی', f: [
    ['نقاط قوت', 'strengths'], ['چرا اتریش', 'whyAustria'], ['از کجا آشنا شد', 'howHeard'],
    ['نوع جلسه', 'meetingType'], ['پورتفولیو هنری', 'portfolio'],
    ['قرارداد فرهنگی', 'culturalContract'], ['خبرنامه', 'newsletter']
  ] }
];

function detailBirth(p) {
  const y = String(p.birthYear || '');
  if (!/^\d{4}$/.test(y)) return '';
  const age = new Date().getFullYear() - Number(y);
  return `${faDigit(y)} (${num(age)} سال)`;
}

function detailValue(p, key) {
  const raw = p[key];
  if (raw === '' || raw == null) return '';
  if (DETAIL_BOOL.has(key)) return raw === '1' || raw === 1 || raw === true ? 'بله' : '';
  if (DETAIL_MONEY.has(key)) return Number.isFinite(Number(raw)) ? num(raw) + ' €' : String(raw);
  if (DETAIL_NUM.has(key)) return Number.isFinite(Number(raw)) ? num(raw) : String(raw);
  const map = DETAIL_LABELS[key];
  if (map && map[String(raw)] != null) return map[String(raw)];
  return String(raw);
}

function detailSection(profile) {
  const p = profile && typeof profile === 'object' ? profile : {};
  if (!Object.keys(p).length) return '';
  const cards = DETAIL_GROUPS.map((group) => {
    const rows = group.f.map(([label, key]) => {
      const value = key === 'birthYear' ? detailBirth(p) : detailValue(p, key);
      return value ? `<div class="drow"><dt>${label}</dt><dd dir="auto">${esc(value)}</dd></div>` : '';
    }).filter(Boolean).join('');
    return rows ? `<section class="dcard"><h5>${group.t}</h5><dl>${rows}</dl></section>` : '';
  }).filter(Boolean).join('');
  if (!cards) return '';
  return `<div class="dall"><b class="dall__t">${svg('doc')} همهٔ پاسخ‌های فرم ارزیابی</b><div class="dgrid">${cards}</div></div>`;
}

const ICONS = {
  chat: '<path d="M4 5.2h16v10.6H9.4L4 19.4V5.2Z"/><path d="M8.2 9.2h7.6M8.2 12.4h4.6"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 2"/>',
  doc: '<path d="M6.4 3h7.4l4 4v14H6.4V3Z"/><path d="M13.6 3v4h4M9.4 12h5.2M9.4 15.8h5.2"/>',
  chart: '<path d="M4 20V10M10 20V4.6M16 20v-6.4M22 20H2"/>',
  info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 10.6v5M12 8.2v.2"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  link: '<path d="M10 14a4.4 4.4 0 0 0 6.2 0l2.4-2.4a4.4 4.4 0 0 0-6.2-6.2l-1.2 1.2"/><path d="M14 10a4.4 4.4 0 0 0-6.2 0L5.4 12.4a4.4 4.4 0 0 0 6.2 6.2l1.2-1.2"/>',
  cap: '<path d="M3 9.5 12 5l9 4.5-9 4.5Z"/><path d="M7 12v3.8c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2V12"/>',
  note: '<path d="M5 4.4h14v15.2H5V4.4Z"/><path d="M8.4 9h7.2M8.4 12.6h7.2M8.4 16.2h4"/>',
  bell: '<path d="M18 15.4V10a6 6 0 1 0-12 0v5.4L4.4 18h15.2L18 15.4Z"/><path d="M10 21h4"/>'
};

function svg(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.doc}</svg>`;
}

const state = { rows: [], afterRows: [], needRows: [], messageRows: [], query: '', followFilter: '', routeFilter: '', scoreFilter: '', sort: 'new', view: 'assessment', authed: false, timer: null };
const answerCache = new Map();

/* متن قابل جست‌وجوی همهٔ پاسخ‌های فرم (مقدار + برچسب فارسی گزینه) */
function answerText(row) {
  const key = row.id;
  if (answerCache.has(key)) return answerCache.get(key);
  const p = row.profile && typeof row.profile === 'object' ? row.profile : {};
  const parts = [];
  Object.keys(p).forEach((field) => {
    const value = p[field];
    if (value === '' || value == null) return;
    const text = String(value);
    const map = DETAIL_LABELS[field];
    parts.push(map && map[text] != null ? text + ' ' + map[text] : text);
  });
  const text = parts.join(' ').toLowerCase();
  answerCache.set(key, text);
  return text;
}

/* ---------- مرتب‌سازی فهرست ---------- */
function sortRows(list) {
  const rows = list.slice();
  if (state.sort === 'score') {
    rows.sort((a, b) => {
      const sa = Number.isFinite(Number(a.score)) && a.score != null ? Number(a.score) : -1;
      const sb = Number.isFinite(Number(b.score)) && b.score != null ? Number(b.score) : -1;
      return sb - sa || b.createdAt - a.createdAt;
    });
    return rows;
  }
  if (state.sort === 'route') {
    rows.sort((a, b) => String(a.routeTitle || '').localeCompare(String(b.routeTitle || ''), 'fa') || b.createdAt - a.createdAt);
    return rows;
  }
  rows.sort((a, b) => b.createdAt - a.createdAt);
  return rows;
}

/* ---------- ارتباط با سرور ---------- */
async function api(path, options = {}) {
  try {
    const res = await fetch(path, { credentials: 'same-origin', ...options });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: {} };
  }
}

function showView(which) {
  $('#loading-view').hidden = which !== 'loading';
  $('#login-view').hidden = which !== 'login';
  $('#panel-view').hidden = which !== 'panel';
  $('#top-actions').hidden = which !== 'panel';
}

function showMfaField() {
  const field = $('#login-code-field');
  if (!field) return;
  field.hidden = false;
  const input = $('#login-code');
  if (input) { input.focus(); input.value = input.value.replace(/\D/g, ''); }
}

function loginError(message) {
  const box = $('#login-error');
  if (!box) return;
  box.textContent = message || '';
  box.classList.toggle('is-on', !!message);
}

/* ---------- ورود و خروج ---------- */
async function handleLogin(event) {
  event.preventDefault();
  const user = $('#login-user').value.trim();
  const pass = $('#login-pass').value;
  const btn = $('#login-btn');
  loginError('');
  if (!user || !pass) { loginError('نام کاربری و رمز عبور را وارد کنید.'); return; }

  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = 'در حال ورود…';
  const codeInput = $('#login-code');
  const payload = { user, pass };
  const code = codeInput ? codeInput.value.replace(/\D/g, '') : '';
  if (code) payload.code = code;
  const { status, data } = await api('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  btn.disabled = false;
  btn.textContent = original;

  /* احراز هویت دو مرحله‌ای: اگر سرور کد بخواهد، همان فرم را کامل می‌کنیم. */
  if (status === 401 && data && data.error === 'mfa_required') {
    showMfaField();
    loginError('رمز درست است. حالا کد ۶ رقمی برنامهٔ احراز هویت را وارد کنید.');
    return;
  }
  if (status === 401 && data && data.error === 'bad_code') {
    showMfaField();
    loginError('کد تأیید درست نیست یا منقضی شده؛ کد تازهٔ برنامه را وارد کنید.');
    return;
  }

  if (status === 200) {
    state.authed = true;
    $('#login-pass').value = '';
    showView('panel');
    await loadRequests();
    startTimer();
    return;
  }
  if (status === 429) return loginError('تلاش‌های ناموفق زیاد بوده است؛ ۱۵ دقیقه بعد دوباره امتحان کنید.');
  if (status === 500) return loginError('سرور هنوز تنظیم نشده است (رمز مدیر تعیین نشده).');
  if (status === 0) return loginError('ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید.');
  loginError('نام کاربری یا رمز عبور درست نیست.');
}

async function handleLogout() {
  await api('/api/logout', { method: 'POST' });
  state.authed = false;
  state.rows = [];
  stopTimer();
  showView('login');
  loginError('');
}

async function handleLogoutAll() {
  if (!confirm('همهٔ نشست‌ها در همهٔ دستگاه‌ها بسته شود؟')) return;
  const { status } = await api('/api/admin/logout-all', { method: 'POST' });
  if (status !== 200) return alert('بستن نشست‌ها ممکن نشد؛ دوباره تلاش کنید.');
  state.authed = false;
  state.rows = [];
  stopTimer();
  showView('login');
  loginError('همهٔ دستگاه‌ها خارج شدند. دوباره وارد شوید.');
}

async function loadLoginLog() {
  const box = $('#login-log-body');
  if (!box) return;
  box.textContent = 'در حال بارگذاری…';
  const { status, data } = await api('/api/admin/login-log');
  if (status !== 200 || !data || !Array.isArray(data.items)) {
    box.textContent = 'لاگ خوانده نشد.';
    return;
  }
  if (!data.items.length) { box.textContent = 'هنوز ورودی ثبت نشده است.'; return; }
  const label = { success: 'موفق', bad_credentials: 'رمز غلط', bad_mfa: 'کد غلط', logout_all: 'خروج همه' };
  box.innerHTML = '<table class="admin-log__table"><thead><tr><th>زمان</th><th>نتیجه</th><th>کاربر</th><th>نشانی</th></tr></thead><tbody>' +
    data.items.map((r) => '<tr><td>' + esc(String(r.at || '').slice(0, 16).replace('T', ' ')) +
      '</td><td>' + esc(label[r.kind] || r.kind) + '</td><td dir="ltr">' + esc(r.user || '—') +
      '</td><td dir="ltr">' + esc(r.ip || '—') + '</td></tr>').join('') + '</tbody></table>';
}

/* ---------- بارگذاری ---------- */
async function loadRequests(silent) {
  const [primary, after, needs, messages] = await Promise.all([
    api('/api/admin/requests'),
    api('/api/admin/after-arrival'),
    api('/api/admin/needs'),
    api('/api/admin/contact-messages')
  ]);
  if (primary.status === 401 || after.status === 401 || needs.status === 401 || messages.status === 401) {
    state.authed = false;
    stopTimer();
    showView('login');
    loginError('نشست شما منقضی شده است؛ دوباره وارد شوید.');
    return;
  }
  if (primary.status !== 200 || after.status !== 200) {
    if (!silent) alert('دریافت درخواست‌ها از سرور ممکن نشد؛ دوباره تلاش کنید.');
    return;
  }
  state.rows = Array.isArray(primary.data.requests) ? primary.data.requests : [];
  answerCache.clear();
  state.afterRows = Array.isArray(after.data.requests) ? after.data.requests : [];
  state.needRows = Array.isArray(needs.data.requests) ? needs.data.requests : [];
  state.messageRows = Array.isArray(messages.data.requests) ? messages.data.requests : [];
  renderAll();
}

function startTimer() {
  stopTimer();
  state.timer = setInterval(() => {
    if (!document.hidden && state.authed) loadRequests(true);
  }, 60000);
}
function stopTimer() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

/* ---------- کمکی ---------- */
function byId(id) {
  return state.rows.find(r => Number(r.id) === Number(id)) || null;
}
function afterByCode(code) {
  return state.afterRows.find(r => r.code === code) || null;
}
function needsByCode(code) {
  return state.needRows.find(r => r.code === code) || null;
}
function fmtDate(at) {
  try { return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at)); }
  catch (e) { return ''; }
}
function pill(status) {
  const key = STATUS_LABEL[status] ? status : 'muted';
  return `<span class="pill pill--${key}">${STATUS_LABEL[status] || 'نامشخص'}</span>`;
}
function followChip(follow) {
  const f = FOLLOW_LABEL[follow] ? follow : 'new';
  return `<span class="follow follow--${f}">${FOLLOW_LABEL[f]}</span>`;
}
function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  else if (/^09\d{9}$/.test(d)) d = '98' + d.slice(1);
  return d.length >= 10 ? d : '';
}
function trackUrl(code) {
  try { return new URL('/assessment/track.html' + (code ? '?code=' + encodeURIComponent(code) : ''), location.origin).href; }
  catch (e) { return ''; }
}

function waLink(req) {
  const number = waNumber(req.phone);
  if (!number) return '';
  const name = req.name ? req.name + ' عزیز' : 'سلام';
  const lines = [
    `سلام ${name}،`,
    `درخواست شما در «اتریش‌نشین»${req.code ? ' با کد ' + req.code : ''} ثبت شد.`,
    req.routeTitle ? `درباره مسیر «${req.routeTitle}» در خدمت هستم.` : 'برای هماهنگی مشاوره در خدمت هستم.',
    req.code ? `وضعیت درخواست را از این نشانی ببینید: ${trackUrl(req.code)}` : '',
    'لطفاً همین‌جا پیام بدهید تا وقت مشاوره را هماهنگ کنیم.'
  ].filter(Boolean);
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/* ---------- آمار ---------- */
function renderStats() {
  const isAfter = state.view === 'after';
  const isNeeds = state.view === 'needs';
  const isMessages = state.view === 'messages';
  const rows = isMessages ? state.messageRows : isNeeds ? state.needRows : isAfter ? state.afterRows : state.rows;
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const todayCount = rows.filter(r => new Date(r.createdAt) >= startToday).length;
  const pending = rows.filter(r => r.follow !== 'done').length;
  const done = rows.filter(r => r.follow === 'done').length;
  const scores = rows.filter(r => r.score != null).map(r => Number(r.score));
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  const items = isMessages ? [
    { label: 'پیام ارتباط با ما', value: num(rows.length), icon: 'chat' },
    { label: 'در انتظار پاسخ', value: num(pending), icon: 'bell' },
    { label: 'پیام امروز', value: num(todayCount), icon: 'clock' },
    { label: 'پاسخ داده شده', value: num(done), icon: 'chart' }
  ] : isNeeds ? [
    { label: 'کسب‌وکار ثبت‌شده', value: num(rows.length), icon: 'chat' },
    { label: 'در انتظار بررسی', value: num(pending), icon: 'bell' },
    { label: 'ثبت‌شده امروز', value: num(todayCount), icon: 'clock' },
    { label: 'بررسی‌شده', value: num(done), icon: 'chart' }
  ] : isAfter ? [
    { label: 'درخواست خدمات پس از ورود', value: num(rows.length), icon: 'chat' },
    { label: 'در انتظار پاسخ', value: num(pending), icon: 'bell' },
    { label: 'درخواست امروز', value: num(todayCount), icon: 'clock' },
    { label: 'پاسخ داده شده', value: num(done), icon: 'chart' }
  ] : [
    { label: 'درخواست مشاوره', value: num(rows.length), icon: 'chat' },
    { label: 'در انتظار پاسخ', value: num(pending), icon: 'bell' },
    { label: 'درخواست امروز', value: num(todayCount), icon: 'clock' },
    { label: 'میانگین امتیاز', value: avg == null ? '—' : num(avg), icon: 'chart' }
  ];
  $('#stats').innerHTML = items.map(i => `<div class="stat"><span class="stat__ic">${svg(i.icon)}</span><div><b>${i.value}</b><small>${i.label}</small></div></div>`).join('');
}

/* ---------- نمودار توزیع مسیرها ---------- */
function renderInsights() {
  const box = $('#insights');
  if (!box) return;
  const isAfter = state.view === 'after';
  const isNeeds = state.view === 'needs';
  const isMessages = state.view === 'messages';
  const rows = isMessages ? state.messageRows : isNeeds ? state.needRows : isAfter ? state.afterRows : state.rows;
  if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const total = rows.length;
  const done = rows.filter(r => r.follow === 'done').length;
  const groups = {};
  rows.forEach(r => {
    const k = isMessages ? (r.topic || 'نامشخص') : isNeeds ? (r.category || 'نامشخص') : isAfter ? (r.service || 'نامشخص') : (r.routeTitle || 'نامشخص');
    groups[k] = (groups[k] || 0) + 1;
  });
  const top = Object.keys(groups).map(k => [k, groups[k]]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = Math.max.apply(null, top.map(t => t[1]).concat([1]));
  box.innerHTML = `
    <div class="ins-head">
      <b>${svg('chart')} ${isMessages ? 'توزیع موضوع پیام‌ها' : isNeeds ? 'توزیع دسته‌بندی کسب‌وکارها' : isAfter ? 'توزیع نوع خدمات' : 'توزیع مسیرها'} و پیشرفت پیگیری</b>
      <span>${num(done)} از ${num(total)} درخواست پاسخ داده شده · ${faDigit(Math.round(done / total * 100))}٪</span>
    </div>
    <div class="ins-bars">
      ${top.map(([t, c]) => `<div class="ins-bar"><span class="ins-bar__label" title="${esc(t)}">${esc(t)}</span><span class="ins-bar__track"><i style="width:${Math.round(c / max * 100)}%"></i></span><span class="ins-bar__val">${num(c)}</span></div>`).join('')}
    </div>`;
}

/* ---------- فیلتر ---------- */
function matchQuery(row) {
  if (!state.query) return true;
  const q = state.query.trim().toLowerCase();
  const basic = [row.name, row.business, row.category, row.address, row.website, row.email, row.phone, row.code, row.routeTitle, row.topic, row.message, row.note, row.city, row.service, row.source]
    .filter(Boolean).some(v => String(v).toLowerCase().includes(q));
  return basic || answerText(row).includes(q);
}
function matchRoute(row) {
  if (!state.routeFilter) return true;
  return String(row.routeTitle || '') === state.routeFilter;
}
function matchScore(row) {
  if (!state.scoreFilter) return true;
  const has = row.score != null && Number.isFinite(Number(row.score));
  if (state.scoreFilter === 'none') return !has;
  if (!has) return false;
  const score = Number(row.score);
  if (state.scoreFilter === 'high') return score >= 70;
  if (state.scoreFilter === 'mid') return score >= 50 && score < 70;
  if (state.scoreFilter === 'low') return score < 50;
  return true;
}
function matchFollow(row) {
  if (!state.followFilter) return true;
  const f = row.follow || 'new';
  return state.followFilter === 'open' ? f !== 'done' : f === state.followFilter;
}

/* ---------- فهرست ---------- */
function renderList() {
  if (state.view === 'needs') { renderNeedsList(); return; }
  if (state.view === 'after') { renderAfterList(); return; }
  if (state.view === 'messages') { renderMessagesList(); return; }
  const list = sortRows(state.rows.filter(matchQuery).filter(matchRoute).filter(matchScore).filter(matchFollow));
  if (!list.length) { $('#panel').innerHTML = emptyState(); return; }

  $('#panel').innerHTML = list.map(r => {
    const profile = r.profile || {};
    const follow = FOLLOW_LABEL[r.follow] ? r.follow : 'new';
    const wa = waLink(r);
    const study = String(r.routeId || '') === 'study' || /تحصیل/.test(String(r.routeTitle || ''));
    const chips = [
      r.phone ? `<li>شماره تماس: <b><span dir="ltr">${esc(r.phone)}</span></b></li>` : '',
      r.routeTitle ? `<li>مسیر: <b>${esc(r.routeTitle)}</b></li>` : '',
      r.score != null ? `<li>امتیاز: <b>${num(r.score)}${r.need ? ' از ' + num(r.need) : ''}</b></li>` : '',
      r.note ? `<li>یادداشت داخلی: <b>${esc(r.note.slice(0, 80))}${r.note.length > 80 ? '…' : ''}</b></li>` : '',
      r.docsMissing != null ? `<li>مدارک ناقص: <b>${num(r.docsMissing)}</b></li>` : '',
      profile.age ? `<li>سن: <b>${num(profile.age)}</b></li>` : '',
      profile.education ? `<li>مدرک: <b>${EDU_LABEL[profile.education] || esc(profile.education)}</b></li>` : '',
      profile.german ? `<li>آلمانی: <b>${esc(profile.german)}</b></li>` : '',
      profile.english ? `<li>انگلیسی: <b>${esc(profile.english)}</b></li>` : '',
      profile.goal ? `<li>هدف: <b>${GOAL_LABEL[profile.goal] || esc(profile.goal)}</b></li>` : '',
      profile.salary ? `<li>حقوق: <b>${num(profile.salary)} €</b></li>` : ''
    ].filter(Boolean).join('');

    return `<details class="item" data-key="${r.id}" data-id="${r.id}">
      <summary class="item__sum">
        <span class="item__name">${esc(r.name || 'بدون نام')}<small>${fmtDate(r.createdAt)}${r.code ? ' · ' + esc(r.code) : ''}</small></span>
        <span class="item__tags">${r.note ? `<span class="note-tag" title="یادداشت داخلی دارد">${svg('note')} یادداشت</span>` : ''}${followChip(follow)}${pill(r.status)}<span class="item__score">${r.score != null ? 'امتیاز ' + num(r.score) : 'بدون امتیاز'}</span></span>
        <span class="item__chevron">${svg('chevron')}</span>
        <span class="item__msg"><b>پیام:</b> ${r.message ? esc(r.message) : '<i>ثبت نشده</i>'}</span>
      </summary>
      <div class="item__body">
        <ul class="chips">${chips || '<li>اطلاعات تکمیلی ثبت نشده است.</li>'}</ul>
        <div class="msg">
          <b>پیام متقاضی</b>
          <p>${r.message ? esc(r.message) : 'پیامی برای این درخواست ثبت نشده است.'}</p>
        </div>
        ${detailSection(profile)}
        <div class="note-box">
          <b>${svg('note')} یادداشت داخلی <small>فقط برای مدیر؛ برای متقاضی نمایش داده نمی‌شود.</small></b>
          <textarea data-note-id="${r.id}" maxlength="1000" rows="2" placeholder="مثلاً: تماس اول انجام شد، منتظر ارسال مدارک تحصیلی است…">${esc(r.note || '')}</textarea>
          <div class="note-actions">
            <button class="btn btn--ghost btn--sm" type="button" data-save-note="${r.id}">ذخیره یادداشت</button>
            <span class="note-status" data-note-status="${r.id}"></span>
          </div>
        </div>
        <div class="follow-row">
          <span class="follow-row__label">وضعیت پیگیری</span>
          <div class="seg" role="group" aria-label="وضعیت پیگیری">
            ${['new', 'progress', 'done'].map(k => `<button type="button" class="seg__btn${follow === k ? ' is-on' : ''}" data-follow="${k}">${FOLLOW_LABEL[k]}</button>`).join('')}
          </div>
        </div>
        <div class="item__actions">
          ${wa ? `<a class="btn btn--gold btn--sm" href="${wa}" target="_blank" rel="noopener" data-wa-id="${r.id}" title="با باز کردن واتساپ، وضعیت پیگیری خودکار «در حال پیگیری» می‌شود">${svg('chat')} پاسخ در واتساپ</a>` : ''}
          <button class="btn btn--ghost btn--sm" type="button" data-track="${r.id}">${svg('link')} لینک پیگیری</button>
          <button class="btn btn--ghost btn--sm" type="button" data-json="${r.id}">دانلود JSON</button>
          ${study ? `<button class="btn btn--ghost btn--sm" type="button" data-adm-jump="${r.id}" title="ساخت/دیدن پروندهٔ پذیرش و دانشگاه‌های منطبق در پنل پذیرش">${svg('cap')} پذیرش تحصیلی</button>` : ''}
          <button class="btn btn--ghost btn--sm admin-danger" type="button" data-del="${r.id}">حذف درخواست</button>
        </div>
      </div>
    </details>`;
  }).join('');
}

function afterWaLink(req) {
  const number = waNumber(req.phone);
  if (!number) return '';
  const name = req.name ? req.name + ' عزیز' : 'سلام';
  const lines = [
    `سلام ${name}،`,
    `درخواست شما در «اتریش‌نشین»${req.code ? ' با کد ' + req.code : ''} ثبت شد.`,
    req.service ? `درباره «${req.service}» در خدمت هستم.` : 'برای هماهنگی مشاوره در خدمت هستم.',
    req.city ? `شهر شما: ${req.city}` : '',
    'لطفاً همین‌جا پیام بدهید تا وقت مشاوره را هماهنگ کنیم.'
  ].filter(Boolean);
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function renderAfterList() {
  const list = sortRows(state.afterRows.filter(matchQuery).filter(matchFollow));
  if (!list.length) { $('#panel').innerHTML = emptyState(); return; }

  $('#panel').innerHTML = list.map(r => {
    const follow = FOLLOW_LABEL[r.follow] ? r.follow : 'new';
    const wa = afterWaLink(r);
    const code = esc(r.code || '');
    return `<details class="item" data-after-code="${code}">
      <summary class="item__sum">
        <span class="item__name">${esc(r.name || 'بدون نام')}<small>${fmtDate(r.createdAt)}${r.code ? ' · ' + esc(r.code) : ''}</small></span>
        <span class="item__tags">${followChip(follow)}<span class="item__score">${esc(r.city || 'شهر نامشخص')}</span></span>
        <span class="item__chevron">${svg('chevron')}</span>
        <span class="item__msg"><b>خدمت:</b> ${esc(r.service || 'ثبت نشده')}</span>
      </summary>
      <div class="item__body">
        <ul class="chips">
          <li>شماره تماس: <b><span dir="ltr">${esc(r.phone || '')}</span></b></li>
          <li>شهر: <b>${esc(r.city || 'ثبت نشده')}</b></li>
          <li>نوع خدمت: <b>${esc(r.service || 'ثبت نشده')}</b></li>
          <li>منبع: <b>${esc(r.source || 'فرم خدمات پس از ورود')}</b></li>
        </ul>
        <div class="msg">
          <b>درخواست متقاضی</b>
          <p>درخواست مشاوره برای «${esc(r.service || 'خدمات پس از ورود')}» در ${esc(r.city || 'شهر نامشخص')} ثبت شده است. برای هماهنگی، از دکمهٔ واتساپ استفاده کنید.</p>
        </div>
        <div class="follow-row">
          <span class="follow-row__label">وضعیت پیگیری</span>
          <div class="seg" role="group" aria-label="وضعیت پیگیری">
            ${['new', 'progress', 'done'].map(k => `<button type="button" class="seg__btn${follow === k ? ' is-on' : ''}" data-after-follow="${k}">${FOLLOW_LABEL[k]}</button>`).join('')}
          </div>
        </div>
        <div class="item__actions">
          ${wa ? `<a class="btn btn--gold btn--sm" href="${wa}" target="_blank" rel="noopener" data-after-wa="${code}" title="با باز کردن واتساپ، وضعیت پیگیری خودکار «در حال پیگیری» می‌شود">${svg('chat')} پاسخ در واتساپ</a>` : ''}
          <button class="btn btn--ghost btn--sm" type="button" data-after-json="${code}">دانلود JSON</button>
        </div>
      </div>
    </details>`;
  }).join('');
}

/* ---------- فهرست کسب‌وکارهای ثبت‌شده در نیازمندی‌ها ---------- */
function renderNeedsList() {
  const list = state.needRows.filter(matchQuery).filter(matchFollow)
    .slice().sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
  if (!list.length) { $('#panel').innerHTML = emptyState(); return; }

  $('#panel').innerHTML = list.map(r => {
    const follow = FOLLOW_LABEL[r.follow] ? r.follow : 'new';
    const code = esc(r.code || '');
    const wa = r.phone ? `https://wa.me/${String(r.phone).replace(/[^0-9]/g, '')}` : '';
    const site = r.website
      ? `<li>وب‌سایت: <b><a href="${esc(r.website)}" target="_blank" rel="noopener nofollow">${esc(r.website.replace(/^https?:\/\//, ''))}</a></b></li>`
      : '';
    return `<details class="item" data-needs-code="${code}">
      <summary class="item__sum">
        <span class="item__name">${esc(r.business || 'بدون نام')}<small>${fmtDate(r.createdAt)}${r.code ? ' · ' + code : ''}</small></span>
        <span class="item__tags">${followChip(follow)}<span class="item__score">${esc(r.city || 'شهر نامشخص')}</span></span>
        <span class="item__chevron">${svg('chevron')}</span>
        <span class="item__msg"><b>دسته:</b> ${esc(r.category || 'ثبت نشده')}</span>
      </summary>
      <div class="item__body">
        <ul class="chips">
          <li>دسته: <b>${esc(r.category || 'ثبت نشده')}</b></li>
          <li>شهر / منطقه: <b>${esc(r.city || 'ثبت نشده')}</b></li>
          <li>تلفن: <b><span dir="ltr">${esc(r.phone || '—')}</span></b></li>
          <li>نشانی: <b>${esc(r.address || 'ثبت نشده')}</b></li>
          ${site}
          ${r.email ? `<li>ایمیل: <b><span dir="ltr">${esc(r.email)}</span></b></li>` : ''}
          <li>کد: <b><span dir="ltr">${code}</span></b></li>
        </ul>
        <div class="msg">
          <b>توضیح کسب‌وکار</b>
          <p>${r.message ? esc(r.message) : 'توضیحی ارسال نشده است.'}</p>
        </div>
        <div class="follow-row">
          <span class="follow-row__label">وضعیت بررسی</span>
          <div class="seg" role="group" aria-label="وضعیت بررسی">
            ${['new', 'progress', 'done'].map(k => `<button type="button" class="seg__btn${follow === k ? ' is-on' : ''}" data-needs-follow="${k}">${FOLLOW_LABEL[k]}</button>`).join('')}
          </div>
        </div>
        <div class="item__actions">
          ${wa ? `<a class="btn btn--gold btn--sm" href="${wa}" target="_blank" rel="noopener">${svg('chat')} پیام در واتساپ</a>` : ''}
          <button class="btn btn--ghost btn--sm" type="button" data-needs-json="${code}">دانلود JSON</button>
          <button class="btn btn--ghost btn--sm admin-danger" type="button" data-needs-del="${code}">حذف</button>
        </div>
      </div>
    </details>`;
  }).join('');
}

async function patchNeedsFollow(code, follow) {
  return api('/api/admin/needs/' + encodeURIComponent(code), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ follow })
  });
}

function updateNeedsCard(card, follow) {
  if (!card) return;
  const chip = card.querySelector('.follow');
  if (chip) { chip.className = 'follow follow--' + follow; chip.textContent = FOLLOW_LABEL[follow]; }
  $$('[data-needs-follow]', card).forEach(b => b.classList.toggle('is-on', b.dataset.needsFollow === follow));
}

async function changeNeedsFollow(code, follow) {
  const row = needsByCode(code);
  if (!row || row.follow === follow) return;
  const previous = row.follow;
  row.follow = follow;
  const card = $$('[data-needs-code]').find(el => el.dataset.needsCode === code) || null;
  updateNeedsCard(card, follow);
  renderStats();
  renderInsights();
  renderTabs();
  const { status } = await patchNeedsFollow(code, follow);
  if (status !== 200) {
    row.follow = previous;
    updateNeedsCard(card, previous);
    renderStats();
    renderInsights();
    alert('تغییر وضعیت ذخیره نشد؛ دوباره تلاش کنید.');
  }
}

async function deleteNeed(code) {
  if (!code || !confirm('این ثبت کسب‌وکار حذف شود؟ این کار برگشت‌پذیر نیست.')) return;
  const { status } = await api('/api/admin/needs/' + encodeURIComponent(code), { method: 'DELETE' });
  if (status !== 200) { alert('حذف انجام نشد؛ دوباره تلاش کنید.'); return; }
  state.needRows = state.needRows.filter(r => r.code !== code);
  renderAll();
}

/* ---------- پیام‌های فرم «ارتباط با ما» ---------- */
function messageByCode(code) {
  return state.messageRows.find(r => r.code === code) || null;
}

function renderMessagesList() {
  const list = state.messageRows.filter(matchQuery).filter(matchFollow)
    .slice().sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
  if (!list.length) { $('#panel').innerHTML = emptyState(); return; }

  $('#panel').innerHTML = list.map(r => {
    const follow = FOLLOW_LABEL[r.follow] ? r.follow : 'new';
    const code = esc(r.code || '');
    const source = String(r.source || '').replace(/^https?:\/\/[^/]+/i, '').slice(0, 80);
    return `<details class="item" data-msg-code="${code}">
      <summary class="item__sum">
        <span class="item__name">${esc(r.name || 'بدون نام')}<small>${fmtDate(r.createdAt)}${r.code ? ' · ' + code : ''}</small></span>
        <span class="item__tags">${followChip(follow)}<span class="item__score">${esc(r.topic || 'موضوع نامشخص')}</span></span>
        <span class="item__chevron">${svg('chevron')}</span>
        <span class="item__msg"><b>موضوع:</b> ${esc(r.topic || 'ثبت نشده')}</span>
      </summary>
      <div class="item__body">
        <ul class="chips">
          <li>موضوع ارتباط: <b>${esc(r.topic || 'ثبت نشده')}</b></li>
          <li>کد پیام: <b><span dir="ltr">${code}</span></b></li>
          <li>صفحهٔ ارسال: <b><span dir="ltr">${esc(source || '/')}</span></b></li>
        </ul>
        <div class="msg">
          <b>متن پیام</b>
          <p>${r.message ? esc(r.message) : 'متنی نوشته نشده است.'}</p>
        </div>
        <div class="follow-row">
          <span class="follow-row__label">وضعیت پاسخ</span>
          <div class="seg" role="group" aria-label="وضعیت پاسخ">
            ${['new', 'progress', 'done'].map(k => `<button type="button" class="seg__btn${follow === k ? ' is-on' : ''}" data-msg-follow="${k}">${FOLLOW_LABEL[k]}</button>`).join('')}
          </div>
        </div>
        <div class="item__actions">
          <button class="btn btn--ghost btn--sm" type="button" data-msg-json="${code}">دانلود JSON</button>
          <button class="btn btn--ghost btn--sm admin-danger" type="button" data-msg-del="${code}">حذف پیام</button>
        </div>
      </div>
    </details>`;
  }).join('');
}

async function patchMessageFollow(code, follow) {
  return api('/api/admin/contact-messages/' + encodeURIComponent(code), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ follow })
  });
}

function updateMessageCard(card, follow) {
  if (!card) return;
  const chip = card.querySelector('.follow');
  if (chip) { chip.className = 'follow follow--' + follow; chip.textContent = FOLLOW_LABEL[follow]; }
  $$('[data-msg-follow]', card).forEach(b => b.classList.toggle('is-on', b.dataset.msgFollow === follow));
}

async function changeMessageFollow(code, follow) {
  const row = messageByCode(code);
  if (!row || row.follow === follow) return;
  const previous = row.follow;
  row.follow = follow;
  const card = $$('[data-msg-code]').find(el => el.dataset.msgCode === code) || null;
  updateMessageCard(card, follow);
  renderStats();
  renderInsights();
  renderTabs();
  const { status } = await patchMessageFollow(code, follow);
  if (status !== 200) {
    row.follow = previous;
    updateMessageCard(card, previous);
    renderStats();
    renderInsights();
    alert('تغییر وضعیت ذخیره نشد؛ دوباره تلاش کنید.');
  }
}

async function deleteMessage(code) {
  if (!code || !confirm('این پیام حذف شود؟ این کار برگشت‌پذیر نیست.')) return;
  const { status } = await api('/api/admin/contact-messages/' + encodeURIComponent(code), { method: 'DELETE' });
  if (status !== 200) { alert('حذف انجام نشد؛ دوباره تلاش کنید.'); return; }
  state.messageRows = state.messageRows.filter(r => r.code !== code);
  renderAll();
}

function emptyState() {
  if (state.query || state.followFilter) {
    return `<div class="empty">${svg('info')}<b>نتیجه‌ای پیدا نشد</b><span>${state.query ? 'برای «' + esc(state.query) + '» موردی نیست. ' : ''}فیلتر وضعیت را روی «همه وضعیت‌ها» بگذارید یا عبارت دیگری جست‌وجو کنید.</span></div>`;
  }
  if (state.view === 'messages') {
    return `<div class="empty">${svg('chat')}<b>هنوز پیامی از فرم «ارتباط با ما» ثبت نشده است</b><span>هر پیامی که در صفحهٔ دربارهٔ ما نوشته و با دکمهٔ واتساپ یا ایمیل فرستاده شود، همان لحظه اینجا و در شیت گوگل ثبت می‌شود.</span><a class="btn btn--sm" href="https://otrish-iran.ir/about" target="_blank" rel="noopener">مشاهدهٔ صفحهٔ دربارهٔ ما</a></div>`;
  }
  if (state.view === 'needs') {
    return `<div class="empty">${svg('chat')}<b>هنوز کسب‌وکاری از فرم ثبت نشده است</b><span>هر کسب‌وکاری که از فرم صفحهٔ نیازمندی‌ها ارسال شود، همان‌جا ذخیره می‌شود و ایمیل آن به صندوق مدیر می‌رسد.</span><a class="btn btn--sm" href="https://otrish-iran.ir/needs/#needs-form" target="_blank" rel="noopener">مشاهده فرم ثبت کسب‌وکار</a></div>`;
  }
  if (state.view === 'after') {
    return `<div class="empty">${svg('chat')}<b>هنوز درخواستی برای خدمات پس از ورود ثبت نشده است</b><span>درخواست‌هایی که از فرم صفحهٔ خدمات پس از ورود ارسال شوند، اینجا دیده می‌شوند. برای دیدن صفحه، دکمهٔ زیر را بزنید.</span><a class="btn btn--sm" href="https://otrish-iran.ir/after-arrival" target="_blank" rel="noopener">مشاهده صفحهٔ خدمات پس از ورود</a></div>`;
  }
  return `<div class="empty">${svg('chat')}<b>هنوز درخواست مشاوره‌ای ثبت نشده است</b><span>هر درخواستی که در سامانه ثبت شود، بلافاصله در این فهرست دیده می‌شود. صفحه را با دکمه «به‌روزرسانی» تازه کنید.</span><a class="btn btn--sm" href="index.html#wizard">رفتن به سامانه</a></div>`;
}

function renderTabs() {
  $$('[data-admin-tab]').forEach(btn => {
    const active = btn.dataset.adminTab === state.view;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  const assessmentCount = $('#tab-count-assessment');
  const afterCount = $('#tab-count-after');
  const needsCount = $('#tab-count-needs');
  const messagesCount = $('#tab-count-messages');
  if (assessmentCount) assessmentCount.textContent = num(state.rows.length);
  if (afterCount) afterCount.textContent = num(state.afterRows.length);
  if (needsCount) needsCount.textContent = num(state.needRows.length);
  if (messagesCount) messagesCount.textContent = num(state.messageRows.length);
  const sortBy = $('#sort-by');
  if (sortBy) sortBy.hidden = state.view !== 'assessment';
}

function populateRouteFilter() {
  const select = $('#route-filter');
  if (!select) return;
  const routes = Array.from(new Set(state.rows.map(r => r.routeTitle).filter(Boolean)))
    .sort((a, b) => String(a).localeCompare(String(b), 'fa'));
  select.innerHTML = '<option value="">همه مسیرها</option>' +
    routes.map(r => `<option value="${esc(r)}">${esc(r)}</option>`).join('');
  if (state.routeFilter && routes.includes(state.routeFilter)) select.value = state.routeFilter;
  else { select.value = ''; state.routeFilter = ''; }
}

function renderAll() {
  const isAfter = state.view === 'after';
  const isNeeds = state.view === 'needs';
  const isMessages = state.view === 'messages';
  populateRouteFilter();
  renderTabs();
  renderStats();
  renderInsights();
  renderList();
  const search = $('#search');
  if (search) search.placeholder = isMessages
    ? 'جست‌وجوی نام، موضوع، متن پیام، کد یا صفحه…'
    : isNeeds
      ? 'جست‌وجوی نام کسب‌وکار، دسته، شهر، شماره یا کد…'
      : isAfter
        ? 'جست‌وجوی نام، شماره، کد، شهر یا خدمت…'
        : 'جست‌وجوی نام، شماره، کد، مسیر، پاسخ‌ها یا یادداشت…';
  $$('[data-assessment-export]').forEach(btn => { btn.hidden = isAfter || isNeeds || isMessages; });
  const routeFilter = $('#route-filter');
  if (routeFilter) routeFilter.hidden = isAfter || isNeeds || isMessages;
  const scoreFilter = $('#score-filter');
  if (scoreFilter) scoreFilter.hidden = isAfter || isNeeds || isMessages;
  const sortBy = $('#sort-by');
  if (sortBy) sortBy.hidden = isNeeds || isAfter || isMessages;
}

/* ---------- خروجی ---------- */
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

function csvContent(list) {
  const rows = [['نام', 'شماره تماس', 'کد پیگیری', 'تاریخ', 'مسیر', 'وضعیت ارزیابی', 'امتیاز', 'حد نصاب', 'مدارک ناقص', 'وضعیت پیگیری', 'پیام']];
  list.forEach(r => rows.push([
    r.name || '', r.phone || '', r.code || '', fmtDate(r.createdAt),
    r.routeTitle || '', STATUS_LABEL[r.status] || '',
    r.score != null ? r.score : '', r.need != null ? r.need : '', r.docsMissing != null ? r.docsMissing : '',
    FOLLOW_LABEL[r.follow] || '', r.message || ''
  ]));
  return '\ufeff' + rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

function exportCsv() {
  if (!state.rows.length) { alert('درخواستی برای خروجی گرفتن وجود ندارد.'); return; }
  downloadFile('consult-requests.csv', csvContent(state.rows), 'text/csv;charset=utf-8');
}

/* خروجی کامل: پایه + همهٔ پاسخ‌های فرم با برچسب فارسی */
function csvFullValue(p, key) {
  const raw = p[key];
  if (raw === '' || raw == null) return '';
  if (DETAIL_BOOL.has(key)) return raw === '1' || raw === 1 || raw === true ? 'بله' : 'خیر';
  if (DETAIL_MONEY.has(key) || DETAIL_NUM.has(key)) return Number.isFinite(Number(raw)) ? Number(raw) : String(raw);
  const map = DETAIL_LABELS[key];
  return map && map[String(raw)] != null ? map[String(raw)] : String(raw);
}

function csvFullContent(list) {
  const fields = [];
  DETAIL_GROUPS.forEach(group => group.f.forEach(([label, key]) => fields.push([label, key])));
  const headers = ['کد پیگیری', 'تاریخ ثبت', 'نام و نام خانوادگی', 'شماره تماس', 'ایمیل', 'مسیر',
    'برآورد فرم', 'امتیاز', 'مدارک ناقص', 'وضعیت پیگیری', 'یادداشت داخلی', 'پیام متقاضی']
    .concat(fields.map(([label]) => label));
  const rows = [headers];
  list.forEach(r => {
    const p = r.profile && typeof r.profile === 'object' ? r.profile : {};
    const base = [
      r.code || '', fmtDate(r.createdAt), r.name || '', r.phone || '', p.email || '', r.routeTitle || '',
      STATUS_LABEL[r.status] || '', r.score != null ? r.score : '', r.docsMissing != null ? r.docsMissing : '',
      FOLLOW_LABEL[r.follow] || '', r.note || '', r.message || ''
    ];
    rows.push(base.concat(fields.map(([, key]) => csvFullValue(p, key))));
  });
  return '\ufeff' + rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

function exportFullCsv() {
  if (!state.rows.length) { alert('درخواستی برای خروجی گرفتن وجود ندارد.'); return; }
  downloadFile('consult-requests-full.csv', csvFullContent(sortRows(state.rows)), 'text/csv;charset=utf-8');
}

function exportPendingCsv() {
  const list = state.rows.filter(r => r.follow !== 'done');
  if (!list.length) { alert('همه درخواست‌ها پاسخ داده شده‌اند؛ درخواستی برای خروجی نیست.'); return; }
  downloadFile('consult-requests-pending.csv', csvContent(list), 'text/csv;charset=utf-8');
}

function exportJson() {
  const payload = { generatedAt: new Date().toISOString(), requests: state.rows };
  downloadFile('admin-export.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
}

/* ---------- عملیات ---------- */
async function patchFollow(id, follow) {
  return api('/api/admin/requests/' + id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ follow })
  });
}

async function changeFollow(id, follow) {
  const row = byId(id);
  if (!row || row.follow === follow) return;
  const previous = row.follow;
  row.follow = follow;
  renderAll();
  const { status } = await patchFollow(id, follow);
  if (status !== 200) {
    row.follow = previous;
    renderAll();
    alert('تغییر وضعیت ذخیره نشد؛ دوباره تلاش کنید.');
  }
}

function patchFollowUi(card, follow) {
  if (!card) return;
  const chip = card.querySelector('.follow');
  if (chip) { chip.className = 'follow follow--' + follow; chip.textContent = FOLLOW_LABEL[follow]; }
  $$('[data-follow]', card).forEach(b => b.classList.toggle('is-on', b.dataset.follow === follow));
  renderStats();
}

async function patchAfterFollow(code, follow) {
  return api('/api/admin/after-arrival/' + encodeURIComponent(code), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ follow })
  });
}

function updateAfterCard(card, follow) {
  if (!card) return;
  const chip = card.querySelector('.follow');
  if (chip) { chip.className = 'follow follow--' + follow; chip.textContent = FOLLOW_LABEL[follow]; }
  $$('[data-after-follow]', card).forEach(b => b.classList.toggle('is-on', b.dataset.afterFollow === follow));
}

async function changeAfterFollow(code, follow) {
  const row = afterByCode(code);
  if (!row || row.follow === follow) return;
  const previous = row.follow;
  row.follow = follow;
  const card = $$('[data-after-code]').find(el => el.dataset.afterCode === code) || null;
  updateAfterCard(card, follow);
  renderStats();
  renderInsights();
  renderTabs();
  const { status } = await patchAfterFollow(code, follow);
  if (status !== 200) {
    row.follow = previous;
    updateAfterCard(card, previous);
    renderStats();
    renderInsights();
    alert('تغییر وضعیت ذخیره نشد؛ دوباره تلاش کنید.');
  }
}

async function saveNote(id) {
  const row = byId(id);
  const box = document.querySelector(`[data-note-id="${id}"]`);
  const statusEl = document.querySelector(`[data-note-status="${id}"]`);
  if (!row || !box) return;
  const note = box.value.trim().slice(0, 1000);
  if (statusEl) statusEl.textContent = 'در حال ذخیره…';
  const { status } = await api('/api/admin/requests/' + id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note })
  });
  if (status !== 200) {
    if (statusEl) statusEl.textContent = 'ذخیره نشد؛ دوباره تلاش کنید.';
    return;
  }
  row.note = note;
  if (statusEl) {
    statusEl.textContent = 'ذخیره شد ✓';
    setTimeout(() => { if (statusEl.textContent === 'ذخیره شد ✓') statusEl.textContent = ''; }, 2500);
  }
  const tags = box.closest('.item') ? box.closest('.item').querySelector('.item__tags') : null;
  if (tags && note && !tags.querySelector('.note-tag')) {
    const tag = document.createElement('span');
    tag.className = 'note-tag';
    tag.title = 'یادداشت داخلی دارد';
    tag.innerHTML = svg('note') + ' یادداشت';
    tags.insertBefore(tag, tags.firstChild);
  }
  if (tags && !note) {
    const tag = tags.querySelector('.note-tag');
    if (tag) tag.remove();
  }
}

async function copyTrack(id) {
  const row = byId(id);
  if (!row) return;
  const url = trackUrl(row.code);
  try {
    await navigator.clipboard.writeText(url);
  } catch (e) {
    window.prompt('لینک پیگیری را کپی کنید:', url);
    return;
  }
  const btn = document.querySelector(`[data-track="${id}"]`);
  if (btn) {
    const original = btn.innerHTML;
    btn.innerHTML = '✓ لینک کپی شد';
    setTimeout(() => { btn.innerHTML = original; }, 2000);
  }
}

async function deleteRow(id) {
  const row = byId(id);
  if (!row) return;
  if (!confirm('درخواست «' + (row.name || '') + '» از سرور حذف شود؟ این کار برگشت‌پذیر نیست.')) return;
  const { status } = await api('/api/admin/requests/' + id, { method: 'DELETE' });
  if (status === 200) {
    state.rows = state.rows.filter(r => Number(r.id) !== Number(id));
    renderAll();
  } else {
    alert('حذف درخواست ممکن نشد؛ دوباره تلاش کنید.');
  }
}

/* ---------- راه‌اندازی ---------- */
function bindPanel() {
  $('#search').addEventListener('input', e => { state.query = e.target.value; renderList(); });
  $('#follow-filter').addEventListener('change', e => { state.followFilter = e.target.value; renderList(); });
  const sortBy = $('#sort-by');
  if (sortBy) sortBy.addEventListener('change', e => { state.sort = e.target.value || 'new'; renderList(); });
  $('#refresh').addEventListener('click', () => loadRequests());
  $('#logout').addEventListener('click', handleLogout);
  const logoutAll = $('#logout-all');
  if (logoutAll) logoutAll.addEventListener('click', handleLogoutAll);
  const loginLogLoad = $('#login-log-load');
  if (loginLogLoad) loginLogLoad.addEventListener('click', loadLoginLog);
  $('#export-csv').addEventListener('click', exportCsv);
  $('#export-csv-full').addEventListener('click', exportFullCsv);
  $('#export-csv-pending').addEventListener('click', exportPendingCsv);
  $('#export-json').addEventListener('click', exportJson);
  const backupBtn = $('#export-backup');
  if (backupBtn) backupBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = '/api/admin/backup.csv';
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
  const routeFilter = $('#route-filter');
  if (routeFilter) routeFilter.addEventListener('change', e => { state.routeFilter = e.target.value; renderList(); });
  const scoreFilter = $('#score-filter');
  if (scoreFilter) scoreFilter.addEventListener('change', e => { state.scoreFilter = e.target.value; renderList(); });
  const exportMenu = $('#export-menu');
  if (exportMenu) exportMenu.addEventListener('click', e => { if (e.target.closest('button')) exportMenu.open = false; });

  $$('[data-admin-tab]').forEach(btn => btn.addEventListener('click', () => {
    const view = btn.dataset.adminTab;
    if (view === state.view) return;
    state.view = view;
    state.query = '';
    state.followFilter = '';
    $('#search').value = '';
    $('#follow-filter').value = '';
    state.sort = 'new';
    if ($('#sort-by')) $('#sort-by').value = 'new';
    state.routeFilter = '';
    if ($('#route-filter')) $('#route-filter').value = '';
    state.scoreFilter = '';
    if ($('#score-filter')) $('#score-filter').value = '';
    const exportMenu = $('#export-menu');
    if (exportMenu) exportMenu.open = false;
    renderAll();
  }));

  $('#panel').addEventListener('click', e => {
    const msgFollow = e.target.closest('[data-msg-follow]');
    if (msgFollow) {
      const card = msgFollow.closest('[data-msg-code]');
      if (card) changeMessageFollow(card.dataset.msgCode, msgFollow.dataset.msgFollow);
      return;
    }
    const msgDel = e.target.closest('[data-msg-del]');
    if (msgDel) { deleteMessage(msgDel.dataset.msgDel); return; }
    const msgJson = e.target.closest('[data-msg-json]');
    if (msgJson) {
      const row = messageByCode(msgJson.dataset.msgJson);
      if (row) downloadFile('contact-message-' + (row.code || 'message') + '.json', JSON.stringify(row, null, 2), 'application/json;charset=utf-8');
      return;
    }
    const needsFollow = e.target.closest('[data-needs-follow]');
    if (needsFollow) {
      const card = needsFollow.closest('[data-needs-code]');
      if (card) changeNeedsFollow(card.dataset.needsCode, needsFollow.dataset.needsFollow);
      return;
    }
    const needsDel = e.target.closest('[data-needs-del]');
    if (needsDel) { deleteNeed(needsDel.dataset.needsDel); return; }
    const needsJson = e.target.closest('[data-needs-json]');
    if (needsJson) {
      const row = needsByCode(needsJson.dataset.needsJson);
      if (row) downloadFile('needs-' + (row.code || 'listing') + '.json', JSON.stringify(row, null, 2), 'application/json;charset=utf-8');
      return;
    }
    const afterFollow = e.target.closest('[data-after-follow]');
    if (afterFollow) {
      const card = afterFollow.closest('[data-after-code]');
      if (card) changeAfterFollow(card.dataset.afterCode, afterFollow.dataset.afterFollow);
      return;
    }
    const afterWa = e.target.closest('[data-after-wa]');
    if (afterWa) {
      const code = afterWa.dataset.afterWa;
      const row = afterByCode(code);
      const card = afterWa.closest('[data-after-code]');
      if (row && row.follow !== 'progress') {
        row.follow = 'progress';
        updateAfterCard(card, 'progress');
        renderStats();
        renderInsights();
        patchAfterFollow(code, 'progress').catch(() => {});
      }
      return;
    }
    const afterJson = e.target.closest('[data-after-json]');
    if (afterJson) {
      const row = afterByCode(afterJson.dataset.afterJson);
      if (row) downloadFile('after-arrival-' + (row.code || 'request') + '.json', JSON.stringify(row, null, 2), 'application/json;charset=utf-8');
      return;
    }
    const wa = e.target.closest('[data-wa-id]');
    if (wa) {
      const row = byId(wa.dataset.waId);
      if (row && row.follow !== 'progress') {
        row.follow = 'progress';
        patchFollowUi(wa.closest('.item'), 'progress');
        patchFollow(row.id, 'progress').catch(() => {});
      }
      return;
    }
    const followBtn = e.target.closest('[data-follow]');
    if (followBtn) {
      const card = followBtn.closest('[data-id]');
      if (card) changeFollow(Number(card.dataset.id), followBtn.dataset.follow);
      return;
    }
    const noteBtn = e.target.closest('[data-save-note]');
    if (noteBtn) { saveNote(Number(noteBtn.dataset.saveNote)); return; }
    const trackBtn = e.target.closest('[data-track]');
    if (trackBtn) { copyTrack(Number(trackBtn.dataset.track)); return; }
    const admBtn = e.target.closest('[data-adm-jump]');
    if (admBtn) {
      const row = byId(admBtn.dataset.admJump);
      if (!row) return;
      const profile = row.profile || {};
      try {
        localStorage.setItem('otrish_adm_from_request', JSON.stringify({
          requestCode: row.code || '', name: row.name || '', email: profile.email || '', phone: row.phone || '',
          studyField: profile.studyField || '', education: profile.education || '', studyLevel: profile.studyLevel || '',
          gpa: profile.gpa || '', german: profile.german || '', english: profile.english || '',
          funds: profile.funds || '', city: profile.city || ''
        }));
      } catch (err) { /* حافظهٔ مرورگر بسته است */ }
      window.open('/workspace-admin.html?adm=' + encodeURIComponent(row.code || ''), '_blank', 'noopener');
      return;
    }
    const delBtn = e.target.closest('[data-del]');
    if (delBtn) { deleteRow(Number(delBtn.dataset.del)); return; }
    const jsonBtn = e.target.closest('[data-json]');
    if (jsonBtn) {
      const row = byId(jsonBtn.dataset.json);
      if (row) downloadFile('request-' + (row.code || row.id) + '.json', JSON.stringify(row, null, 2), 'application/json;charset=utf-8');
    }
  });
}

async function init() {
  $$('[data-icon]').forEach(el => { el.innerHTML = svg(el.dataset.icon); el.removeAttribute('data-icon'); });
  bindPanel();
  $('#login-form').addEventListener('submit', handleLogin);

  /* پنل مدیریت همیشه با صفحهٔ ورود باز می‌شود؛ حتی اگر نشست قبلی هنوز معتبر باشد
     مدیر باید هر بار نام کاربری و رمز را وارد کند. */
  const { status, data } = await api('/api/session');
  if (status === 200 && !data.authenticated && data.mfa) showMfaField();
  /* پرش از فرم ارزیابی به طرح پذیرش: اگر نشست مدیر هنوز معتبر است،
     به‌جای خواستن دوبارهٔ رمز، مستقیم وارد پنل می‌شویم. بدون این پارامتر،
     رفتار قبلی (نمایش همیشگی صفحهٔ ورود) حفظ می‌شود. */
  const jumpCode = new URLSearchParams(location.search).get('adm');
  if (status === 200 && data.authenticated && jumpCode) {
    state.authed = true;
    showView('panel');
    await loadRequests();
    startTimer();
    return;
  }
  showView('login');
  if (status === 0) loginError('ارتباط با سرور برقرار نشد؛ اتصال اینترنت یا آدرس سایت را بررسی کنید.');
}

document.addEventListener('DOMContentLoaded', init);
