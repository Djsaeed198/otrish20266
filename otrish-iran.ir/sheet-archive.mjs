/**
 * آرشیو پایدار پنل در Google Sheet
 * ─────────────────────────────────
 * وقتی OTRISH_SHEETS_WEBHOOK_URL تنظیم شده باشد، هر درخواست جدید و هر ثبت
 * کسب‌وکار در شیت گوگل هم ذخیره می‌شود. هنگام بالا آمدن سرور (و بعد از هر
 * انتشار که پایگاه دادهٔ محلی پاک می‌شود) ردیف‌های شیت دوباره در پایگاه دادهٔ
 * محلی بازسازی می‌شوند تا سابقه در پنل دیده شود.
 *
 * پروتکل: GET به همان آدرس /exec اسکریپت با پارامترهای
 *   secret، action (ping|list|append|mark|delete) و payload (base64url از JSON)
 * دلیل GET: درخواست POST به Apps Script با ریدایرکت ۳۰۲ به GET تبدیل می‌شود و
 * بدنهٔ درخواست از دست می‌رود.
 */

const WEBHOOK_URL = String(process.env.OTRISH_SHEETS_WEBHOOK_URL || '').trim();
const WEBHOOK_SECRET = String(
  process.env.OTRISH_SHEETS_WEBHOOK_SECRET || 'd92b3df5a992d43b4affbe863c06efb4c846b98ba16b064d'
).trim();

const STATUS_LABELS = { ok: 'شرایط امیدوارکننده', warn: 'قابل بررسی', no: 'نیازمند بازنگری' };
const STATUS_VALUES = { 'شرایط امیدوارکننده': 'ok', 'قابل بررسی': 'warn', 'نیازمند بازنگری': 'no' };
const FOLLOW_LABELS = { new: 'جدید', progress: 'در حال پیگیری', done: 'انجام‌شده' };
const FOLLOW_VALUES = { 'جدید': 'new', 'در حال پیگیری': 'progress', 'انجام‌شده': 'done' };

const SYNC_INTERVAL_MS = 60 * 1000;
let lastSyncAt = 0;
let lastSyncResult = null;
let inflightSync = null;

export function archiveEnabled() {
  if (!WEBHOOK_URL) return false;
  return /^https:\/\//.test(WEBHOOK_URL) || /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(WEBHOOK_URL);
}

export function archiveStatus() {
  return { configured: archiveEnabled(), lastSyncAt, lastSync: lastSyncResult };
}

function encodePayload(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

async function callArchive(action, payload) {
  if (!archiveEnabled()) throw new Error('not_configured');
  const url = new URL(WEBHOOK_URL);
  url.searchParams.set('secret', WEBHOOK_SECRET);
  url.searchParams.set('action', action);
  if (payload) url.searchParams.set('payload', encodePayload(payload));

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000)
  });
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!data || data.success !== true) {
    throw new Error(`archive ${action} failed: HTTP ${response.status} ${String(text || '').slice(0, 120)}`);
  }
  return data;
}

function isoDate(value) {
  const ms = Number(value);
  const date = Number.isFinite(ms) && ms > 0 ? new Date(ms) : new Date();
  return date.toISOString();
}

function parseDate(value) {
  if (typeof value === 'number' && value > 0) {
    // تاریخ گوگل‌شیت می‌تواند به‌صورت سریال روز باشد
    if (value > 20000 && value < 80000) return Math.round(value * 86400 * 1000);
    return Math.round(value);
  }
  const text = String(value || '').trim();
  if (!text) return Date.now();
  const parsed = Date.parse(text);
  if (Number.isFinite(parsed)) return parsed;
  const persian = text.replace(/[۰-۹]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d) >= 0 ? d : d);
  const second = Date.parse(persian);
  return Number.isFinite(second) ? second : Date.now();
}

function text(value, max = 400) {
  return String(value == null ? '' : value).replace(/[\u200c]/g, '\u200c').slice(0, max);
}

