/**
 * قدم دوم پنل: ساخت پروندهٔ متقاضی روی Supabase Data API.
 *
 *   GET  /panel/cases/new   فرم ساخت پرونده
 *   POST /panel/cases       اعتبارسنجی و ثبت در applicants + applications
 *                           + application_statuses + activity_logs
 *
 * چرا این ترتیب: applicants.user_id به public.users و آن به auth.users وصل است،
 * پس اگر ایمیل متقاضی از قبل حساب نداشته باشد، اول با Admin API سوپابیس یک
 * حساب ساخته می‌شود (بدون ارسال ایمیل؛ رمز تصادفی)، بعد پروفایل و پرونده.
 * هیچ نوشتنی از مرورگر انجام نمی‌شود؛ کلید service_role فقط سمت سرور است.
 */
import express from 'express';
import crypto from 'node:crypto';
import { createPanelDb } from './client.mjs';
import { can, missingPanelVars, panelConfig, readSession } from './auth.mjs';
import { alertBox, escapeHtml, page } from './ui.mjs';

/* مسیرهای مهاجرتی که پرونده با آن‌ها ساخته می‌شود. کلیدها در applications.route_key
   ذخیره می‌شوند و نباید بدون مهاجرت داده تغییر کنند. */
const ROUTES = [
  { key: 'work', label: 'کار و اشتغال (RWR)' },
  { key: 'study', label: 'تحصیل و دانشجویی' },
  { key: 'startup', label: 'ثبت شرکت و استارتاپ' },
  { key: 'financial', label: 'تمکن مالی / خودحمایتی' },
  { key: 'family', label: 'پیوستن به خانواده' },
  { key: 'rwr', label: 'اقامت طولانی‌مدت / دائمی' },
  { key: 'other', label: 'سایر / مشاورهٔ اولیه' },
];
const ROUTE_KEYS = new Set(ROUTES.map((route) => route.key));

const PRIORITIES = [
  { key: '1', label: 'فوری' },
  { key: '2', label: 'معمولی' },
  { key: '3', label: 'کم‌اهمیت' },
];
const PRIORITY_LABELS = new Map(PRIORITIES.map((item) => [item.key, item.label]));

/* همان مقادیر check جدول applications؛ اگر یکی اضافه شود همین‌جا هم می‌آید. */
const STATUSES = [
  { key: 'draft', label: 'پیش‌نویس' },
  { key: 'submitted', label: 'ثبت‌شده' },
  { key: 'in_review', label: 'در بررسی' },
  { key: 'awaiting_documents', label: 'منتظر مدارک' },
  { key: 'approved', label: 'تأییدشده' },
  { key: 'rejected', label: 'ردشده' },
  { key: 'withdrawn', label: 'انصراف' },
  { key: 'closed', label: 'بسته' },
];
const STATUS_KEYS = new Set(STATUSES.map((item) => item.key));
const STATUS_LABELS = new Map(STATUSES.map((item) => [item.key, item.label]));
const ROUTE_LABELS = new Map(ROUTES.map((item) => [item.key, item.label]));

const MAX_LIST = 200;

const CREATES_PER_HOUR = 40;
const createLog = new Map();

function clientIp(req) {
  return String(req.headers['cf-connecting-ip'] || req.ip || 'local').slice(0, 60);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  return origin === `${proto}://${host}`;
}

function createRateLimited(ip) {
  const now = Date.now();
  const slot = createLog.get(ip);
  if (!slot || slot.until <= now) return false;
  return slot.count >= CREATES_PER_HOUR;
}

function noteCreate(ip) {
  const now = Date.now();
  const slot = createLog.get(ip);
  if (slot && slot.until > now) slot.count += 1;
  else createLog.set(ip, { count: 1, until: now + 60 * 60 * 1000 });
  if (createLog.size > 5000) createLog.clear();
}

function cleanText(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function validEmail(value) {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value);
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  if (date.toISOString().slice(0, 10) !== value) return false;
  const year = date.getUTCFullYear();
  return year >= 1900 && date.getTime() <= Date.now();
}

/* اعتبارسنجی سمت سرور؛ خطاها به فیلد نسبت داده می‌شوند تا فرم بازنویسی شود. */
function validate(body = {}) {
  const values = {
    full_name: cleanText(body.full_name, 80),
    email: cleanText(body.email, 160).toLowerCase(),
    phone: cleanText(body.phone, 24),
    nationality: cleanText(body.nationality, 60),
    birth_date: cleanText(body.birth_date, 10),
    current_country: cleanText(body.current_country, 60),
    route_key: cleanText(body.route_key, 24),
    priority: cleanText(body.priority, 1) || '2',
    notes: cleanText(body.notes, 2000),
  };
  const errors = {};

  if (values.full_name.length < 2) errors.full_name = 'نام و نام خانوادگی را کامل بنویسید.';
  if (!values.email) errors.email = 'ایمیل متقاضی لازم است.';
  else if (!validEmail(values.email)) errors.email = 'ایمیل معتبر نیست.';
  if (values.phone && !/^[+0-9()\-\s]{6,24}$/.test(values.phone)) {
    errors.phone = 'شمارهٔ تماس فقط می‌تواند رقم، فاصله، + و خط تیره داشته باشد.';
  }
  if (values.birth_date && !validDate(values.birth_date)) {
    errors.birth_date = 'تاریخ تولد باید یک تاریخ واقعی گذشته به شکل ۱۹۹۰-۰۵-۱۲ باشد.';
  }
  if (!ROUTE_KEYS.has(values.route_key)) errors.route_key = 'مسیر مهاجرتی را انتخاب کنید.';
  if (!['1', '2', '3'].includes(values.priority)) errors.priority = 'اولویت نامعتبر است.';

  return { values, errors };
}

function fieldError(errors, key) {
  return errors[key] ? `<span class="err">${escapeHtml(errors[key])}</span>` : '';
}

function optionList(items, selected) {
  return items.map((item) => (
    `<option value="${escapeHtml(item.key)}"${item.key === selected ? ' selected' : ''}>${escapeHtml(item.label)}</option>`
  )).join('');
}

function formPage({ session, values = {}, errors = {}, message = '', notice = '' } = {}) {
  const v = {
    priority: '2',
    route_key: '',
    ...values,
  };
  return page({
    title: 'ساخت پرونده',
    wide: true,
    body: `<div class="row"><h1>ساخت پروندهٔ متقاضی</h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="lead">با ایمیل متقاضی شروع کنید. اگر حساب نداشته باشد ساخته می‌شود، پرونده با وضعیت «پیش‌نویس» ثبت می‌شود و همهٔ مراحل در گزارش فعالیت می‌ماند.</p>
${alertBox(message)}${alertBox(notice, 'ok')}
<form method="post" action="/panel/cases" autocomplete="off" novalidate>
  <h2>متقاضی</h2>
  <div class="cols">
    <div>
      <label for="full_name">نام و نام خانوادگی</label>
      <input id="full_name" name="full_name" required maxlength="80" value="${escapeHtml(v.full_name)}">
      ${fieldError(errors, 'full_name')}
    </div>
    <div>
      <label for="email">ایمیل</label>
      <input id="email" name="email" type="email" dir="ltr" required maxlength="160" value="${escapeHtml(v.email)}">
      ${fieldError(errors, 'email')}
      <span class="muted" style="margin-top:4px;display:block">با این ایمیل ورود متقاضی به پنل انجام می‌شود.</span>
    </div>
    <div>
      <label for="phone">شمارهٔ تماس (اختیاری)</label>
      <input id="phone" name="phone" dir="ltr" maxlength="24" value="${escapeHtml(v.phone)}">
      ${fieldError(errors, 'phone')}
    </div>
    <div>
      <label for="birth_date">تاریخ تولد (اختیاری)</label>
      <input id="birth_date" name="birth_date" dir="ltr" placeholder="1990-05-12" maxlength="10" value="${escapeHtml(v.birth_date)}">
      ${fieldError(errors, 'birth_date')}
    </div>
    <div>
      <label for="nationality">ملیت (اختیاری)</label>
      <input id="nationality" name="nationality" maxlength="60" value="${escapeHtml(v.nationality)}">
      ${fieldError(errors, 'nationality')}
    </div>
    <div>
      <label for="current_country">کشور محل اقامت (اختیاری)</label>
      <input id="current_country" name="current_country" maxlength="60" value="${escapeHtml(v.current_country)}">
      ${fieldError(errors, 'current_country')}
    </div>
  </div>

  <h2>پرونده</h2>
  <div class="cols">
    <div>
      <label for="route_key">مسیر مهاجرتی</label>
      <select id="route_key" name="route_key" required>
        <option value="">— انتخاب کنید —</option>
        ${optionList(ROUTES, v.route_key)}
      </select>
      ${fieldError(errors, 'route_key')}
    </div>
    <div>
      <label for="priority">اولویت</label>
      <select id="priority" name="priority">${optionList(PRIORITIES, v.priority)}</select>
      ${fieldError(errors, 'priority')}
    </div>
  </div>
  <label for="notes">یادداشت داخلی (اختیاری)</label>
  <textarea id="notes" name="notes" maxlength="2000" placeholder="وضعیت اولیه، مدارک دریافت‌شده، نکته‌های گفت‌وگو">${escapeHtml(v.notes)}</textarea>

  <button type="submit">ثبت پرونده</button>
</form>
<p class="muted">وضعیت اولیهٔ پرونده «پیش‌نویس» است. تغییر وضعیت و تخصیص کارشناس در قدم‌های بعدی پنل اضافه می‌شود.</p>
<p class="muted"><a href="/panel">بازگشت به داشبورد</a></p>`,
  });
}