function intOrNull(value) {
  if (value === '' || value == null) return null;
  const n = Number(String(value).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? Math.round(n) : null;
}

function trimProfile(profile) {
  const raw = String(profile || '');
  if (raw.length <= 900) return raw;
  return raw.slice(0, 900) + '…';
}

export function requestSheetValues(row) {
  return {
    'کد': text(row.code, 40),
    'تاریخ': isoDate(row.created_at),
    'نام': text(row.name, 120),
    'تلفن': text(row.phone, 24),
    'مسیر': text(row.route_title || row.route, 160),
    'وضعیت مسیر': STATUS_LABELS[row.status] || '',
    'امتیاز': row.score == null ? '' : row.score,
    'نیاز': row.need == null ? '' : row.need,
    'مدارک ناقص': row.docs_missing == null ? '' : row.docs_missing,
    'پیام': text(row.message, 1000),
    'پروفایل': trimProfile(row.profile),
    'وضعیت پیگیری': FOLLOW_LABELS[row.follow_state] || FOLLOW_LABELS.new
  };
}

export function needSheetValues(row) {
  return {
    'کد': text(row.code, 40),
    'تاریخ': isoDate(row.created_at),
    'نام کسب‌وکار': text(row.business, 160),
    'دسته‌بندی': text(row.category, 120),
    'شهر': text(row.city, 80),
    'نشانی': text(row.address, 300),
    'تلفن': text(row.phone, 40),
    'وب‌سایت': text(row.website, 200),
    'ایمیل': text(row.email, 120),
    'پیام': text(row.message, 1000),
    'وضعیت پیگیری': FOLLOW_LABELS[row.follow_state] || FOLLOW_LABELS.new
  };
}

export async function archiveRequest(row) {
  if (!archiveEnabled()) return { ok: false, reason: 'not_configured' };
  return callArchive('append', { tab: 'requests', values: requestSheetValues(row) });
}

/* «ثبت کسب‌وکار» و «ورود پس از اتریش» در سند «فرم‌های دیگر» ثبت می‌شوند تا
   با ردیف‌های فرم ارزیابی قاطی نشوند. */
const FORMS_SHEET_ID = String(
  process.env.OTRISH_FORMS_SHEET_ID || '1DCX-MzGJHxSVmLda5MFm4HV5I-HTcEDx3-RSWm0sgfE'
).trim();
const NEEDS_SHEET_TAB = 'ثبت کسب و کار';
const AFTER_ARRIVAL_SHEET_TAB = 'ورود پس از اتریش';

function archiveTarget(tab) {
  if (tab === 'needs') return { spreadsheetId: FORMS_SHEET_ID, tab: NEEDS_SHEET_TAB };
  if (tab === 'after-arrival') return { spreadsheetId: FORMS_SHEET_ID, tab: AFTER_ARRIVAL_SHEET_TAB };
  return { tab };
}

export async function archiveNeed(row) {
  if (!archiveEnabled()) return { ok: false, reason: 'not_configured' };
  return callArchive('append', { ...archiveTarget('needs'), values: needSheetValues(row) });
}

export async function archiveAfterArrival(row) {
  if (!archiveEnabled()) return { ok: false, reason: 'not_configured' };
  return callArchive('append', { ...archiveTarget('after-arrival'), values: afterArrivalSheetValues(row) });
}

export async function markArchived(tab, code, state) {
  if (!archiveEnabled() || !code) return { ok: false, reason: 'not_configured' };
  return callArchive('mark', { ...archiveTarget(tab), code: String(code).toUpperCase(), state: FOLLOW_LABELS[state] || FOLLOW_LABELS.new });
}

export async function deleteArchived(tab, code) {
  if (!archiveEnabled() || !code) return { ok: false, reason: 'not_configured' };
  return callArchive('delete', { ...archiveTarget(tab), code: String(code).toUpperCase() });
}

function afterArrivalSheetValues(row) {
  return {
    'کد': text(row.code, 40),
    'تاریخ': isoDate(row.created_at || row.createdAt),
    'نام': text(row.name, 120),
    'تلفن': text(row.phone, 24),
    'شهر': text(row.city, 80),
    'خدمت': text(row.service, 160),
    'صفحه': text(row.path || row.source, 200),
    'وضعیت پیگیری': FOLLOW_LABELS[row.follow_state || row.follow] || FOLLOW_LABELS.new
  };
}

function requestRowFromSheet(item) {
  const code = String(item['کد'] || '').trim().toUpperCase();
  if (!code) return null;
  const profile = String(item['پروفایل'] || '');
  return {
    code,
    name: text(item['نام'], 120) || '—',
    phone: text(item['تلفن'], 24),
    route: null,
    route_title: text(item['مسیر'], 160),
    status: STATUS_VALUES[String(item['وضعیت مسیر'] || '').trim()] || '',
    score: intOrNull(item['امتیاز']),
    need: intOrNull(item['نیاز']),
    docs_missing: intOrNull(item['مدارک ناقص']),
    message: text(item['پیام'], 1000),
    profile,
    follow_state: FOLLOW_VALUES[String(item['وضعیت پیگیری'] || '').trim()] || 'new',
    created_at: parseDate(item['تاریخ']),
    ip: null,
    ua: null
  };
}

function needRowFromSheet(item) {
  const code = String(item['کد'] || '').trim().toUpperCase();
  if (!code) return null;
  return {
    code,
    business: text(item['نام کسب‌وکار'], 160) || '—',
    category: text(item['دسته‌بندی'], 120),
    city: text(item['شهر'], 80),
    address: text(item['نشانی'], 300),
    phone: text(item['تلفن'], 40),
    website: text(item['وب‌سایت'], 200),
    email: text(item['ایمیل'], 120),
    message: text(item['پیام'], 1000),
    follow_state: FOLLOW_VALUES[String(item['وضعیت پیگیری'] || '').trim()] || 'new',
    created_at: parseDate(item['تاریخ']),
    ip: null,
    ua: null
  };
}

/**
 * ردیف‌های شیت را در پایگاه دادهٔ محلی بازسازی می‌کند (فقط ردیف‌های غایب).
 * بعد از هر انتشار که پایگاه دادهٔ محلی خالی می‌شود، پنل دوباره پر می‌شود.
 */
export async function syncArchiveToDb(db, { force = false } = {}) {
  if (!archiveEnabled()) return { ok: false, reason: 'not_configured' };
  if (!force && lastSyncResult && Date.now() - lastSyncAt < SYNC_INTERVAL_MS) {
    return { ...lastSyncResult, cached: true };
  }
  if (inflightSync) return inflightSync;

  inflightSync = (async () => {
    const created = { requests: 0, needs: 0 };
    try {
      const data = await callArchive('list');

      for (const item of Array.isArray(data.requests) ? data.requests : []) {
        const row = requestRowFromSheet(item);
        if (!row) continue;
        const existing = await db.findRequestByCode(row.code).catch(() => null);
        if (existing) continue;
        try {
          const inserted = await db.insertRequest(row);
          if (row.follow_state && row.follow_state !== 'new' && inserted && inserted.lastId) {
            await db.setFollowState(inserted.lastId, row.follow_state).catch(() => {});
          }
          created.requests += 1;
        } catch (error) {
          if (!/unique|duplicate/i.test(String(error && error.message))) throw error;
        }
      }

      const knownNeeds = new Set(
        (await db.listNeedsSubmissions(5000).catch(() => [])).map((row) => String(row.code || '').toUpperCase())
      );
      for (const item of Array.isArray(data.needs) ? data.needs : []) {
        const row = needRowFromSheet(item);
        if (!row || knownNeeds.has(row.code)) continue;
        try {
          await db.insertNeedsSubmission(row);
          knownNeeds.add(row.code);
          created.needs += 1;
        } catch (error) {
          if (!/unique|duplicate/i.test(String(error && error.message))) throw error;
        }
      }

      lastSyncAt = Date.now();
      lastSyncResult = { ok: true, created };
      console.log(`[sheet-archive] restored ${created.requests} requests, ${created.needs} business submissions`);
      return lastSyncResult;
    } catch (error) {
      lastSyncAt = Date.now();
      lastSyncResult = { ok: false, error: String((error && error.message) || error).slice(0, 200) };
      console.warn('[sheet-archive] sync failed:', lastSyncResult.error);
      return lastSyncResult;
    } finally {
      inflightSync = null;
    }
  })();

  return inflightSync;
}