/* -------------------------------------------------------------------------- */
/* فهرست و جزئیات پرونده (قدم سوم)                                            */
/* -------------------------------------------------------------------------- */

function statusLabel(key) {
  return STATUS_LABELS.get(key) || key || '—';
}

function routeLabel(key) {
  return ROUTE_LABELS.get(key) || key || '—';
}

function priorityLabel(value) {
  return PRIORITY_LABELS.get(String(value)) || '—';
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Vienna',
    }).format(date);
  } catch {
    return String(value).replace('T', ' ').slice(0, 16);
  }
}

/* خواندن ردیف‌ها با فهرست شناسه؛ درخواست به قطعه‌های ۴۰تایی شکسته می‌شود
   تا طول URL از حد PostgREST رد نشود. */
async function selectByIds(db, table, column, ids, select) {
  const unique = [...new Set(ids.filter(Boolean))];
  const rows = [];
  for (let index = 0; index < unique.length; index += 40) {
    const chunk = unique.slice(index, index + 40);
    const part = await db.select(table, {
      select,
      filter: { [column]: chunk },
      limit: chunk.length,
    });
    if (Array.isArray(part)) rows.push(...part);
  }
  return rows;
}

function readFailureMessage(error) {
  if (!error) return 'خواندن پرونده‌ها انجام نشد.';
  if (error.code === '42P01' || error.code === 'PGRST205' || error.status === 404) {
    return 'جدول‌های پنل پیدا نشدند. ابتدا panel/schema.sql را در Supabase اجرا کنید.';
  }
  if (error.status === 401 || error.status === 403) {
    return 'Data API درخواست را رد کرد. کلید service_role و سیاست‌های RLS را بررسی کنید.';
  }
  return 'خواندن پرونده‌ها انجام نشد. جزئیات در لاگ سرور است.';
}

/* پرونده‌ها + نام/ایمیل متقاضی + کارشناس مسئول. جست‌وجو روی همین مجموعه
   انجام می‌شود تا با کلاینت REST فعلی (بدون or) یک درخواست بماند. */
async function loadCaseList({ status, q }) {
  const db = createPanelDb();
  const filter = { deleted_at: null };
  if (status) filter.status = status;

  const applications = await db.select('applications', {
    select: 'id,code,route_key,status,priority,assigned_expert_id,applicant_id,created_at,updated_at',
    filter,
    order: 'updated_at.desc',
    limit: MAX_LIST,
  });
  const rows = Array.isArray(applications) ? applications : [];

  const applicants = await selectByIds(
    db, 'applicants', 'id', rows.map((row) => row.applicant_id), 'id,user_id,nationality,current_country',
  );
  const applicantById = new Map(applicants.map((row) => [row.id, row]));
  const users = await selectByIds(
    db, 'users', 'id', applicants.map((row) => row.user_id), 'id,email,full_name,phone',
  );
  const userById = new Map(users.map((row) => [row.id, row]));

  let expertById = new Map();
  const expertIds = rows.map((row) => row.assigned_expert_id).filter(Boolean);
  if (expertIds.length) {
    try {
      const experts = await selectByIds(db, 'experts', 'id', expertIds, 'id,user_id');
      const expertUsers = await selectByIds(db, 'users', 'id', experts.map((row) => row.user_id), 'id,full_name,email');
      const expertUserById = new Map(expertUsers.map((row) => [row.id, row]));
      expertById = new Map(experts.map((row) => [row.id, expertUserById.get(row.user_id) || null]));
    } catch {
      expertById = new Map();
    }
  }

  const term = String(q || '').toLowerCase();
  return rows.map((application) => {
    const applicant = applicantById.get(application.applicant_id) || null;
    const user = applicant ? userById.get(applicant.user_id) || null : null;
    const expert = application.assigned_expert_id ? expertById.get(application.assigned_expert_id) : null;
    return {
      ...application,
      fullName: (user && user.full_name) || '',
      email: (user && user.email) || '',
      phone: (user && user.phone) || '',
      nationality: (applicant && applicant.nationality) || '',
      currentCountry: (applicant && applicant.current_country) || '',
      expertName: (expert && (expert.full_name || expert.email)) || '',
    };
  }).filter((row) => {
    if (!term) return true;
    return [row.code, row.fullName, row.email, row.phone]
      .some((value) => String(value || '').toLowerCase().includes(term));
  });
}

/* یک پرونده با متقاضی، تاریخچهٔ وضعیت، گزارش فعالیت و کارشناس مسئول. */
async function loadCaseDetail(code) {
  const db = createPanelDb();
  const found = await db.select('applications', { select: '*', filter: { code }, limit: 1 });
  const application = Array.isArray(found) ? found[0] : null;
  if (!application) return null;

  const applicantRows = await db.select('applicants', {
    select: '*', filter: { id: application.applicant_id }, limit: 1,
  });
  const applicant = Array.isArray(applicantRows) ? applicantRows[0] || null : null;
  const userRows = applicant
    ? await db.select('users', { select: 'id,email,full_name,phone,created_at', filter: { id: applicant.user_id }, limit: 1 })
    : [];
  const user = Array.isArray(userRows) ? userRows[0] || null : null;

  const statusRows = await db.select('application_statuses', {
    select: 'from_status,to_status,reason,changed_by,created_at',
    filter: { application_id: application.id },
    order: 'created_at.desc',
    limit: 30,
  });

  let logs = [];
  try {
    const logRows = await db.select('activity_logs', {
      select: 'action,actor_role,meta,ip,created_at',
      filter: { entity_type: 'application', entity_id: application.id },
      order: 'created_at.desc',
      limit: 20,
    });
    logs = Array.isArray(logRows) ? logRows : [];
  } catch {
    logs = [];
  }

  let expert = null;
  if (application.assigned_expert_id) {
    try {
      const expertRows = await db.select('experts', {
        select: 'id,user_id,specialties', filter: { id: application.assigned_expert_id }, limit: 1,
      });
      const record = Array.isArray(expertRows) ? expertRows[0] || null : null;
      if (record) {
        const expertUserRows = await db.select('users', {
          select: 'id,full_name,email', filter: { id: record.user_id }, limit: 1,
        });
        expert = (Array.isArray(expertUserRows) && expertUserRows[0]) || null;
      }
    } catch {
      expert = null;
    }
  }

  return {
    application,
    applicant,
    user,
    expert,
    statuses: Array.isArray(statusRows) ? statusRows : [],
    logs,
  };
}

function kv(label, value) {
  return `<div><b>${escapeHtml(label)}</b><span>${escapeHtml(value || '—')}</span></div>`;
}

function listPage({ rows, filters, error = '' }) {
  const chips = [{ key: '', label: 'همه' }, ...STATUSES].map((item) => {
    const params = new URLSearchParams();
    if (item.key) params.set('status', item.key);
    if (filters.q) params.set('q', filters.q);
    const query = params.toString();
    const on = (filters.status || '') === item.key;
    return `<a class="chip${on ? ' on' : ''}" href="/panel/cases${query ? `?${query}` : ''}">${escapeHtml(item.label)}</a>`;
  }).join('');

  const statusOptions = [{ key: '', label: 'همهٔ وضعیت‌ها' }, ...STATUSES]
    .map((item) => `<option value="${escapeHtml(item.key)}"${item.key === (filters.status || '') ? ' selected' : ''}>${escapeHtml(item.label)}</option>`)
    .join('');

  const tableRows = rows.map((row) => {
    const st = STATUS_KEYS.has(row.status) ? row.status : '';
    return `<tr>
      <td><a href="/panel/cases/${encodeURIComponent(row.code)}">${escapeHtml(row.code)}</a></td>
      <td>${escapeHtml(row.fullName || '—')}<div class="muted" style="margin:0">${escapeHtml(row.email || '')}</div></td>
      <td>${escapeHtml(routeLabel(row.route_key))}</td>
      <td><span class="st${st ? ` st-${st}` : ''}">${escapeHtml(statusLabel(row.status))}</span></td>
      <td>${row.priority === 1 ? '<span class="tag">فوری</span>' : escapeHtml(priorityLabel(row.priority))}</td>
      <td>${escapeHtml(row.expertName || 'تخصیص نیافته')}</td>
      <td class="num">${escapeHtml(formatDate(row.updated_at))}</td>
    </tr>`;
  }).join('');

  const countLine = rows.length
    ? `${escapeHtml(String(rows.length))} پرونده${rows.length >= MAX_LIST ? ' (فقط ۲۰۰ پروندهٔ آخر؛ برای قدیمی‌ترها جست‌وجو کنید)' : ''}`
    : '';

  return page({
    title: 'پرونده‌ها',
    wide: true,
    body: `<div class="row"><h1>پرونده‌ها</h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="lead">همهٔ پرونده‌های متقاضیان از Supabase. با وضعیت فیلتر کنید یا با کد پرونده، نام، ایمیل یا شمارهٔ تماس جست‌وجو کنید.</p>
${alertBox(error)}
<form class="filters" method="get" action="/panel/cases">
  <div>
    <label for="q">جست‌وجو</label>
    <input id="q" name="q" value="${escapeHtml(filters.q || '')}" placeholder="کد، نام، ایمیل یا تلفن" maxlength="80">
  </div>
  <div>
    <label for="status">وضعیت</label>
    <select id="status" name="status">${statusOptions}</select>
  </div>
  <div><button type="submit">اعمال فیلتر</button></div>
</form>
<div class="chips"><a class="chip" href="/panel/cases/new">+ پروندهٔ جدید</a>${chips}</div>
${countLine ? `<p class="muted" style="margin:2px 0 0">${countLine}</p>` : ''}
${rows.length
    ? `<div class="tbl-wrap"><table><thead><tr><th>کد</th><th>متقاضی</th><th>مسیر</th><th>وضعیت</th><th>اولویت</th><th>کارشناس</th><th>آخرین به‌روزرسانی</th></tr></thead><tbody>${tableRows}</tbody></table></div>`
    : `<div class="empty">پرونده‌ای با این فیلتر پیدا نشد.${filters.q || filters.status ? ' فیلتر را پاک کنید یا واژهٔ دیگری امتحان کنید.' : ''}</div>`}
<p class="muted"><a href="/panel">بازگشت به داشبورد</a></p>`,
  });
}

function detailPage({ application, applicant, user, statuses, logs, expert, notice = '' }) {
  const st = STATUS_KEYS.has(application.status) ? ` st-${application.status}` : '';
  const statusRows = statuses.map((row) => `<tr>
    <td>${escapeHtml(statusLabel(row.to_status))}</td>
    <td>${escapeHtml(statusLabel(row.from_status))}</td>
    <td>${escapeHtml(row.reason || '—')}</td>
    <td class="num">${escapeHtml(formatDate(row.created_at))}</td>
  </tr>`).join('');

  const logRows = logs.map((row) => `<tr>
    <td><code>${escapeHtml(row.action)}</code></td>
    <td>${escapeHtml(row.actor_role || '—')}</td>
    <td>${escapeHtml(formatDate(row.created_at))}</td>
  </tr>`).join('');

  return page({
    title: `پروندهٔ ${application.code}`,
    wide: true,
    body: `<div class="row"><h1>پروندهٔ <span dir="ltr">${escapeHtml(application.code)}</span></h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="lead"><span class="st${st}">${escapeHtml(statusLabel(application.status))}</span> · ${escapeHtml(routeLabel(application.route_key))} · اولویت ${escapeHtml(priorityLabel(application.priority))}</p>
${alertBox(notice, 'ok')}

<h2>متقاضی</h2>
<div class="kv">
  ${kv('نام و نام خانوادگی', (user && user.full_name) || '—')}
  ${kv('ایمیل', (user && user.email) || '—')}
  ${kv('تلفن', (user && user.phone) || '—')}
  ${kv('ملیت', (applicant && applicant.nationality) || '—')}
  ${kv('تاریخ تولد', (applicant && applicant.birth_date) || '—')}
  ${kv('کشور محل اقامت', (applicant && applicant.current_country) || '—')}
</div>
${applicant && applicant.notes ? `<p class="muted">یادداشت متقاضی: ${escapeHtml(applicant.notes)}</p>` : ''}

<h2>مشخصات پرونده</h2>
<div class="kv">
  ${kv('مسیر مهاجرتی', routeLabel(application.route_key))}
  ${kv('وضعیت', statusLabel(application.status))}
  ${kv('اولویت', priorityLabel(application.priority))}
  ${kv('کارشناس مسئول', expert ? (expert.full_name || expert.email) : 'تخصیص نیافته')}
  ${kv('تاریخ ثبت', formatDate(application.created_at))}
  ${kv('تاریخ ثبت‌شدن', formatDate(application.submitted_at))}
  ${kv('آخرین به‌روزرسانی', formatDate(application.updated_at))}
</div>

<h2>تاریخچهٔ وضعیت</h2>
${statuses.length
    ? `<div class="tbl-wrap"><table><thead><tr><th>وضعیت جدید</th><th>از وضعیت</th><th>دلیل</th><th>زمان</th></tr></thead><tbody>${statusRows}</tbody></table></div>`
    : '<p class="muted">هنوز تغییر وضعیتی ثبت نشده است.</p>'}

<h2>گزارش فعالیت</h2>
${logs.length
    ? `<div class="tbl-wrap"><table><thead><tr><th>عمل</th><th>نقش</th><th>زمان</th></tr></thead><tbody>${logRows}</tbody></table></div>`
    : '<p class="muted">فعالیتی برای این پرونده ثبت نشده است.</p>'}

<p class="muted"><a href="/panel/cases">بازگشت به فهرست پرونده‌ها</a> · <a href="/panel">داشبورد</a></p>`,
  });
}

function notFoundPage(code) {
  return page({
    title: 'پرونده پیدا نشد',
    body: `<h1>پرونده پیدا نشد</h1>
<p class="lead">پرونده‌ای با کد <span dir="ltr">${escapeHtml(code)}</span> در دیتابیس نیست. ممکن است کد اشتباه تایپ شده باشد.</p>
<p class="muted"><a href="/panel/cases">بازگشت به فهرست پرونده‌ها</a></p>`,
  });
}

function codePrefix() {
  return `OT-${new Date().getUTCFullYear()}-`;
}

function randomCode() {
  return codePrefix() + crypto.randomBytes(3).toString('hex').toUpperCase();
}

/* ساخت حساب با Admin API سوپابیس؛ رمز تصادفی و بدون ارسال ایمیل. */
async function createAuthUser({ email, fullName, phone }) {
  const { url, serviceKey } = panelConfig();
  const password = crypto.randomBytes(24).toString('base64url') + 'Aa1!';
  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone: phone || null, source: 'panel-case-form' },
    }),
    signal: AbortSignal.timeout(12000),
  });

  const text = await response.text();
  let payload = {};
  if (text) {
    try { payload = JSON.parse(text); } catch { payload = {}; }
  }

  if (!response.ok) {
    const already = response.status === 422 || /already|exists|registered/i.test(payload.msg || payload.message || '');
    const error = new Error(already
      ? 'این ایمیل در Authentication وجود دارد ولی پروفایلش در public.users نیست.'
      : 'ساخت حساب متقاضی انجام نشد.');
    error.code = already ? 'auth_exists' : 'auth_failed';
    error.status = response.status;
    throw error;
  }

  if (!payload.id) throw Object.assign(new Error('پاسخ ساخت حساب شناسه ندارد.'), { code: 'auth_failed' });
  return payload.id;
}

async function deleteAuthUser(userId) {
  const { url, serviceKey } = panelConfig();
  try {
    await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    /* پاک‌سازی تلاشِ بهتر-effort است؛ خطای آن نباید خطای اصلی را بپوشاند. */
  }
}

/*
 * ثبت پرونده در چهار جدول. Data API تراکنش بین درخواست‌ها ندارد، پس هر رکوردی
 * که در همین درخواست ساخته شود در cleanup نگه داشته می‌شود و در صورت شکست
 * پاک می‌شود تا پروندهٔ نیمه‌کاره نماند.
 */
async function createCase({ session, values, req }) {
  const db = createPanelDb();
  const created = { userId: null, authUserId: null, applicantId: null };

  try {
    /* ۱) کاربر */
    let user = null;
    const existingUsers = await db.select('users', {
      select: 'id,email,full_name',
      filter: { email: values.email },
      limit: 1,
    });
    if (Array.isArray(existingUsers) && existingUsers.length) user = existingUsers[0];

    if (!user) {
      const authUserId = await createAuthUser({
        email: values.email,
        fullName: values.full_name,
        phone: values.phone,
      });
      created.authUserId = authUserId;

      const inserted = await db.insert('users', {
        id: authUserId,
        email: values.email,
        full_name: values.full_name,
        phone: values.phone || null,
      });
      user = (Array.isArray(inserted) ? inserted[0] : inserted);
      created.userId = authUserId;
    }

    /* نقش متقاضی برای دسترسی‌های RLS همان حساب. */
    const applicantRole = await db.select('roles', { select: 'id', filter: { key: 'applicant' }, limit: 1 });
    if (Array.isArray(applicantRole) && applicantRole.length) {
      await db.insert('user_roles', { user_id: user.id, role_id: applicantRole[0].id }, {
        onConflict: 'user_id,role_id',
        returning: false,
      });
    }

    /* ۲) متقاضی */
    let applicant = null;
    const existingApplicants = await db.select('applicants', {
      select: 'id',
      filter: { user_id: user.id },
      limit: 1,
    });
    if (Array.isArray(existingApplicants) && existingApplicants.length) applicant = existingApplicants[0];

    if (!applicant) {
      const inserted = await db.insert('applicants', {
        user_id: user.id,
        nationality: values.nationality || null,
        birth_date: values.birth_date || null,
        current_country: values.current_country || null,
        target_route: values.route_key,
        notes: values.notes || null,
      });
      applicant = (Array.isArray(inserted) ? inserted[0] : inserted);
      created.applicantId = applicant.id;
    }

    /* ۳) پرونده؛ کد یکتا با تلاش دوباره در صورت برخورد. */
    let application = null;
    for (let attempt = 0; attempt < 4 && !application; attempt += 1) {
      try {
        const inserted = await db.insert('applications', {
          code: randomCode(),
          applicant_id: applicant.id,
          route_key: values.route_key,
          status: 'draft',
          priority: Number(values.priority),
        });
        application = (Array.isArray(inserted) ? inserted[0] : inserted);
      } catch (error) {
        if (error.code !== '23505' || attempt === 3) throw error;
      }
    }
    if (!application) throw Object.assign(new Error('ساخت پرونده انجام نشد.'), { code: 'insert_failed' });

    /* ۴) وضعیت اولیه و گزارش فعالیت. اگر کاربر پنل در public.users نباشد،
       ستون‌های ارجاع‌دار خالی می‌مانند تا ثبت پرونده شکست نخورد. */
    const actorRows = await db.select('users', { select: 'id', filter: { id: session.sub }, limit: 1 });
    const actorId = Array.isArray(actorRows) && actorRows.length ? session.sub : null;

    await db.insert('application_statuses', {
      application_id: application.id,
      from_status: null,
      to_status: 'draft',
      changed_by: actorId,
      reason: 'ایجاد پرونده از فرم پنل',
    }, { returning: false });

    await db.insert('activity_logs', {
      actor_id: actorId,
      actor_role: Array.isArray(session.roles) ? session.roles.join(',') : null,
      action: 'application.create',
      entity_type: 'application',
      entity_id: application.id,
      ip: clientIp(req),
      user_agent: String(req.headers['user-agent'] || '').slice(0, 300),
      meta: {
        code: application.code,
        route_key: values.route_key,
        priority: Number(values.priority),
        applicant_id: applicant.id,
        user_created: Boolean(created.userId),
      },
    }, { returning: false });

    return {
      code: application.code,
      routeKey: values.route_key,
      priorityLabel: (PRIORITIES.find((item) => item.key === values.priority) || {}).label || '',
      fullName: values.full_name,
      email: values.email,
      userCreated: Boolean(created.userId),
    };
  } catch (error) {
    /* پاک‌سازی به ترتیب وابستگی: متقاضی، پروفایل، حساب Auth. */
    if (created.applicantId) {
      try { await db.remove('applicants', { id: created.applicantId }); } catch { /* best effort */ }
    }
    if (created.userId) {
      try { await db.remove('users', { id: created.userId }); } catch { /* best effort */ }
    }
    if (created.authUserId) await deleteAuthUser(created.authUserId);
    throw error;
  }
}

function failureMessage(error) {
  if (!error) return 'ثبت پرونده انجام نشد.';
  if (error.code === 'auth_exists') return error.message;
  if (error.code === '42P01' || error.code === 'PGRST205' || error.status === 404) {
    return 'جدول‌های پنل پیدا نشدند. ابتدا panel/schema.sql را در Supabase اجرا کنید.';
  }
  if (error.status === 401 || error.status === 403) {
    return 'Data API درخواست را رد کرد. کلید service_role و سیاست‌های RLS را بررسی کنید.';
  }
  if (error.code === '23503') return 'ارجاع یکی از رکوردها معتبر نیست؛ اسکیمای پنل را دوباره بررسی کنید.';
  return 'ثبت پرونده انجام نشد. جزئیات در لاگ سرور است.';
}

export function createCasesRouter() {
  const router = express.Router();

  const guard = (req, res, next) => {
    const session = readSession(req.headers.cookie);
    if (!session) return res.redirect(303, '/panel/login');
    /* پرونده‌ها دادهٔ شخصی دارند؛ فقط نقش‌های دارای مجوز «cases».
       نویسنده (author) عمداً به این بخش دسترسی ندارد. */
    if (!can(session.roles, 'cases')) {
      return res.status(403).send(page({ title: 'دسترسی', body: '<h1>دسترسی ندارید</h1><p class="lead">این بخش فقط برای کارشناسان و مدیران است.</p>' }));
    }
    const missing = missingPanelVars();
    if (missing.length) {
      return res.status(503).send(page({
        title: 'پنل تنظیم نشده',
        body: `<h1>پنل هنوز وصل نشده است</h1><p class="alert">این متغیرها تنظیم نشده‌اند: ${missing.map((name) => `<code>${escapeHtml(name)}</code>`).join('، ')}</p><p class="muted">راهنما: <code>files/راهنمای-اجرای-اسکیما-پنل.md</code></p>`,
      }));
    }
    req.panelSession = session;
    next();
  };

  router.get('/new', guard, (req, res) => {
    const created = cleanText(req.query.created, 32);
    const notice = created
      ? `پروندهٔ ${created} ثبت شد.`
      : (req.query.saved === '1' ? 'پرونده ثبت شد.' : '');
    res.send(formPage({ session: req.panelSession, notice }));
  });

  router.get('/', guard, async (req, res) => {
    const q = cleanText(req.query.q, 80);
    const requested = cleanText(req.query.status, 24);
    const status = STATUS_KEYS.has(requested) ? requested : '';
    try {
      const rows = await loadCaseList({ status, q });
      res.send(listPage({ rows, filters: { status, q } }));
    } catch (error) {
      console.error('[panel] case list failed:', error && (error.stack || error.message));
      res.status(500).send(listPage({
        rows: [],
        filters: { status, q },
        error: readFailureMessage(error),
      }));
    }
  });

  router.get('/:code', guard, async (req, res) => {
    const code = cleanText(req.params.code, 40);
    try {
      const detail = await loadCaseDetail(code);
      if (!detail) return res.status(404).send(notFoundPage(code));
      return res.send(detailPage({
        ...detail,
        notice: req.query.created ? 'پرونده ثبت شد.' : '',
      }));
    } catch (error) {
      console.error('[panel] case detail failed:', error && (error.stack || error.message));
      return res.status(500).send(page({
        title: 'خطا در خواندن پرونده',
        body: `<h1>خواندن پرونده انجام نشد</h1>
<p class="alert">${escapeHtml(readFailureMessage(error))}</p>
<p class="muted"><a href="/panel/cases">بازگشت به فهرست پرونده‌ها</a></p>`,
      }));
    }
  });

  router.post('/', guard, async (req, res) => {
    if (!isSameOrigin(req)) return res.status(403).send(formPage({ session: req.panelSession, message: 'درخواست از مبدأ نامعتبر رد شد.' }));

    const ip = clientIp(req);
    if (createRateLimited(ip)) {
      return res.status(429).send(formPage({ session: req.panelSession, message: 'تعداد پرونده‌های ساخته‌شده در یک ساعت زیاد بوده است. کمی بعد امتحان کنید.' }));
    }

    const { values, errors } = validate(req.body || {});
    if (Object.keys(errors).length) {
      return res.status(400).send(formPage({ session: req.panelSession, values, errors, message: 'چند فیلد نیاز به اصلاح دارد.' }));
    }

    try {
      const result = await createCase({ session: req.panelSession, values, req });
      noteCreate(ip);
      console.log(`[panel] case created ${result.code} by ${req.panelSession.email || req.panelSession.sub}`);
      return res.redirect(303, `/panel/cases/${encodeURIComponent(result.code)}?created=1`);
    } catch (error) {
      console.error('[panel] case create failed:', error && (error.stack || error.message));
      return res.status(500).send(formPage({ session: req.panelSession, values, message: failureMessage(error) }));
    }
  });

  return router;
}

export { ROUTES, STATUSES, validate };
