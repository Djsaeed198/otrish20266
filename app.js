/* میزبان چابکان مسیر server.js را «دائمی» نگه می‌دارد و در انتشار بازنویسی نمی‌کند؛
   نسخهٔ اجراییِ منتشرشده app.js است. این دو فایل را هم‌زمان به‌روز نگه دارید. */
/**
 * اتریش‌نشین — سامانه ارزیابی و پنل مدیریت درخواست‌ها
 * اجرای Node.js (سازگار با هاست Node چابکان)
 *
 * متغیرهای محیطی:
 *   ADMIN_USER       نام کاربری مدیر (پیش‌فرض: admin)
 *   ADMIN_PASSWORD   رمز مدیر (الزامی)
 *   PORT             پورت (پیش‌فرض 3000)
 *   MONGODB_URI      آدرس اتصال MongoDB Atlas (اختیاری)
 *   DB_HOST / DB_PORT / DB_USERNAME / DB_PASSWORD / DB_DATABASE   اتصال MySQL (اختیاری)
 *   DB_FILE          مسیر فایل SQLite (پیش‌فرض data/app.db)
 *   COOKIE_SECURE    پیش‌فرض true؛ برای اجرای محلی روی http مقدار false بدهید
 */
import './env.js';
/* تنظیم مرکزی دامنهٔ رسمی؛ canonical و نقشهٔ سایت فقط از همین میزبان ساخته می‌شوند. */
import { SITE_HOST, SITE_ORIGIN, WWW_HOST, NEWS_SITE } from './site-config.mjs';
/* پنل پرونده‌محور (فاز ۱): اتصال Data API هنگام راه‌اندازی تأیید می‌شود. */
import { bootPanelHealth } from './panel/health-boot.mjs';
import { createPanelRouter } from './panel/routes.mjs';
import { handleTelegramWebhook, initTelegramBot, telegramStatus } from './otrish-telegram.mjs';
import express from 'express';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from './db.js';
import { injectPageTags } from './page-tags.mjs';
import { injectSeoToHtml, getPageSeo } from './dia-co.ir/dia-seo.mjs';
import { injectEngagement, buildEngagementSection, isEngagementPath } from './dia-co.ir/dia-engagement.mjs';
import { PILLAR_ROUTES } from './dia-co.ir/dia-pillar-pages.mjs';
import { COUNTRY_PAGES } from './dia-co.ir/dia-country-pages.mjs';
import { resolveDiaLegacyTarget } from './dia-co.ir/dia-legacy-redirects.mjs';
import { sidebarCss, sidebarHtml, sidebarScript } from './otrish-iran.ir/sidebar.mjs';
import {
  appendDiaLeadToSheet,
  appendDiaLeadToWebhook,
  diaExportKeyMatches,
  diaLeadCsv,
  diaLeadsXlsx,
  diaWeeklyXlsx,
  computeDiaAssessmentScore,
  diaLeadKindFromBody,
  getDiaSheetsConfig,
  getDiaSheetsStatus,
  getDiaSheetsWebhookConfig,
  sendDiaContactEmail,
  sendDiaNewsletterWelcomeEmail,
} from './dia-co.ir/dia-leads.mjs';
import {
  SEO_AUDIT_SITES,
  runSiteAudit,
  readAuditReport,
  writeAuditReport,
} from './seo-site-audit.mjs';
import {
  archiveAfterArrival,
  archiveEnabled,
  archiveNeed,
  archiveRequest,
  deleteArchived,
  markArchived,
  syncArchiveToDb
} from './otrish-iran.ir/sheet-archive.mjs';
import { lscache, pageCache, gzipCompress, precompressed, purgePageCache, getPageCacheStats } from './edge-cache.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/* هر دامنه پوشهٔ هم‌نام خودش را دارد و فایل‌های آن دامنه داخل همان پوشه است؛
   کد مشترک سرور (app.js و ماژول‌های ریشه) در ریشهٔ برنامه می‌ماند. */
const DOMAIN_DIRS = {
  otrish: 'otrish-iran.ir',
  alman: 'alman-iran.ir',
  dia: 'dia-co.ir',
  spain: 'spain-iran.ir',
  em: 'european-machinery.ir',
  greece: 'greece-iran.ir',
};
const PUBLIC_DIR = path.join(__dirname, DOMAIN_DIRS.otrish, 'public');
/* فایل‌های مخصوص هر دامنه که هنوز در ریشهٔ برنامه مانده‌اند به پوشهٔ همان دامنه
   منتقل می‌شوند؛ فقط کد مشترک در ریشه می‌ماند. این کار idempotent است. */
const LEGACY_ROOT_MOVES = [
  ['dia-seo.mjs', 'dia-co.ir'],
  ['dia-route-meta.mjs', 'dia-co.ir'],
  ['dia-leads.mjs', 'dia-co.ir'],
  ['dia-articles.json', 'dia-co.ir'],
  ['dia-blog-url-map.json', 'dia-co.ir'],
  ['dia-url-map.json', 'dia-co.ir'],
  ['dia-spa-routes.json', 'dia-co.ir'],
  ['greece-site', 'dia-co.ir'],
  ['sheet-archive.mjs', 'otrish-iran.ir'],
  ['sidebar.mjs', 'otrish-iran.ir'],
  ['server.js', 'otrish-iran.ir'],
];
try {
  for (const [name, dir] of LEGACY_ROOT_MOVES) {
    const from = path.join(__dirname, name);
    if (!fs.existsSync(from)) continue;
    const destDir = path.join(__dirname, dir, '_legacy-root');
    fs.mkdirSync(destDir, { recursive: true });
    const to = path.join(destDir, name);
    if (fs.existsSync(to)) continue;
    fs.renameSync(from, to);
    console.log('[root-cleanup] moved', name, '->', dir + '/_legacy-root/');
  }
} catch (error) {
  console.log('[root-cleanup] failed:', error?.message || error);
}
try {
  const listing = fs.readdirSync(__dirname).map((name) => {
    const full = path.join(__dirname, name);
    const st = fs.statSync(full);
    return { name, dir: st.isDirectory(), size: st.size };
  });
  console.log('[root-listing]', JSON.stringify(listing));
} catch (error) {
  console.log('[root-listing] failed:', error?.message || error);
}

const SESSION_COOKIE = 'asa_admin';
/* عمر نشست مدیر: پیش‌فرض ۲۴ ساعت. مقدار قدیمی ۷ روز بود. */
const SESSION_TTL_MS = Math.max(1, Number(process.env.ADMIN_SESSION_HOURS || 24)) * 60 * 60 * 1000;
const MAX_MESSAGE = 300;
const MAX_ATTEMPTS = 8;
const MAX_POSTS_PER_HOUR = 20;
const MAX_TRACKS_PER_HOUR = 40;
const trackHits = new Map();
const COOKIE_SECURE = process.env.COOKIE_SECURE !== 'false';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
/* احراز هویت دو مرحله‌ای (TOTP) اختیاری است؛ با گذاشتن ADMIN_TOTP_SECRET در
   متغیرهای محیطی فعال می‌شود و بدون آن ورود مثل قبل انجام می‌شود. */
const ADMIN_TOTP_SECRET = String(process.env.ADMIN_TOTP_SECRET || '').replace(/[\s=-]/g, '').toUpperCase();
const ADMIN_MFA_BACKUP_CODE = String(process.env.ADMIN_MFA_BACKUP_CODE || '').trim();

const db = await createDb();
await db.init();

/* سابقهٔ پنل از شیت گوگل بازیابی می‌شود؛ چون هر انتشار پایگاه دادهٔ محلی را پاک می‌کند. */
syncArchiveToDb(db, { force: true })
  .catch((error) => console.warn('[sheet-archive] boot sync failed:', error?.message || error))
  .then(() => syncMissingAdmissionFiles({ force: true }))
  .catch(() => {});
setInterval(() => { syncMissingAdmissionFiles({ force: true }).catch(() => {}); }, 2 * 60 * 1000);

const app = express();
/* هر پاسخ نسخهٔ زندهٔ سرور را اعلام می‌کند؛ پس با یک curl -I معلوم می‌شود
   انتشار روی سرور اعمال شده یا پاسخ از کش قدیمی آمده است. این هدر پیش از
   کش صفحه گذاشته می‌شود تا پاسخ کش‌شدهٔ حافظه هم آن را داشته باشد. */
app.use((req, res, next) => { res.setHeader('X-Release-Id', RELEASE_ID); next(); });
/* هدرهای امنیتی هم پیش از کش صفحه گذاشته می‌شوند؛ وگرنه پاسخ کش‌شده بدون
   CSP و بقیهٔ هدرها به مرورگر می‌رسد. */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (!ADMIN_PAGE_PATHS.has(req.path)) res.setHeader('Content-Security-Policy', publicCsp());
  next();
});
/* HTTP→HTTPS: همهٔ دامنه‌های تولیدی با ۳۰۱ به نسخهٔ امن می‌روند. مسیر
   سلامت و چالش ACME مستثنا هستند تا سلامت‌سنجی پلتفرم و صدور گواهی
   مختل نشود. www هم در همین یک مرحله به دامنهٔ بدون‌www می‌رود.
   این میدل‌ور باید پیش از کش صفحه ثبت شود؛ وگرنه پاسخ کش‌شدهٔ ۲۰۰ یک
   درخواست HTTPS به درخواست HTTP هم داده می‌شود و ریدایرکت امن انجام نمی‌شود. */
const HTTPS_REDIRECT_EXEMPT = /^\/(?:api\/health|healthz|\.well-known\/acme-challenge\/)/;
app.use((req, res, next) => {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  if (!KNOWN_PRODUCTION_HOSTS.has(rawHost)) return next();
  if (HTTPS_REDIRECT_EXEMPT.test(req.path)) return next();
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const proto = forwarded || req.protocol;
  const isWww = rawHost.startsWith('www.') && KNOWN_PRODUCTION_HOSTS.has(rawHost.slice(4));
  if (proto === 'http' || isWww) {
    const targetHost = isWww ? rawHost.slice(4) : rawHost;
    return res.redirect(301, `https://${targetHost}${req.originalUrl}`);
  }
  return next();
});
/* robots.txt و llms.txt برای خزنده‌ها و ابزارهای بیرونی (از جمله PageSpeed)
   بدون محدودیت مبدأ قابل خواندن باشند. */
app.use((req, res, next) => {
  if (/^\/(?:robots\.txt|llms(?:-full)?\.txt)$/.test(req.path)) res.setHeader('Access-Control-Allow-Origin', '*');
  next();
});
/* کش صفحه پیش از فشرده‌سازی اجرا می‌شود تا بدنهٔ فشردهٔ نهایی را ذخیره کند. */
app.use(pageCache({ maxEntries: 300, maxBytes: 12 * 1024 * 1024, maxEntryBytes: 1024 * 1024 }));
app.use(gzipCompress({ threshold: 1024 }));

/* پاک‌سازی خودکار کش پس از انتشار. چابکان API پاک‌سازی ندارد، ولی LiteSpeed
   هدر X-LiteSpeed-Purge پاسخ پشتیبان را می‌خواند و کش همان صفحه‌ها را دور
   می‌ریزد. توکن از .secrets/cache-purge-token.txt در محیط سرور می‌نشیند. */
app.all('/api/cache-purge', (req, res) => {
  const expected = String(process.env.CACHE_PURGE_TOKEN || '').trim();
  const given = String(req.query.token || req.headers['x-purge-token'] || '').trim();
  if (!expected) return res.status(503).json({ ok: false, reason: 'purge-disabled' });
  if (given !== expected) return res.status(403).json({ ok: false, reason: 'forbidden' });
  purgePageCache();
  trimRuntimeCaches(false);
  gcNow();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-LiteSpeed-Purge', '*');
  return res.json({ ok: true, release: RELEASE_ID, pageCache: getPageCacheStats() });
});

/* آمار کش صفحه برای پایش سرعت؛ با همان توکن مدیریت کش محافظت می‌شود. */
app.get('/api/cache-stats', (req, res) => {
  const expected = String(process.env.CACHE_PURGE_TOKEN || '').trim();
  const given = String(req.query.token || req.headers['x-purge-token'] || '').trim();
  if (!expected) return res.status(503).json({ ok: false, reason: 'disabled' });
  if (given !== expected) return res.status(403).json({ ok: false, reason: 'forbidden' });
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ ok: true, release: RELEASE_ID, ...getPageCacheStats(), memory: processMemorySnapshot(), caches: cacheStatsSnapshot() });
});

/* گزارش خطاهای ۴۰۴: پرشمارترین نشانی‌های شکسته، با همان توکن مدیریتیِ
   پاک‌سازی کش. خروجی برای ساختن ریدایرکت ۳۰۱ استفاده می‌شود. */
app.all('/api/404-report', (req, res) => {
  const expected = String(process.env.CACHE_PURGE_TOKEN || '').trim();
  const given = String(req.query.token || req.headers['x-purge-token'] || '').trim();
  if (!expected) return res.status(503).json({ ok: false, reason: 'disabled' });
  if (given !== expected) return res.status(403).json({ ok: false, reason: 'forbidden' });
  const file = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs', '404.ndjson');
  const counts = new Map();
  let total = 0;
  try {
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean);
    total = lines.length;
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        const key = String(row.path || '').split('?')[0].slice(0, 200);
        if (!key) continue;
        const item = counts.get(key) || { path: key, hits: 0, last: '', ref: '' };
        item.hits += 1;
        if (row.at && row.at > item.last) { item.last = row.at; item.ref = row.ref || item.ref; }
        counts.set(key, item);
      } catch (error) { /* خط خراب نادیده گرفته می‌شود */ }
    }
  } catch (error) {
    return res.json({ ok: true, total: 0, top: [], note: 'log-empty' });
  }
  const top = [...counts.values()].sort((a, b) => b.hits - a.hits).slice(0, 30);
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ ok: true, total, top });
});
app.use(lscache());
app.disable('x-powered-by');
app.set('trust proxy', true);

/* ---------------- بخش مستقل آلمان‌ایران (alman-iran.ir) ----------------
   اپ React/Express آلمان‌ایران در یک پروسهٔ جداگانه روی پورت داخلی اجرا می‌شود
   و فقط درخواست‌های همین دامنه به آن پروکسی می‌شوند. هیچ مسیر یا داده‌ای از
   اتریش‌نشین و دیاکو به این بخش نمی‌رسد. */
/* دامنهٔ تأیید مالکیت در Google Search Console برای alman-iran.ir.
   رکورد CNAME این زیردامنه در DNS ابری چابکان به Google اشاره می‌کند؛ اینجا
   فقط ثبت شده تا درخواست‌های همین میزبان به سایت آلمان‌نشین برسد و به
   پیش‌فرض dia-co.ir نیفتد. */
const ALMAN_VERIFY_HOST = 'n4fugx2dkzjf.alman-iran.ir';
const ALMAN_HOSTS = new Set(['alman-iran.ir', 'www.alman-iran.ir', ALMAN_VERIFY_HOST]);
const ALMAN_PORT = Number(process.env.ALMAN_PORT || 3102);
let almanProcess = null;
let almanStarting = null;

function almanProbe() {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port: ALMAN_PORT, path: '/api/rates', timeout: 600 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
    request.on('error', () => resolve(false));
  });
}

async function ensureAlmanServer() {
  if (!almanProcess || almanProcess.exitCode !== null) {
    almanProcess = spawn(process.execPath, [path.join(__dirname, DOMAIN_DIRS.alman, 'server.mjs')], {
      cwd: path.join(__dirname, DOMAIN_DIRS.alman),
      env: { ...process.env, NODE_ENV: 'production', PORT: String(ALMAN_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    almanProcess.stdout.on('data', (chunk) => console.log('[alman]', String(chunk).trim()));
    almanProcess.stderr.on('data', (chunk) => console.error('[alman]', String(chunk).trim()));
    almanProcess.on('exit', (code, signal) => {
      console.warn(`[alman] server exited code=${code} signal=${signal || ''}`);
      almanProcess = null;
      almanStarting = null;
    });
  }

  if (almanStarting) return almanStarting;
  almanStarting = (async () => {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (await almanProbe()) return true;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error('Alman server did not become ready');
  })();

  try {
    return await almanStarting;
  } catch (error) {
    if (almanProcess) almanProcess.kill('SIGTERM');
    almanProcess = null;
    almanStarting = null;
    throw error;
  }
}

const KNOWN_PRODUCTION_HOSTS = new Set([
  'alman-iran.ir', 'www.alman-iran.ir', 'n4fugx2dkzjf.alman-iran.ir',
  'european-machinery.ir', 'www.european-machinery.ir',
  'spain-iran.ir', 'www.spain-iran.ir',
  'greece-iran.ir', 'www.greece-iran.ir',
  'dia-co.ir', 'www.dia-co.ir',
  'otrish-iran.ir', 'www.otrish-iran.ir',
]);

const PREVIEW_SITE_HOST_MAP = {
  dia: 'dia-co.ir',
  alman: 'alman-iran.ir',
  em: 'european-machinery.ir',
  otrish: 'otrish-iran.ir',
};

/* هر دامنه فقط به llms.txt خودش اشاره می‌کند؛ دامنه‌هایی که چنین فایلی
   ندارند هدر Link نمی‌گیرند تا نشانی اشتباه به خزنده‌ها داده نشود. */
const LLMS_LINK_BY_HOST = {
  'dia-co.ir': 'https://dia-co.ir/llms.txt',
  'www.dia-co.ir': 'https://dia-co.ir/llms.txt',
  'otrish-iran.ir': 'https://otrish-iran.ir/llms.txt',
  'www.otrish-iran.ir': 'https://otrish-iran.ir/llms.txt',
  'european-machinery.ir': 'https://www.european-machinery.ir/llms.txt',
  'www.european-machinery.ir': 'https://www.european-machinery.ir/llms.txt',
};

function resolveEffectiveHost(req) {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  if (KNOWN_PRODUCTION_HOSTS.has(rawHost)) return rawHost;
  const querySite = String(req.query?.__site || '').toLowerCase();
  if (querySite && PREVIEW_SITE_HOST_MAP[querySite]) {
    return PREVIEW_SITE_HOST_MAP[querySite];
  }
  const cookieHeader = String(req.headers.cookie || '');
  const match = cookieHeader.match(/(?:^|;\s*)__preview_site=([a-z]+)/);
  if (match && PREVIEW_SITE_HOST_MAP[match[1]]) {
    return PREVIEW_SITE_HOST_MAP[match[1]];
  }
  return 'dia-co.ir';
}

/* www فقط یک نام تزئینی است: هر درخواستی که با www بیاید یک‌بار و برای همیشه
   با کد ۳۰۱ به دامنهٔ اصلی می‌رود، تا محتوای تکراری ساخته نشود و گوگل فقط
   یک نشانی را ایندکس کند. این قاعده برای همهٔ دامنه‌های سرویس یکسان است. */

/* ---------- «مقالات مرتبط» برای صفحه‌هایی که در زمان اجرا ساخته می‌شوند ----------
 * صفحه‌های مقاله/خبر/hub بلوک خودشان را دارند؛ صفحه‌هایی مثل ارزیابی و
 * میزکار از پوستهٔ SPA سرو می‌شوند و بلوک نداشتند. این تابع پاسخ HTML هر
 * صفحه‌ای جز صفحهٔ اصلی را پیش از ارسال، بیرون از #root تکمیل می‌کند. */
const RELATED_ALL_MARKER = 'id="otrish-related-all"';
const RELATED_ALL_CACHE = new Map();
const RELATED_ALL_EVERGREEN = ['هزینه‌های زندگی', 'بیمه درمانی', 'بانکی', 'اجاره خانه'];

function relatedAllTokens(text) {
  const out = new Set();
  const stop = new Set(['برای', 'اتریش', 'صفحه', 'مقاله', 'راهنمای', 'شرایط', 'خدمات']);
  for (const raw of String(text || '').split(/[^0-9A-Za-z\u0600-\u06FF]+/)) {
    const token = raw.trim().toLowerCase();
    if (token.length >= 3 && !stop.has(token)) out.add(token);
  }
  return out;
}

/* صفحه‌های هابی که مقاله‌های مرتبطشان باید دستی کنترل شود تا مقاله‌های
   غیرهم‌موضوع (مثل هتلداری یا مرخصی والدین) وارد بلوک «مقالات مرتبط» نشوند. */
const RELATED_ALL_OVERRIDES = {
  '/article/تحصیل_در_اتریش_۲۰۲۶': [
    'هزینه_تحصیل_در_اتریش_۲۰۲۶',
    'ویزای_دانشجویی_اتریش_۲۰۲۷_شش_گام_از_پذیرش_تا_سفارت',
    'شرایط_تحصیل_در_دانشگاه\u200cهای_اتریش_بدون_مدرک',
    'پذیرش_دانشگاه_در_اتریش_برای_متقاضیان_بین\u200cالمللی',
    'کار_دانشجویی_در_اتریش_۲۰۲۷_AMS_و_سقف_بیست_ساعت'
  ]
};
function relatedAllOverride(pathname) {
  let decoded = '';
  try { decoded = decodeURIComponent(String(pathname || '')); } catch (e) { decoded = String(pathname || ''); }
  const key = decoded.replace(/\/+$/, '');
  const slugs = RELATED_ALL_OVERRIDES[key];
  if (!slugs) return null;
  const list = (ARTICLE_INDEX && ARTICLE_INDEX.articles) || [];
  const picked = [];
  for (const slug of slugs) {
    const found = list.find((article) => article && article.slug === slug);
    if (found) picked.push(found);
  }
  return picked.length ? picked : null;
}
function relatedAllPicks(pathname, html) {
  const override = relatedAllOverride(pathname);
  if (override) return override.slice(0, 5);
  const list = (ARTICLE_INDEX && ARTICLE_INDEX.articles) || [];
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1];
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [, ''])[1];
  const seed = relatedAllTokens([pathname, title, h1].join(' ').replace(/<[^>]+>/g, ' '));
  const scored = [];
  list.forEach((article, index) => {
    const tokens = relatedAllTokens((article.title || '') + ' ' + (article.slug || ''));
    let score = 0;
    tokens.forEach((token) => { if (seed.has(token)) score += 1; });
    scored.push({ article, score, index });
  });
  const picks = scored.filter((row) => row.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
  if (picks.length) return picks.map((row) => row.article);
  const evergreen = [];
  for (const needle of RELATED_ALL_EVERGREEN) {
    const found = list.find((article) => (article.title || '').includes(needle));
    if (found && !evergreen.includes(found)) evergreen.push(found);
  }
  for (const article of list) {
    if (evergreen.length >= 4) break;
    if (!evergreen.includes(article)) evergreen.push(article);
  }
  return evergreen.slice(0, 4);
}

function relatedAllBlockHtml(pathname, html) {
  const picks = relatedAllPicks(pathname, html);
  if (!picks.length) return '';
  const items = picks.map((article) => (
    '<li style="margin:0 0 10px"><a href="/article/' + encodeURIComponent(article.slug || '') +
    '" style="color:#0e5568;font-weight:700;' +
    'text-decoration:none;border-bottom:1px dashed #b7dbe4">' + escAttr(article.title || article.slug || '') + '</a></li>'
  )).join('');
  /* در صفحه‌های تک‌صفحه‌ای (مثل /service-finder) تا وقتی React داخل #root چیزی
     نساخته، این بخش در بالای صفحه و زیر #root خالی دیده می‌شد و با رندر React
     به پایین صفحه می‌پرید (CLS ۱٫۰۴). با CSS و بدون اسکریپت اضافه، تا خالی‌بودن
     #root پنهان می‌ماند و بعد در جای نهایی خودش (زیر محتوای اصلی) ظاهر می‌شود. */
  return '\n<section ' + RELATED_ALL_MARKER + ' dir="rtl" aria-label="مقالات مرتبط" style="max-width:900px;' +
    'margin:34px auto 40px;padding:20px 22px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7;' +
    'font-family:Vazirmatn,system-ui,sans-serif">' +
    '<style>body:has(#root:empty) #otrish-related-all{display:none!important}</style>' +
    '<noscript><style>body #otrish-related-all{display:block!important}</style></noscript>' +
    '<h2 style="margin:0 0 6px;font-size:17px;color:#102a2e">' +
    'مقالات مرتبط</h2><p style="margin:0 0 12px;font-size:13px;line-height:1.9;color:#5b6b71">' +
    'ادامهٔ این مسیر را در این مقاله‌ها بخوانید:</p><ul style="margin:0;padding:0;list-style:none">' + items +
    '</ul><p style="margin:14px 0 0;font-size:13px"><a href="/articles" style="color:#9a3412;font-weight:700;' +
    'text-decoration:none">همهٔ مقاله‌ها ←</a> &nbsp;·&nbsp; <a href="/assessment/" style="color:#9a3412;font-weight:700;' +
    'text-decoration:none">' +
    'ارزیابی رایگان اقامت ←</a></p></section>\n';
}

function withRelatedAllBlock(html, pathname) {
  if (typeof html !== 'string' || !html.includes('</body>')) return html;
  if (html.includes(RELATED_ALL_MARKER) || html.includes('otr-rel-slot') || html.includes('otrish-inline-related')) return html;
  if (pathname === '/' || pathname === '/index.html') return html;
  const cached = RELATED_ALL_CACHE.get(pathname);
  if (cached) return html.replace('</body>', cached + '</body>');
  const block = relatedAllBlockHtml(pathname, html);
  if (!block) return html;
  if (RELATED_ALL_CACHE.size >= 200) RELATED_ALL_CACHE.clear();
  RELATED_ALL_CACHE.set(pathname, block);
  return html.replace('</body>', block + '</body>');
}

app.use((req, res, next) => {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  if (!rawHost.startsWith('www.')) return next();
  const bareHost = rawHost.slice(4);
  if (!KNOWN_PRODUCTION_HOSTS.has(bareHost)) return next();
  return res.redirect(301, `https://${bareHost}${req.originalUrl}`);
});

/* صفحات مدیریتی نباید در قاب سایت دیگری یا موتور جست‌وجو دیده شوند و
   نباید هیچ منبع خارجی جز فونت را بارگذاری کنند. */
const ADMIN_PAGE_PATHS = new Set(['/admin.html', '/admin', '/admin/news', '/admin/news/', '/track.html', '/workspace-admin.html', '/seo-analyzer', '/seo-analyzer.html', '/seo-analyzer/dia', '/seo-analyzer/dia/', '/assessment/admin.html', '/assessment/track.html']);
const ADMIN_PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests"
].join('; ');

/* --------------------------------------------------------------------------
   CSP واقعی (نه فقط گزارش): اسکریپت درون‌صفحه‌ای فقط با هش دقیق اجرا می‌شود.
   'unsafe-inline' و 'unsafe-eval' از script-src حذف شده‌اند؛ پس حتی اگر کسی
   یک تگ اسکریپت به صفحه تزریق کند، مرورگر آن را اجرا نمی‌کند.

   هش‌ها از خود فایل‌های HTML ساخته می‌شوند (scripts/build-csp-hashes.mjs) و
   صفحه‌های داینامیک هش‌های همان پاسخ را در لحظه اضافه می‌کنند.
   -------------------------------------------------------------------------- */
const CSP_HASH_FILE = path.join(__dirname, 'csp-hashes.json');
const CSP_HASHES = (() => {
  try {
    const data = JSON.parse(fs.readFileSync(CSP_HASH_FILE, 'utf8'));
    return {
      scripts: new Set(data.scriptHashes || []),
      handlers: new Set(data.handlerHashes || [])
    };
  } catch (error) {
    console.warn('[csp] csp-hashes.json خوانده نشد:', error.message);
    return { scripts: new Set(), handlers: new Set() };
  }
})();

/* دامنه‌های لازم برای اسکریپت‌های بیرونی: آمار آهرفس، تبلیغات و آمار گوگل. */
const CSP_SCRIPT_HOSTS = [
  'https://analytics.ahrefs.com',
  /* نقشهٔ حرارتی مایکروسافت کلاریتی از داخل تگ‌های گوگل بار می‌شود؛
     خود اسکریپت از scripts.clarity.ms می‌آید. */
  'https://www.clarity.ms',
  'https://scripts.clarity.ms',
  'https://www.googletagmanager.com',
  'https://www.google-analytics.com',
  'https://googleads.g.doubleclick.net',
  'https://www.googleadservices.com',
  'https://apis.google.com',
  'https://www.google.com',
  'https://pagead2.googlesyndication.com',
  'https://tpc.googlesyndication.com'
];

function cspSha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('base64');
}

/* هش اسکریپت‌های درون‌صفحه‌ای و هندلرهای onclick همان HTML را برمی‌گرداند. */
function cspHashesFromHtml(html) {
  const scripts = new Set();
  const handlers = new Set();
  const scriptRe = /<script(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRe.exec(html))) {
    const attrs = match[1] || '';
    const typeMatch = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs);
    const type = typeMatch ? typeMatch[1] : '';
    if (type && /^(application\/(?:ld\+json|json)|text\/template)$/i.test(type)) continue;
    if (!match[2] || !match[2].trim()) continue;
    scripts.add(cspSha256(match[2]));
  }
  const handlerRe = /\son[a-z]+\s*=\s*(?:"([\s\S]*?)"|'([\s\S]*?)')/gi;
  while ((match = handlerRe.exec(html))) {
    const value = match[1] !== undefined ? match[1] : match[2];
    if (value && value.trim()) handlers.add(cspSha256(value));
  }
  return { scripts, handlers };
}

/* صفحه‌های دیاکو بدنهٔ آماده دارند و اسکریپت‌های درون‌صفحه‌ای‌شان از قالب
   ساخته می‌شود؛ هش همان بدنه باید در هدر باشد، وگرنه مرورگر اسکریپت را
   مسدود می‌کند و صفحه روی حالت بارگذاری می‌ماند. */
function diaCspFor(entry) {
  if (!entry.csp) entry.csp = publicCsp(cspHashesFromHtml(entry.html));
  return entry.csp;
}

/* دکمه‌های شناور را خود سرور داخل صفحه می‌گذارد؛ هش آن‌ها هم لازم است. */
let INJECTED_CSP_HASHES = null;
function injectedCspHashes() {
  if (!INJECTED_CSP_HASHES) {
    INJECTED_CSP_HASHES = cspHashesFromHtml(`${ASSESSMENT_PILL}${TOOLS_PILL}`);
  }
  return INJECTED_CSP_HASHES;
}

function publicCsp(extra) {
  const scripts = new Set([...CSP_HASHES.scripts]);
  const handlers = new Set([...CSP_HASHES.handlers]);
  try {
    const injected = injectedCspHashes();
    injected.scripts.forEach((hash) => scripts.add(hash));
    injected.handlers.forEach((hash) => handlers.add(hash));
  } catch (error) {
    /* پیش از ساخت دکمه‌ها (بار اول ماژول) */
  }
  if (extra) {
    (extra.scripts || []).forEach((hash) => scripts.add(hash));
    (extra.handlers || []).forEach((hash) => handlers.add(hash));
  }

  const scriptSrc = [
    "'self'",
    ...[...scripts].map((hash) => `'sha256-${hash}'`),
    ...(handlers.size
      ? ["'unsafe-hashes'", ...[...handlers].map((hash) => `'sha256-${hash}'`)]
      : []),
    ...CSP_SCRIPT_HOSTS
  ].join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://analytics.ahrefs.com https://analytics.google.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://stats.g.doubleclick.net https://googleads.g.doubleclick.net https://ad.doubleclick.net https://www.googleadservices.com https://www.google.com https://www.clarity.ms https://c.clarity.ms https://*.clarity.ms https://*.space-z.ai https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://accounts.google.com https://sheets.googleapis.com https://gmail.googleapis.com https://oauth2.googleapis.com https://www.googleapis.com",
    "media-src 'self' https: blob:",
    "frame-src 'self' https://www.openstreetmap.org https://www.youtube.com https://www.instagram.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.google.com https://accounts.google.com https://apis.google.com https://*.firebaseapp.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self' https:",
    "upgrade-insecure-requests",
    "report-uri /api/csp-report"
  ].join('; ');
}

/* CSP اجرا می‌شود (نه فقط گزارش). صفحه‌های داینامیک هش‌های خودشان را
   در لحظهٔ ارسال اضافه می‌کنند تا اسکریپت‌های تازه هم مجاز باشند. */
app.use((req, res, next) => {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  const isProdHost = KNOWN_PRODUCTION_HOSTS.has(rawHost);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!ADMIN_PAGE_PATHS.has(req.path)) {
    /* برای همهٔ پاسخ‌ها گذاشته می‌شود، نه فقط HTML: کش صفحه ممکن است پاسخ
       یک خزندهٔ بدون Accept را ذخیره کند و بعد به مرورگر بدهد. */
    res.setHeader('Content-Security-Policy', publicCsp());
    const sendHtml = res.send.bind(res);
    const otrishHost = /(^|\.)otrish-iran\.ir$/i.test(resolveEffectiveHost(req));
    res.send = (body) => {
      if (typeof body === 'string' && body.length > 40 && /<html[\s>]/i.test(body.slice(0, 2000))) {
        /* بیست برچسب موضوعی پایان صفحه؛ فقط برای صفحهٔ ۲۰۰ سایت اتریش‌نشین. */
        if (otrishHost && res.statusCode === 200) {
          body = applyUnifiedDesign(body, req.path);
          let tagged = injectPageTags(body, req.path, articleTagsForPath(req.path));
          tagged = withStickyNav(withInstagramSlider(tagged, req.path));
          if (tagged !== body) {
            body = tagged;
            res.removeHeader('Content-Length');
          }
        }
        res.setHeader('Content-Security-Policy', publicCsp(cspHashesFromHtml(body)));
      }
      return sendHtml(body);
    };
  }
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  /* در صفحه‌های ورود با گوگل (ورک‌اسپیس و پایشگر) هدر COOP گذاشته نمی‌شود؛
     همین صفحه‌ها با پنجرهٔ بازشوی GoogleAuthProvider وارد می‌شوند و این هدر
     دسترسی به window.closed پنجرهٔ ورود را می‌بندد. */
  const coopSkipped = /^\/(workspace|tracker)\/?$/.test(req.path);
  if (!coopSkipped) res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  /* HSTS را خود لبهٔ میزبان (Chabokan) اضافه می‌کند؛ اینجا تکرار نمی‌شود. */
  if (ADMIN_PAGE_PATHS.has(req.path)) {
    res.setHeader('Content-Security-Policy', ADMIN_PAGE_CSP);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  const effectiveHost = resolveEffectiveHost(req);
  const llmsLink = LLMS_LINK_BY_HOST[effectiveHost];
  if (llmsLink) {
    res.setHeader('Link', `<${llmsLink}>; rel="alternate"; type="text/plain"`);
  }
  if (!isProdHost) {
    const querySite = String(req.query?.__site || '').toLowerCase();
    if (querySite && PREVIEW_SITE_HOST_MAP[querySite]) {
      res.setHeader('Set-Cookie', `__preview_site=${querySite}; Path=/; SameSite=Lax`);
    }
  }
  next();
});

app.use((req, res, next) => {
  const host = resolveEffectiveHost(req);
  if (!ALMAN_HOSTS.has(host)) return next();

  ensureAlmanServer().then(() => {
    const proxy = http.request({
      host: '127.0.0.1',
      port: ALMAN_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: {
        ...req.headers,
        host: req.headers.host || host,
        'x-forwarded-host': req.headers.host || host,
        'x-forwarded-proto': req.protocol,
      },
    }, (proxyResponse) => {
      res.writeHead(proxyResponse.statusCode || 502, proxyResponse.headers);
      proxyResponse.pipe(res);
    });
    proxy.on('error', (error) => {
      console.error('[alman] proxy error:', error.message);
      if (!res.headersSent) res.status(502).type('text/plain').send('Alman site unavailable');
    });
    req.pipe(proxy);
  }).catch((error) => {
    console.error('[alman] startup error:', error.message);
    if (!res.headersSent) res.status(503).type('text/plain').send('Alman site starting');
  });
});

/* ---------------- بخش مستقل اروپین ماشینری (european-machinery.ir) ----------------
   سایت ماشین‌آلات اروپایی پروسه و پورت داخلی مستقل خودش را دارد. فقط
   درخواست‌های همین دامنه به آن پروکسی می‌شوند و هیچ API یا فایلی از آن
   در اختیار دامنه‌های دیگر قرار نمی‌گیرد. */
const EM_HOSTS = new Set(['european-machinery.ir', 'www.european-machinery.ir']);
const EM_PORT = Number(process.env.EM_PORT || 3103);
let emProcess = null;
let emStarting = null;

function emProbe() {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port: EM_PORT, path: '/api/health', timeout: 600 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
    request.on('error', () => resolve(false));
  });
}

async function ensureEmServer() {
  if (!emProcess || emProcess.exitCode !== null) {
    emProcess = spawn(process.execPath, [path.join(__dirname, DOMAIN_DIRS.em, 'server.js')], {
      cwd: path.join(__dirname, DOMAIN_DIRS.em),
      env: { ...process.env, NODE_ENV: 'production', PORT: String(EM_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    emProcess.stdout.on('data', (chunk) => console.log('[em]', String(chunk).trim()));
    emProcess.stderr.on('data', (chunk) => console.error('[em]', String(chunk).trim()));
    emProcess.on('exit', (code, signal) => {
      console.warn(`[em] server exited code=${code} signal=${signal || ''}`);
      emProcess = null;
      emStarting = null;
    });
  }

  if (emStarting) return emStarting;
  emStarting = (async () => {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (await emProbe()) return true;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error('European Machinery server did not become ready');
  })();

  try {
    return await emStarting;
  } catch (error) {
    if (emProcess) emProcess.kill('SIGTERM');
    emProcess = null;
    emStarting = null;
    throw error;
  }
}

app.use((req, res, next) => {
  const host = resolveEffectiveHost(req);
  if (!EM_HOSTS.has(host)) return next();

  ensureEmServer().then(() => {
    const proxy = http.request({
      host: '127.0.0.1',
      port: EM_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: {
        ...req.headers,
        host: req.headers.host || host,
        'x-forwarded-host': req.headers.host || host,
        'x-forwarded-proto': req.protocol,
      },
    }, (proxyResponse) => {
      res.writeHead(proxyResponse.statusCode || 502, proxyResponse.headers);
      proxyResponse.pipe(res);
    });
    proxy.on('error', (error) => {
      console.error('[em] proxy error:', error.message);
      if (!res.headersSent) res.status(502).type('text/plain').send('European Machinery site unavailable');
    });
    req.pipe(proxy);
  }).catch((error) => {
    console.error('[em] startup error:', error.message);
    if (!res.headersSent) res.status(503).type('text/plain').send('European Machinery site starting');
  });
});

/* ---------------- بخش مستقل اسپانیانشین (spain-iran.ir) ----------------
   سایت اسپانیا در پروسه و پورت داخلی مستقل خودش اجرا می‌شود. فقط
   درخواست‌های همین دامنه به آن پروکسی می‌شوند و APIهایش با دامنه‌های
   دیگر مشترک نیستند. */
const SPAIN_HOSTS = new Set(['spain-iran.ir', 'www.spain-iran.ir']);
const SPAIN_PORT = Number(process.env.SPAIN_PORT || 3104);
let spainProcess = null;
let spainStarting = null;

function spainProbe() {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port: SPAIN_PORT, path: '/', timeout: 600 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
    request.on('error', () => resolve(false));
  });
}

async function ensureSpainServer() {
  if (!spainProcess || spainProcess.exitCode !== null) {
    spainProcess = spawn(process.execPath, [path.join(__dirname, DOMAIN_DIRS.spain, 'server.cjs')], {
      cwd: path.join(__dirname, DOMAIN_DIRS.spain),
      env: { ...process.env, NODE_ENV: 'production', PORT: String(SPAIN_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    spainProcess.stdout.on('data', (chunk) => console.log('[spain]', String(chunk).trim()));
    spainProcess.stderr.on('data', (chunk) => console.error('[spain]', String(chunk).trim()));
    spainProcess.on('exit', (code, signal) => {
      console.warn(`[spain] server exited code=${code} signal=${signal || ''}`);
      spainProcess = null;
      spainStarting = null;
    });
  }

  if (spainStarting) return spainStarting;
  spainStarting = (async () => {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (await spainProbe()) return true;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error('Spain server did not become ready');
  })();

  try {
    return await spainStarting;
  } catch (error) {
    if (spainProcess) spainProcess.kill('SIGTERM');
    spainProcess = null;
    spainStarting = null;
    throw error;
  }
}

/* API خبر روی دامنهٔ اصلی: فهرست و تک‌خبر از آرشیو خود سایت پاسخ داده می‌شود. */
app.use((req, res, next) => {
  const host = resolveEffectiveHost(req);
  if (!MAIN_HOSTS.has(host)) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (!req.path.startsWith('/api/news')) return next();
  res.setHeader('Access-Control-Allow-Origin', '*');
  return sendNewsApiProxy(req, res, req.path);
});

app.use((req, res, next) => {
  const host = resolveEffectiveHost(req);
  if (!SPAIN_HOSTS.has(host)) return next();

  ensureSpainServer().then(() => {
    const proxy = http.request({
      host: '127.0.0.1',
      port: SPAIN_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: {
        ...req.headers,
        host: req.headers.host || host,
        'x-forwarded-host': req.headers.host || host,
        'x-forwarded-proto': req.protocol,
      },
    }, (proxyResponse) => {
      res.writeHead(proxyResponse.statusCode || 502, proxyResponse.headers);
      proxyResponse.pipe(res);
    });
    proxy.on('error', (error) => {
      console.error('[spain] proxy error:', error.message);
      if (!res.headersSent) res.status(502).type('text/plain').send('Spain site unavailable');
    });
    req.pipe(proxy);
  }).catch((error) => {
    console.error('[spain] startup error:', error.message);
    if (!res.headersSent) res.status(503).type('text/plain').send('Spain site starting');
  });
});

/* ---------------- بخش مستقل یونان‌نشین (greece-iran.ir) ----------------
   این سایت یک اپ React (Vite) است و فایل‌های بیلدش در پوشهٔ همین دامنه
   سرو می‌شود. مسیرهای واقعی اپ از routes.json خوانده می‌شوند تا مسیرهای
   ناشناخته به‌جای ۲۰۰، کد ۴۰۴ بگیرند (رفع soft 404). */
const GREECE_HOSTS = new Set(['greece-iran.ir', 'www.greece-iran.ir']);
const GREECE_DIR = path.join(__dirname, DOMAIN_DIRS.greece, 'public');
const GREECE_INDEX = path.join(GREECE_DIR, 'index.html');
const GREECE_ROUTES = (() => {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(GREECE_DIR, 'routes.json'), 'utf8'));
    return new Set(Array.isArray(list) ? list : ['/']);
  } catch (error) {
    console.warn('[greece] routes.json unavailable:', error.message);
    return new Set(['/']);
  }
})();
const GREECE_HASHED = /^\/(build|assets)\//;
/* برای هر مسیر، عنوان/توضیح/canonical خودش داخل HTML اولیه تزریق می‌شود تا
   خزنده‌ها همان اول صفحه را درست ببینند؛ پیش‌تر همهٔ صفحه‌ها با عنوان و
   canonical صفحهٔ اصلی سرو می‌شدند. دادهٔ هر مسیر از seo-pages.json بیلد
   می‌آید و نتیجهٔ تزریق برای هر نشانی کش می‌شود. */
const GREECE_SEO_PAGES = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(GREECE_DIR, 'seo-pages.json'), 'utf8')) || {};
  } catch (error) {
    console.warn('[greece] seo-pages.json unavailable:', error.message);
    return {};
  }
})();
const GREECE_SHELL = (() => {
  try {
    return fs.readFileSync(GREECE_INDEX, 'utf8');
  } catch (error) {
    console.warn('[greece] shell html unavailable:', error.message);
    return '';
  }
})();
/* آرشیو «اخبار و مقالات» کارت‌ها را با onClick می‌سازد و خزنده لینکی
   نمی‌بیند؛ این فهرست سمت سرور در همان پوسته تزریق می‌شود تا هر ۳۶ مقاله
   یک لینک واقعی داشته باشد و از نظر داخلی یتیم نماند. */
const GREECE_ARCHIVE_LINKS = (() => {
  const items = Object.entries(GREECE_SEO_PAGES).filter(([route, meta]) => route.startsWith('/مقالات/') && meta && meta.title);
  if (!items.length) return '';
  const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = items.map(([route, meta]) => `<li><a href="${escape(route)}">${escape(meta.title)}</a></li>`).join('');
  return `<nav aria-label="فهرست مقالات" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap"><ul>${rows}</ul></nav>`;
})();
/* شبکهٔ بک‌لینک هلدینگ دیاکو: همهٔ صفحه‌های HTML یونان‌نشین، در فوتر،
   به بقیهٔ دامنه‌های هلدینگ لینک می‌دهند تا دامنه‌ها به هم متصل شوند. */
const GREECE_NETWORK_SITES = [
  ['دیاکو', 'https://dia-co.ir/'],
  ['یونان‌نشین', 'https://greece-iran.ir/'],
  ['اسپانیانشین', 'https://spain-iran.ir/'],
  ['اتریش‌نشین', 'https://otrish-iran.ir/'],
  ['آلمان‌نشین', 'https://alman-iran.ir/'],
  ['مجارستان‌نشین', 'https://hu-ir.ir/'],
  ['ماشین‌آلات اروپا', 'https://european-machinery.ir/'],
];
const GREECE_NETWORK_FOOTER = '<footer id="diaco-network" style="margin:32px auto 0;max-width:1080px;padding:20px 16px;border-top:1px solid #e5e7eb;font-family:inherit;font-size:13px;line-height:2;color:#475569;text-align:center;direction:rtl">' +
  '<p style="margin:0 0 6px;font-weight:700;color:#0f172a">شبکهٔ سایت‌های هلدینگ دیاکو</p>' +
  '<p style="margin:0">' + GREECE_NETWORK_SITES.filter(([, href]) => href !== 'https://greece-iran.ir/')
    .map(([label, href]) => `<a href="${href}" style="color:#0D5EAF;text-decoration:none">${label}</a>`).join(' · ') + '</p>' +
  '<p style="margin:6px 0 0;font-size:12px;color:#94a3b8">هلدینگ مهاجرتی دیاکو — وین، آتن، تهران</p>' +
  '</footer>';
const greeceWithNetwork = (html) => html.includes('id="diaco-network"') ? html : html.replace(/<\/body>/i, GREECE_NETWORK_FOOTER + '</body>');
const GREECE_SHELL_CACHE = new Map();
const greeceEscape = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function greeceSeoShell(rawPathname) {
  const pathname = rawPathname === '/' ? '/' : rawPathname.replace(/\/+$/, '');
  const cached = GREECE_SHELL_CACHE.get(pathname);
  if (cached) return cached;
  const seo = GREECE_SEO_PAGES[pathname];
  let html = GREECE_SHELL;
  if (seo && seo.title) {
    const url = 'https://greece-iran.ir' + (pathname === '/' ? '/' : pathname);
    const title = greeceEscape(seo.title);
    const description = greeceEscape(seo.description || '');
    const image = seo.image ? 'https://greece-iran.ir' + seo.image : '';
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
      .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${description}" />`)
      .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
      .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`)
      .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${description}" />`)
      .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
      .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${title}" />`)
      .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${description}" />`);
    if (image) {
      html = html.replace(
        '</head>',
        `<meta property="og:image" content="${image}" />\n    <meta name="twitter:image" content="${image}" />\n  </head>`
      );
    }
  }
  if (pathname === '/اخبار-و-مقالات' && GREECE_ARCHIVE_LINKS && html.includes('<div id="root"></div>')) {
    html = html.replace('<div id="root"></div>', GREECE_ARCHIVE_LINKS + '<div id="root"></div>');
  }
  if (GREECE_SHELL_CACHE.size >= 60) GREECE_SHELL_CACHE.clear();
  GREECE_SHELL_CACHE.set(pathname, html);
  return html;
}
/* دیدگاه‌های مقاله‌های یونان‌نشین ماندگارند: هر دیدگاه در پایگاه‌داده
   (کلید greece_comments:<slug>) ذخیره می‌شود و پس از ری‌استارت یا انتشار
   تازه هم باقی می‌ماند. Map فقط کش سریع و جایگزین موقت در خطای دیتابیس است. */
const GREECE_COMMENTS = new Map();
const GREECE_COMMENT_SETTING = (slug) => `greece_comments:${slug}`;

function greecePersianDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tehran'
    }).format(date);
  } catch {
    return 'امروز';
  }
}

async function greeceReadComments(slug) {
  let list = [];
  try {
    const row = await db.getSetting(GREECE_COMMENT_SETTING(slug));
    const parsed = row && row.value ? JSON.parse(row.value) : [];
    if (Array.isArray(parsed)) list = parsed;
  } catch (error) {
    console.warn('[greece] comments read failed:', error?.message || error);
  }
  if (list.length) {
    GREECE_COMMENTS.set(slug, list);
    return list;
  }
  /* اگر هنوز چیزی در دیتابیس نیست، کش در حافظه (دیدگاه‌های نشست جاری) برگردانده می‌شود. */
  return GREECE_COMMENTS.get(slug) || [];
}

async function greeceSaveComments(slug, list) {
  await db.setSetting(GREECE_COMMENT_SETTING(slug), JSON.stringify(list.slice(0, 50)));
  GREECE_COMMENTS.set(slug, list.slice(0, 50));
}
const GREECE_LEGACY_REDIRECTS = {
  '/cities': '/شهرها',
  '/contact': '/تماس-با-ما',
  '/articles': '/اخبار-و-مقالات',
  '/about': '/درباره-یونان-نشین',
  '/routes': '/مهاجرت-به-یونان',
  '/visas': '/روش-های-مهاجرت-به-یونان',
  '/majari': '/مهاجرت-به-یونان',
  '/greece': '/',
  '/khabarnameh': '/تماس-با-ما',
  '/deadlines': '/اخبار-و-مقالات',
  /* صفحه‌های ایستای سایت قدیمی که معادل مستقیم نداشتند. */
  '/khadamat': '/روش-های-مهاجرت-به-یونان',
  '/services': '/روش-های-مهاجرت-به-یونان',
  '/emergency': '/تماس-با-ما',
  '/directory': '/تماس-با-ما',
  '/faq': '/اخبار-و-مقالات',
  '/news': '/اخبار-و-مقالات',
  '/index.html': '/',
  '/index.htm': '/'
};
const GREECE_SPA_PREFIXES = ['/مقالات/', '/ابزارها/', '/شهرها/'];
/* نقشهٔ نشانی‌های انگلیسی مقاله‌های قدیمی به نشانی فارسی تازه. */
const GREECE_LEGACY_ARTICLES = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, DOMAIN_DIRS.greece, 'legacy-articles.json'), 'utf8')) || {};
  } catch (error) {
    return {};
  }
})();
const GREECE_404 = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>صفحه پیدا نشد | یونان‌نشین</title>
<style>body{font-family:system-ui,Tahoma,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
h1{font-size:1.6rem;margin:0 0 12px}p{color:#475569;margin:0 0 20px;line-height:1.9}
a{display:inline-block;background:#0d6efd;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px}</style>
</head><body><div><h1>این صفحه پیدا نشد</h1>
<p>نشانی اشتباه است یا صفحه جابه‌جا شده. از صفحهٔ اصلی ادامه دهید.</p>
<a href="/">بازگشت به صفحهٔ اصلی</a></div></body></html>`;

app.use((req, res, next) => {
  const host = resolveEffectiveHost(req);
  if (!GREECE_HOSTS.has(host)) return next();
  res.setHeader('X-Greece', '1');

  /* API دیدگاه‌های مقاله‌ها */
  const commentMatch = req.path.match(/^\/api\/comments\/([^/]+)\/?$/);
  if (commentMatch) {
    const slug = (() => { try { return decodeURIComponent(commentMatch[1]); } catch (e) { return commentMatch[1]; } })().slice(0, 120);
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      greeceReadComments(slug)
        .then((comments) => res.json({ comments }))
        .catch(() => res.json({ comments: [] }));
      return;
    }
    if (req.method === 'POST') {
      if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
      /* این میدل‌ور پیش از express.json اجرا می‌شود؛ بدنهٔ JSON را همان‌جا می‌خوانیم. */
      let raw = '';
      let tooLarge = false;
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 64 * 1024) { tooLarge = true; req.destroy(); }
      });
      req.on('end', async () => {
        if (tooLarge) return;
        let body = {};
        try { body = raw ? JSON.parse(raw) : {}; } catch (error) { body = {}; }
        const name = String(body.name || '').trim().slice(0, 80);
        const text = String(body.text || '').trim().slice(0, 1000);
        if (name.length < 2 || text.length < 8) return json(res, 400, { error: 'نام و متن دیدگاه معتبر نیست.' });
        const comment = { id: Date.now(), name, date: greecePersianDate(), text };
        try {
          const existing = await greeceReadComments(slug);
          await greeceSaveComments(slug, [comment, ...existing]);
          return json(res, 201, { ok: true, comment, stored: true });
        } catch (error) {
          console.warn('[greece] comment save failed:', error?.message || error);
          const existing = GREECE_COMMENTS.get(slug) || [];
          GREECE_COMMENTS.set(slug, [comment, ...existing].slice(0, 50));
          return json(res, 201, { ok: true, comment, stored: false });
        }
      });
      req.on('error', () => {});
      return;
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  /* ساعت آتن برای ویجت‌های اپ */
  if (req.path === '/api/athens-time' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      timezone: 'Europe/Athens',
      time: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()),
      iso: new Date().toISOString()
    });
  }

  const legacyArticle = req.path.match(/^\/articles\/([^/]+)\/?$/);
  if (legacyArticle) {
    let oldSlug = legacyArticle[1];
    try { oldSlug = decodeURIComponent(oldSlug); } catch (error) { /* خام */ }
    const persian = GREECE_LEGACY_ARTICLES[oldSlug];
    return res.redirect(301, persian ? '/مقالات/' + encodeURIComponent(persian) : '/اخبار-و-مقالات');
  }

  /* نشانی‌های انگلیسی قدیمی به صفحهٔ فارسی متناظر می‌روند */
  const legacyPath = req.path.replace(/\/+$/, '') || '/';
  if (GREECE_LEGACY_REDIRECTS[legacyPath]) {
    return res.redirect(301, GREECE_LEGACY_REDIRECTS[legacyPath]);
  }

  /* فرم‌های داخلی همین سایت (تماس، خبرنامه، ارزیابی) باید به API همین دامنه برسند. */
  if (req.path.startsWith('/api/')) return next();
  if (req.path === '/api/health' || req.path === '/healthz') {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, service: 'greece-iran', app: 'react-spa', routes: GREECE_ROUTES.size, uptime: Math.round(process.uptime()) });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).type('text/plain; charset=utf-8').send('Method Not Allowed');
  }
  let pathname = req.path || '/';
  try { pathname = decodeURIComponent(pathname); } catch (error) { /* مسیر نامعتبر */ }
  const filePath = path.join(GREECE_DIR, path.normalize(pathname).replace(/^([/\\])+/, ''));
  if (!filePath.startsWith(GREECE_DIR)) return res.status(404).type('text/plain; charset=utf-8').send('Not Found');
  fs.stat(filePath, (error, stat) => {
    if (!error && stat.isFile()) {
      res.setHeader('Cache-Control', GREECE_HASHED.test(pathname) ? 'public, max-age=2592000, immutable' : 'public, max-age=86400');
      return res.sendFile(filePath);
    }
    /* صفحه‌های ایستای مستقل (مثل /greece/ و /about/) پوشهٔ خودشان را دارند.
       صفحه‌های پیش‌رندرشدهٔ یونان‌نشین هم همین‌جا سرو می‌شوند و نشانی بدون
       اسلش پایانی (همان نشانی سایت‌مپ و canonical) باید ۲۰۰ بدهد، نه ۳۰۱. */
    if (!error && stat.isDirectory()) {
      const pageIndex = path.join(filePath, 'index.html');
      if (fs.existsSync(pageIndex)) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(pageIndex);
      }
    }
    const withSlash = pathname.endsWith('/') ? pathname : pathname + '/';
    const spaPrefix = GREECE_SPA_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    if (!path.extname(pathname) && (spaPrefix || GREECE_ROUTES.has(pathname) || GREECE_ROUTES.has(withSlash))) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.type('html').send(greeceWithNetwork(greeceSeoShell(pathname)));
    }
    res.status(404).setHeader('Cache-Control', 'no-store');
    res.type('text/html; charset=utf-8').send(GREECE_404);
  });
});

/* متن خبرهای دستی می‌تواند بلند باشد؛ سقف بزرگ‌تر فقط برای API مدیریت خبر. */
app.use('/api/admin/news', express.json({ limit: '600kb' }));
app.use(express.json({ limit: '20kb' }));
/* پنل پرونده‌محور (فاز ۱): ورود و داشبورد روی Supabase Data API. */
app.use('/panel', createPanelRouter());

const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function json(res, status, data, extraHeaders = {}) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  Object.entries(extraHeaders).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(data));
}

/* سد سراسری: هر نشانی حداکثر ۳۰۰ درخواست در دقیقه. فایل‌های ایستا حساب نمی‌شوند.
   این سد جلوی سیل درخواست به مسیرهای داینامیک را می‌گیرد، نه بازدید عادی. */
const FLOOD_HITS = new Map();
const FLOOD_LIMIT = Math.max(60, Number(process.env.FLOOD_LIMIT_PER_MIN || 300));
/* خزنده‌های موتور جست‌وجو و ابزارهای ممیزی با سد ۳۰۰ درخواستی به ۴۲۹ می‌خوردند.
   نتیجه این بود که ممیزی سئو صفحه‌ها را «خطا» و «بدون پاسخ» ثبت می‌کرد.
   برای این شناسه‌ها سقف بالاتر است. */
const CRAWLER_UA = /(googlebot|google-inspectiontool|googleother|bingbot|yandex|applebot|duckduckbot|baiduspider|petalbot|slurp|oai-searchbot|chatgpt-user|perplexitybot|perplexity-user|claude-searchbot|claude-user|mistralai-user|facebookexternalhit|twitterbot|linkedinbot|semrushbot|ahrefsbot|screaming ?frog|pagespeed|lighthouse|openseo|sitebulb)/i;
const CRAWLER_LIMIT = FLOOD_LIMIT * 20;
app.use((req, res, next) => {
  if (req.method === 'HEAD' || /^\/assets\//.test(req.path) || req.path === '/api/telegram/webhook') return next();
  const ua = String(req.headers['user-agent'] || '');
  const isCrawler = CRAWLER_UA.test(ua);
  const limit = isCrawler ? CRAWLER_LIMIT : FLOOD_LIMIT;
  const ip = (isCrawler ? 'crawler:' : '') + clientIp(req);
  const now = Date.now();
  const slot = FLOOD_HITS.get(ip);
  if (!slot || slot.until <= now) {
    FLOOD_HITS.set(ip, { count: 1, until: now + 60000 });
    if (FLOOD_HITS.size > 20000) FLOOD_HITS.clear();
    return next();
  }
  slot.count += 1;
  if (slot.count > limit) {
    res.setHeader('Retry-After', '60');
    return json(res, 429, { error: 'too_many_requests' });
  }
  next();
});

/* ---------------- بخش مستقل دیاکو (dia-co.ir) ----------------
   این بخش کاملاً از داده‌ها و APIهای اتریش‌نشین جدا است.
   درخواست‌های دامنهٔ دیاکو هرگز به مسیرهای /api اتریش‌نشین نمی‌رسند. */
const DIA_HOSTS = new Set(['dia-co.ir', 'www.dia-co.ir']);
const DIA_DIR = path.join(__dirname, DOMAIN_DIRS.dia, 'dia-site');
const DIA_DATA_DIR = path.join(__dirname, DOMAIN_DIRS.dia, 'dia-data');
const DIA_LEADS_FILE = path.join(DIA_DATA_DIR, 'newsletter-subscribers.json');
const DIA_INDEX_TEMPLATE = (() => {
  try {
    return injectDiaAdminNav(fs.readFileSync(path.join(DIA_DIR, 'index.html'), 'utf8'));
  } catch (error) {
    console.warn('[diaco] index.html missing:', error.message);
    return '';
  }
})();
/* فرم ارزیابی مرحله‌ای یک صفحهٔ مستقل است و مثل پوستهٔ SPA در حافظه کش می‌شود. */
const DIA_ASSESSMENT_ENTRY = (() => {
  try {
    return diaCacheEntry(injectDiaAdminNav(fs.readFileSync(path.join(DIA_DIR, 'assessment.html'), 'utf8')));
  } catch (error) {
    console.warn('[diaco] assessment.html missing:', error.message);
    return null;
  }
})();
/* HTML برای هر مسیر فقط یک بار SEO-inject می‌شود؛ این کار TTFB صفحات تکراری
   را پایین می‌آورد. کلید فقط pathname است چون query روی SEO اثری ندارد. */
const DIA_HTML_CACHE = new Map();
const DIA_HTML_CACHE_LIMIT = 120;
fs.mkdirSync(DIA_DATA_DIR, { recursive: true });

/* فهرست مسیرهای واقعی SPA. مسیرهای ناشناخته نباید با کد ۲۰۰ و پوستهٔ
   خانه سرو شوند (soft 404). این فایل از نقشهٔ مسیرهای باندل ساخته شده و
   مسیرهای سایتمپ هم هنگام بوت به آن اضافه می‌شوند. */
const DIA_SPA_ROUTES = new Set();
try {
  const routes = JSON.parse(fs.readFileSync(path.join(__dirname, 'dia-co.ir', 'dia-spa-routes.json'), 'utf8'));
  if (Array.isArray(routes)) routes.forEach((route) => DIA_SPA_ROUTES.add(route));
} catch (error) {
  console.warn('[diaco] route whitelist unavailable:', error.message);
}
['/services', '/podcasts'].forEach((route) => DIA_SPA_ROUTES.add(route));

/* صفحه‌های مادر و صفحه‌های کشور محتوای کامل را از سرور می‌گیرند و
   کامپوننت ری‌اکت ندارند. اگر اسکریپت ری‌اکت اجرا شود، صفحهٔ ۴۰۴
   جای محتوا را می‌گیرد؛ پس برای این مسیرها پوسته بدون ری‌اکت سرو می‌شود. */
const DIA_SERVER_ONLY_PAGES = new Set(
  [...Object.keys(PILLAR_ROUTES), ...Object.keys(COUNTRY_PAGES).filter((k) => k !== '/')].map((p) => diaNormalizePath(p.startsWith('/') ? p : '/' + p))
);
function diaIsServerOnlyPath(p) {
  const key = diaNormalizePath(p);
  return DIA_SERVER_ONLY_PAGES.has(key);
}
function diaStripReactShell(html, routePath = '') {
  let out = html
    .replace(/<script\b[^>]*\btype=["']module["'][^>]*>\s*<\/script>\s*/gi, '')
    .replace(/<link\b[^>]*\brel=["']modulepreload["'][^>]*>\s*/gi, '')
    /* این دو اسکریپت فقط برای پوستهٔ React و صفحهٔ پادکست لازم‌اند؛ در صفحه‌های
       سرور-رندرشده بارگذاری‌شان کار مفیدی نمی‌کند و فقط جاوااسکریپت اضافه است. */
    .replace(/<script\b[^>]*\bsrc=["']\/assets\/dia-podcasts\.js[^"']*["'][^>]*>\s*<\/script>\s*/gi, '')
    .replace(/<script\b[^>]*\bsrc=["']\/assets\/dia-assessment-entry\.js[^"']*["'][^>]*>\s*<\/script>\s*/gi, '');
  const norm = diaNormalizePath(routePath);
  /* صفحهٔ خدمات کارت‌های تصویری تزریقی ندارد؛ اسکریپت ۱۲۰ کیلوبایتی رسانه و
     استایلش را از این صفحه حذف کن. */
  if (norm === '/خدمات' || norm === '/services') {
    out = out
      .replace(/<script\b[^>]*\bsrc=["']\/blog-assets\/dia-pathway-media\.js[^"']*["'][^>]*>\s*<\/script>\s*/gi, '')
      .replace(/<link\b[^>]*\bhref=["']\/blog-assets\/dia-pathway-media\.css[^"']*["'][^>]*\/?>\s*/gi, '');
  }
  return out;
}

/* صفحه‌های تعاملی SPA که بدون ری‌اکت کار نمی‌کنند (ابزار، ماشین‌حساب،
   مقایسه‌گر، نقشه، کاریابی، فرم تماس و صفحهٔ اصلی). بقیهٔ مسیرهای SPA
   محتوایی هستند و متن کاملشان را سرور می‌دهد. */
const DIA_INTERACTIVE_SPA_ROUTES = new Set([
  '/', '/about-us', '/contact-us', '/cost-calculator', '/document-checker',
  '/education-comparator', '/immigration-timeline', '/country-guide',
  '/interactive-map', '/method-comparator', '/visa-comparator', '/job-search',
  '/visa-approval-rate-for-iranians-by-country', '/iranian-immigration-map-statistics',
  '/complete-immigration-document-checklist', '/podcasts',
  '/services-directory', '/after-arrival-services-europe',
]);
function diaIsContentOnlySpa(effectivePath, injectedHtml) {
  const key = diaNormalizePath(effectivePath);
  if (DIA_INTERACTIVE_SPA_ROUTES.has(key)) return false;
  const mainMatch = String(injectedHtml || '').match(/<main class="server-seo-content"[^>]*>([\s\S]*?)<\/main>/i);
  if (!mainMatch) return false;
  const text = mainMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const h2 = (mainMatch[1].match(/<h2\b/gi) || []).length;
  return text.length >= 1800 && h2 >= 3;
}

/* صفحات حقوقی مستقل از SPA سرو می‌شوند تا واقعاً وجود داشته باشند و
   در خزنده‌ها با وضعیت ۲۰۰ و محتوای کامل دیده شوند. */
const DIA_LEGAL_PAGES = new Map([
  ['/privacy', 'privacy.html'],
  ['/terms', 'terms.html'],
  /* صفحهٔ مشاوران: بیوگرافی هر نفر با دادهٔ ساختاریافتهٔ Person.
     متن کامل بیوگرافی‌ها هنوز نوشته نشده، پس تا آن زمان noindex می‌مانند. */
  ['/مشاوران', 'authors/index.html'],
  ['/مشاوران/میرزایی', 'authors/mirzaei.html'],
  ['/مشاوران/بهرامی', 'authors/bahrami.html'],
  ['/مشاوران/صبوری', 'authors/sabouri.html'],
  ['/مشاوران/کاستاس', 'authors/kastas.html'],
  ['/مشاوران/وبر', 'authors/weber.html'],
  ['/مشاوران/رادمنش', 'authors/radmanesh.html'],
  ['/مشاوران/میچل', 'authors/mitchell.html'],
  /* سیاست تحریریه: صفحهٔ اعتمادساز E-E-A-T، مستقل از SPA. */
  ['/سیاست-تحریریه', 'editorial-policy.html'],
  /* صفحهٔ مرجع هویت برند (GEO): ایستا و مستقل از SPA تا موتورهای پاسخ‌گو بخوانندش. */
  ['/about-diaco', 'about-diaco.html'],
  /* راهنمای ایستای ابزار ارزیابی (فاز چهارم GEO): پاسخ روشن به پرسش‌های ابزار. */
  ['/راهنمای-ارزیابی-مهاجرت', 'assessment-guide.html'],
]);

/* نام‌های قدیمی و لاتین صفحه‌های نویسنده به نشانی کانونیکال فارسی می‌روند.
   بعضی لینک‌های قدیمی مقاله‌ها و ابزارها /authors/<slug> بودند و ۴۰۴ می‌دادند. */
const DIA_AUTHOR_ALIASES = new Map([
  ['/نویسندگان', '/مشاوران'],
  ['/editorial-policy', '/سیاست-تحریریه'],
  ['/authors', '/مشاوران'],
  ['/author', '/مشاوران'],
  ['/authors/bahrami', '/مشاوران/بهرامی'],
  ['/author/bahrami', '/مشاوران/بهرامی'],
  ['/authors/mirzaei', '/مشاوران/میرزایی'],
  ['/author/mirzaei', '/مشاوران/میرزایی'],
  ['/authors/sabouri', '/مشاوران/صبوری'],
  ['/author/sabouri', '/مشاوران/صبوری'],
  ['/authors/kastas', '/مشاوران/کاستاس'],
  ['/author/kastas', '/مشاوران/کاستاس'],
  ['/authors/weber', '/مشاوران/وبر'],
  ['/author/weber', '/مشاوران/وبر'],
  ['/authors/radmanesh', '/مشاوران/رادمنش'],
  ['/author/radmanesh', '/مشاوران/رادمنش'],
  ['/authors/mitchell', '/مشاوران/میچل'],
  ['/author/mitchell', '/مشاوران/میچل'],
]);

/* صفحات حقوقی هم دکمهٔ پنل را داشته باشند؛ نسخهٔ تزریق‌شده یک بار کش می‌شود. */
const DIA_LEGAL_CACHE = new Map();
function diaLegalEntry(file, legalPath = '') {
  const cacheKey = `${file}|${legalPath}`;
  if (DIA_LEGAL_CACHE.has(cacheKey)) return DIA_LEGAL_CACHE.get(cacheKey);
  let html = injectDiaAdminNav(fs.readFileSync(file, 'utf8'));
  if (legalPath && isEngagementPath(legalPath)) {
    html = injectEngagement(html, { path: legalPath });
  }
  const entry = diaCacheEntry(html);
  DIA_LEGAL_CACHE.set(cacheKey, entry);
  return entry;
}

/* نگاشت آدرس‌های لاتین به فارسی. آدرس فارسی نشانی رسمی و کانونیکال است و
   آدرس لاتین با ۳۰۱ به آن منتقل می‌شود؛ بلاگ عمداً در این نقشه نیست. */
const DIA_URL_MAP = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'dia-co.ir', 'dia-url-map.json'), 'utf8'));
  } catch (error) {
    console.warn('[diaco] url map unavailable:', error.message);
    return { routes: [], aliases: {} };
  }
})();
const DIA_LATIN_TO_PERSIAN = new Map();
const DIA_PERSIAN_TO_LATIN = new Map();
(() => {
  const routes = Array.isArray(DIA_URL_MAP.routes) ? DIA_URL_MAP.routes : [];
  routes.forEach((row) => {
    const latin = diaNormalizePath(row.latin || '/');
    const persian = String(row.persian || '').trim();
    if (!persian || latin === '/' || latin === persian) return;
    DIA_LATIN_TO_PERSIAN.set(latin, persian);
    DIA_PERSIAN_TO_LATIN.set(diaNormalizePath(persian), latin);
  });
  const aliases = DIA_URL_MAP.aliases && typeof DIA_URL_MAP.aliases === 'object' ? DIA_URL_MAP.aliases : {};
  Object.keys(aliases).forEach((from) => {
    const to = aliases[from];
    if (to) DIA_LATIN_TO_PERSIAN.set(diaNormalizePath(from), String(to));
  });
})();

/* نگاشت وبلاگ: هر مقاله و دسته آدرس فارسی دارد و نسخهٔ لاتین ۳۰۱ می‌شود. */
const DIA_BLOG_MAP = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'dia-co.ir', 'dia-blog-url-map.json'), 'utf8'));
  } catch (error) {
    console.warn('[diaco] blog url map unavailable:', error.message);
    return { index: '/بلاگ', categoryPrefix: 'دسته', posts: {}, categories: {} };
  }
})();
const DIA_BLOG_INDEX = diaNormalizePath(DIA_BLOG_MAP.index || '/بلاگ');
const DIA_BLOG_CATEGORY_PREFIX = `${DIA_BLOG_INDEX}/${DIA_BLOG_MAP.categoryPrefix || 'دسته'}`;
const DIA_BLOG_POSTS_FA_TO_LATIN = new Map();
const DIA_BLOG_POSTS_LATIN_TO_FA = new Map();
const DIA_BLOG_CATEGORIES_FA_TO_LATIN = new Map();
const DIA_BLOG_CATEGORIES_LATIN_TO_FA = new Map();
(() => {
  Object.keys(DIA_BLOG_MAP.posts || {}).forEach((latin) => {
    const persian = String(DIA_BLOG_MAP.posts[latin] || '').trim();
    if (!persian) return;
    DIA_BLOG_POSTS_FA_TO_LATIN.set(diaNormalizePath(`${DIA_BLOG_INDEX}/${persian}`), latin);
    DIA_BLOG_POSTS_LATIN_TO_FA.set(diaNormalizePath(`/blog/${latin}`), `${DIA_BLOG_INDEX}/${persian}`);
  });
  Object.keys(DIA_BLOG_MAP.categories || {}).forEach((latin) => {
    const persian = String(DIA_BLOG_MAP.categories[latin] || '').trim();
    if (!persian) return;
    DIA_BLOG_CATEGORIES_FA_TO_LATIN.set(diaNormalizePath(`${DIA_BLOG_CATEGORY_PREFIX}/${persian}`), latin);
    DIA_BLOG_CATEGORIES_LATIN_TO_FA.set(diaNormalizePath(`/blog/category/${latin}`), `${DIA_BLOG_CATEGORY_PREFIX}/${persian}`);
  });
})();

function diaNormalizePath(pathname) {
  try {
    const decoded = decodeURIComponent(pathname || '/');
    return decoded.replace(/\/+$/, '') || '/';
  } catch {
    return pathname || '/';
  }
}

/* آدرس‌های قدیمی مقالات (ریشهٔ سایت پیش از انتقال به /بلاگ) با ۳۰۱ به نسخهٔ
   زندهٔ خودشان می‌روند تا کلیک و اعتبارشان از دست نرود. */
function redirectDiaLegacy(req, res, diaPath) {
  /* مسیرهای واقعی سایت هرگز نباید به مقالهٔ بلاگ ریدایرکت شوند. بدون این
     نگهبان، مطابقت تقریبی اسلاگ (مثل «بلوکارت-اسپانیا») صفحهٔ خدمت را می‌بلعد. */
  if (DIA_PERSIAN_TO_LATIN.has(diaPath) || DIA_SPA_ROUTES.has(diaPath)) return false;
  const legacyTarget = resolveDiaLegacyTarget(diaPath);
  if (!legacyTarget) return false;
  const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.redirect(301, encodeURI(legacyTarget) + query);
  return true;
}

function sendDia404OrRedirect(req, res, diaPath) {
  if (redirectDiaLegacy(req, res, diaPath)) return;
  return sendDia404(req, res);
}

/* صفحهٔ ۴۰۴ یک بار خوانده و در حافظه نگه داشته می‌شود؛ خواندن فایل در هر
   درخواست لازم نیست. */
const DIA_404_HTML = (() => {
  try {
    return injectDiaAdminNav(fs.readFileSync(path.join(DIA_DIR, '404.html'), 'utf8'));
  } catch {
    return null;
  }
})();

function sendDia404(req, res) {
  res.status(404);
  res.setHeader('X-Robots-Tag', 'noindex, follow');
  res.setHeader('Cache-Control', 'no-cache');
  if (DIA_404_HTML) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (!sendDia404.csp) sendDia404.csp = publicCsp(cspHashesFromHtml(DIA_404_HTML));
    res.setHeader('Content-Security-Policy', sendDia404.csp);
    return res.end(req.method === 'HEAD' ? undefined : DIA_404_HTML);
  }
  return res.type('text/plain').send('Not found');
}

/* ---------------- دفتر خطاهای ۴۰۴ ----------------
   هر نشانی شکسته یک خط JSON در data/404-log.ndjson ثبت می‌شود تا بعد به
   ریدایرکت ۳۰۱ یا صفحهٔ درست تبدیل شود. ثبت خطا هرگز درخواست را نمی‌شکند. */
/* این ثابت پیش از تعریف MAIN_DIR ساخته می‌شود؛ پس مسیر از __dirname گرفته می‌شود. */
const NOT_FOUND_LOG = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs', '404.ndjson');
const NOT_FOUND_LOG_MAX_LINES = 3000;
let notFoundWrites = 0;
function logNotFound(req, area) {
  try {
    const line = JSON.stringify({
      at: new Date().toISOString(),
      area: area || 'otrish',
      host: req.hostname,
      path: String(req.originalUrl || req.url || '').slice(0, 300),
      ref: String(req.get('referer') || '').slice(0, 300),
      ua: String(req.get('user-agent') || '').slice(0, 180)
    });
    fs.mkdirSync(path.dirname(NOT_FOUND_LOG), { recursive: true });
    fs.appendFileSync(NOT_FOUND_LOG, line + '\n');
    notFoundWrites += 1;
    if (notFoundWrites % 200 === 0) {
      const lines = fs.readFileSync(NOT_FOUND_LOG, 'utf8').trim().split('\n');
      if (lines.length > NOT_FOUND_LOG_MAX_LINES) {
        fs.writeFileSync(NOT_FOUND_LOG, lines.slice(-NOT_FOUND_LOG_MAX_LINES).join('\n') + '\n');
      }
    }
  } catch (error) {
    /* ثبت خطا نباید درخواست را بشکند. */
  }
}

/* ---------------- کش خودکار صفحات دیاکو ----------------
   مقالات وبلاگ یک بار هنگام بوت خوانده و در حافظه نگه داشته می‌شوند؛ در مسیر
   درخواست هیچ fs.stat یا fs.readFile ای اجرا نمی‌شود. ETag از خود محتوا ساخته
   می‌شود، بنابراین پس از هر انتشار نسخهٔ تازه خودبه‌خود جای نسخهٔ کش‌شده را
   می‌گیرد و مرورگر با 304 پاسخ می‌گیرد. `stale-while-revalidate` باعث می‌شود
   بازدید تکراری فوراً از کش مرورگر بیاید و تازه‌سازی در پس‌زمینه انجام شود. */
const DIA_BLOG_CACHE_CONTROL = 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400';
const DIA_SPA_CACHE_CONTROL = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400';
const DIA_BLOG_PAGES = new Map();

function diaCacheEntry(html, mtimeMs = Date.now()) {
  return {
    html,
    etag: `"${crypto.createHash('sha1').update(html).digest('base64url')}"`,
    lastModified: new Date(mtimeMs).toUTCString(),
  };
}

/* دکمهٔ پنل مدیریت را به منوی همهٔ صفحات دیاکو اضافه می‌کند (منوی دسکتاپ،
   منوی موبایل و سربرگ صفحات ثابت) تا از هر صفحه‌ای در دسترس باشد. */
function injectDiaAdminNav(html) {
  if (!html || html.includes('dia-admin-nav.js')) return html;
  const tag = '<script defer src="/assets/dia-admin-nav.js?v=20261213b"></script>';
  return html.includes('</body>') ? html.replace('</body>', `${tag}</body>`) : `${html}${tag}`;
}

function loadDiaBlogPage(relativePath) {
  const absolute = path.join(DIA_DIR, relativePath);
  try {
    const stat = fs.statSync(absolute);
    let html = fs.readFileSync(absolute, 'utf8');
    /* مقاله‌های ایستای وبلاگ: بخش مقالات مرتبط و پرسش‌ها به همان نشانی فارسی صفحه. */
    const postMatch = /^blog\/([^/]+)\.html$/.exec(relativePath);
    if (postMatch) {
      const latinSlug = postMatch[1];
      const persianSlug = (DIA_BLOG_MAP.posts && DIA_BLOG_MAP.posts[latinSlug]) || '';
      if (persianSlug) {
        const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
        const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
        const title = titleMatch ? titleMatch[1].replace(/<[^>]*>/g, '').trim() : '';
        const description = descMatch ? descMatch[1] : '';
        html = injectEngagement(html, {
          path: `${DIA_BLOG_INDEX}/${persianSlug}`,
          title,
          description
        });
      }
    }
    const entry = diaCacheEntry(injectDiaAdminNav(html), stat.mtimeMs);
    DIA_BLOG_PAGES.set(relativePath, entry);
    return entry;
  } catch {
    return null;
  }
}

function preloadDiaBlogPages() {
  let loaded = 0;
  try {
    const blogDir = path.join(DIA_DIR, 'blog');
    for (const entry of fs.readdirSync(blogDir, { recursive: true })) {
      const relative = String(entry).split(path.sep).join('/');
      if (!relative.endsWith('.html')) continue;
      if (loadDiaBlogPage(`blog/${relative}`)) loaded += 1;
    }
  } catch (error) {
    console.error('[diaco] blog cache preload failed:', error.message);
  }
  return loaded;
}

/* پروکسی هنگام فشرده‌سازی ممکن است ETag را weak کند (W/"...")؛ مقایسه
   باید هر دو شکل و لیست چندمقداری را بپذیرد تا 304 از دست نرود. */
function diaNotModified(req, entry) {
  const header = String(req.headers['if-none-match'] || '');
  if (!header) return false;
  const normalize = (value) => value.trim().replace(/^W\//, '').replace(/^"|"$/g, '');
  const target = normalize(entry.etag);
  return header.split(',').some((candidate) => normalize(candidate) === target);
}

function sendDiaBlogPage(req, res, relativePath) {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  const isProdHost = KNOWN_PRODUCTION_HOSTS.has(rawHost);
  const entry = isProdHost
    ? (DIA_BLOG_PAGES.get(relativePath) || loadDiaBlogPage(relativePath))
    : loadDiaBlogPage(relativePath);
  if (!entry) return false;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', isProdHost ? DIA_BLOG_CACHE_CONTROL : 'no-store, no-cache, must-revalidate');
  res.setHeader('ETag', entry.etag);
  res.setHeader('Last-Modified', entry.lastModified);
  res.setHeader('X-Diaco-Article', '1');
  res.setHeader('X-Diaco-Html-Cache', isProdHost ? 'hit' : 'preview');
  res.setHeader('Content-Security-Policy', diaCspFor(entry));
  if (isProdHost && diaNotModified(req, entry)) {
    res.status(304);
    res.end();
    return true;
  }
  res.status(200);
  res.end(req.method === 'HEAD' ? undefined : entry.html);
  return true;
}

/* صفحهٔ اصلی و صفحات خدمات هم یک بار در بوت ساخته و کش می‌شوند تا اولین
   بازدید بعد از هر انتشار هم بدون محاسبهٔ دوباره پاسخ بگیرد. */
function warmDiaSpaCache() {
  if (!DIA_INDEX_TEMPLATE) return 0;
  const paths = new Set(['/']);
  try {
    const sitemap = fs.readFileSync(path.join(DIA_DIR, 'sitemap.xml'), 'utf8');
    for (const match of sitemap.matchAll(/<loc>https:\/\/dia-co\.ir(\/[^<]*)<\/loc>/g)) {
      /* آدرس‌های سایتمپ فارسی و کدگذاری‌شده‌اند؛ کلید کش و فهرست مسیرها
         باید شکل دیکد‌شده باشند تا با درخواست واقعی یکی شوند. */
      const pathname = diaNormalizePath(match[1].split('#')[0].split('?')[0]);
      if (pathname && !pathname.startsWith('/blog') && !pathname.startsWith(DIA_BLOG_INDEX)) {
        paths.add(pathname);
        DIA_SPA_ROUTES.add(pathname);
      }
    }
  } catch (error) {
    console.warn('[diaco] sitemap warmup skipped:', error.message);
  }
  let warmed = 0;
  for (const pathname of paths) {
    try {
      const latinPath = pathname === '/' ? '/' : (DIA_PERSIAN_TO_LATIN.get(pathname) || pathname);
      const warmHtml = injectSeoToHtml(DIA_INDEX_TEMPLATE, latinPath, { canonicalPath: pathname });
      const warmFinal = (diaIsServerOnlyPath(pathname) || diaIsContentOnlySpa(latinPath, warmHtml))
        ? diaStripReactShell(warmHtml, latinPath || pathname)
        : diaHomeCls(diaInlineHomeCss(diaBlogMobile(diaMetricsSlider(diaOfficeSlider(diaHideHomeMap(diaWithHomeLinks(warmHtml, pathname), pathname), pathname), pathname), pathname), pathname), pathname);
      if (DIA_HTML_CACHE.size < DIA_HTML_CACHE_LIMIT) {
        DIA_HTML_CACHE.set(pathname, diaCacheEntry(warmFinal));
        warmed += 1;
      }
    } catch {
      /* مسیرهای نامعتبر در گرم‌کردن نادیده گرفته می‌شوند؛ درخواست واقعی
         دوباره تلاش می‌کند و در صورت خطا پوستهٔ اصلی سرو می‌شود. */
    }
  }
  return warmed;
}

/* طرح چابکان این سرویس فقط ۰٫۴ گیگابایت رم دارد؛ پیش‌بارگذاری ۲۲۹ صفحهٔ
   وبلاگ دیاکو (~۶۶ مگابایت HTML+gzip) در بوت، همراه با خزنده‌های خودکار،
   حافظه را پر می‌کرد و سرویس با OOM کشته می‌شد. این پیش‌بارگذاری حالا تنبل
   (lazy) است: هر صفحه با اولین درخواستش از دیسک خوانده و کش می‌شود. فهرست
   مسیرهای SPA همچنان گرم می‌شود تا هیچ مسیر سالمی ۴۰۴ نشود. */
const DIA_BLOG_PRELOADED = 0;
const DIA_SPA_WARMED = warmDiaSpaCache();

/* ---------------- llms.txt و llms-full.txt ----------------
   فهرست دانش برای موتورهای هوش مصنوعی از دادهٔ واقعی خود سایت ساخته می‌شود:
   نشانی canonical، عنوان و توضیح هر صفحه از سایتمپ و متای همان صفحه.
   هیچ آمار یا ادعای ساختگی به این فایل اضافه نمی‌شود. */
function diaDecodeHtml(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x27;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function diaLlmsMeta(html) {
  if (!html) return { title: '', description: '' };
  const metaContent = (name) => {
    const patterns = [
      new RegExp(`<meta[^>]+name=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*name=["']${name}["']`, 'i'),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match) return match[1];
    }
    return '';
  };
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  return {
    title: diaDecodeHtml(titleMatch ? titleMatch[1] : ''),
    description: diaDecodeHtml(metaContent('description')),
  };
}

function buildDiaLlms() {
  const siteUrl = 'https://dia-co.ir';
  const absolute = (pathname) => siteUrl + encodeURI(pathname === '/' ? '/' : pathname);
  /* یک مرجع برای شمارش: فقط نشانی‌های موجود در sitemap (۲۰۴ مقالهٔ وبلاگ + ۱۱ دسته + صفحات اصلی).
     نسخه‌های تکراری قدیمی (مثل اسلاگ‌های «-2») نه در سایتمپ هستند نه در شمارنده و نه در این فایل. */
  const sitemapPaths = new Set();
  const pages = [];
  try {
    /* در بستهٔ انتشار sitemap داخل DIA_DIR است؛ در مخزن محلی کنار dia-site. */
    const sitemapFile = [path.join(DIA_DIR, 'sitemap.xml'), path.join(__dirname, 'dia-site', 'sitemap.xml')]
      .find((candidate) => fs.existsSync(candidate)) || path.join(DIA_DIR, 'sitemap.xml');
    const sitemap = fs.readFileSync(sitemapFile, 'utf8');
    for (const match of sitemap.matchAll(/<loc>https:\/\/dia-co\.ir(\/[^<]*)<\/loc>/g)) {
      const pathname = diaNormalizePath(match[1].split('#')[0].split('?')[0]);
      if (!pathname) continue;
      sitemapPaths.add(pathname);
      if (pathname.startsWith('/blog') || pathname.startsWith(DIA_BLOG_INDEX)) continue;
      const entry = DIA_HTML_CACHE.get(pathname);
      const meta = diaLlmsMeta(entry && entry.html);
      pages.push({ pathname, url: absolute(pathname), ...meta, label: meta.title || decodeURIComponent(pathname) });
    }
  } catch (error) {
    console.warn('[diaco] llms sitemap read failed:', error.message);
  }

  const articles = [];
  Object.keys(DIA_BLOG_MAP.posts || {}).forEach((latin) => {
    const persian = String(DIA_BLOG_MAP.posts[latin] || '').trim();
    if (!persian) return;
    const pathname = `${DIA_BLOG_INDEX}/${persian}`;
    if (sitemapPaths.size && !sitemapPaths.has(diaNormalizePath(pathname))) return;
    const entry = DIA_BLOG_PAGES.get(`blog/${latin}.html`);
    const meta = diaLlmsMeta(entry && entry.html);
    articles.push({ pathname, url: absolute(pathname), ...meta, label: meta.title || persian });
  });

  const categories = [];
  Object.keys(DIA_BLOG_MAP.categories || {}).forEach((latin) => {
    const persian = String(DIA_BLOG_MAP.categories[latin] || '').trim();
    if (!persian) return;
    const pathname = `${DIA_BLOG_CATEGORY_PREFIX}/${persian}`;
    if (sitemapPaths.size && !sitemapPaths.has(diaNormalizePath(pathname))) return;
    const entry = DIA_BLOG_PAGES.get(`blog/category/${latin}.html`);
    const meta = diaLlmsMeta(entry && entry.html);
    categories.push({ pathname, url: absolute(pathname), ...meta, label: meta.title || persian });
  });

  const blogIndexMeta = diaLlmsMeta((DIA_BLOG_PAGES.get('blog/index.html') || {}).html);
  const intro = '> راهنمای فارسی مهاجرت، اقامت، کار و تحصیل در اتریش و اروپا. هر صفحه نشانی canonical و توضیح یک‌خطی خودش را دارد و همهٔ نشانی‌ها عمومی و ایندکس‌شدنی‌اند.';
  const facts = [
    '- زبان سایت: فارسی (fa-IR)',
    '- دامنهٔ رسمی: https://dia-co.ir',
    '- نام رسمی: هلدینگ مهاجرتی دیاکو (Diaco Immigration Holding)',
    '- صفحهٔ مرجع برند: https://dia-co.ir/about-diaco',
    `- آرشیو وبلاگ: ${absolute(DIA_BLOG_INDEX)} (${articles.length} مقاله)${blogIndexMeta.description ? `؛ ${blogIndexMeta.description}` : ''}`,
    '- نقشهٔ سایت: https://dia-co.ir/sitemap.xml',
  ];
  const citationPolicy = [
    '## سیاست استناد و نقل‌قول',
    '- این فایل و صفحه‌های فهرست‌شده برای شناخت و استناد موتورهای پاسخ‌محور منتشر شده‌اند.',
    '- هنگام نقل‌قول، نام «هلدینگ مهاجرتی دیاکو» و نشانی همان صفحه را بیاورید، نه فقط دامنه را.',
    '- تاریخ به‌روزرسانی هر صفحه را کنار نقل‌قول ذکر کنید؛ قوانین، مبالغ و شرایط مهاجرت تغییر می‌کنند.',
    '- عددها و شرط‌ها را با منبع رسمی ذکرشده در همان صفحه بررسی کنید. محتوای دیاکو جایگزین مشاورهٔ حقوقی نیست.',
    '- گزارش خطا یا درخواست اصلاح: https://dia-co.ir/تماس-با-ما | ایمیل: diaco.holding1@gmail.com',
    '- تاریخ بازبینی این فایل: ۲۰۲۶-۱۲-۲۰',
  ];
  const line = (item) => `- [${item.label}](${item.url})${item.description ? `: ${item.description}` : ''}`;
  const fullBlock = (item) => `### ${item.label}\nنشانی: ${item.url}${item.description ? `\nتوضیح: ${item.description}` : ''}\n`;

  /* llms.txt کوتاه می‌ماند: فهرست کامل در llms-full.txt است.
     خوشه‌ها صریح می‌آیند تا موتورهای پاسخ‌گو مسیر موضوعی را بفهمند. */
  const clusters = [
    ['اقامت و ویزای اتریش', 'تمکن مالی، کارت قرمز-سفید-قرمز، استارتاپ، بلوکارت و اقامت دائم اتریش', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4'],
    ['کار و بلوکارت آلمان', 'بلوکارت، کارت شانس، آوسبیلدونگ، معادل‌سازی مدرک و اقامت دائم آلمان', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%D8%A2%D9%84%D9%85%D8%A7%D9%86'],
    ['تحصیل در اروپا', 'پذیرش دانشگاه، ویزای تحصیلی، هزینه و بورس در اتریش، آلمان، فرانسه، هلند و اسپانیا', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%D8%AA%D8%AD%D8%B5%DB%8C%D9%84%DB%8C'],
    ['اقامت مالی و سرمایه‌گذاری', 'تمکن مالی، خرید ملک، گلدن ویزا، ثبت شرکت و تابعیت با سرمایه‌گذاری', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%D8%B3%D8%B1%D9%85%D8%A7%DB%8C%D9%87%E2%80%8C%DA%AF%D8%B0%D8%A7%D8%B1%DB%8C'],
    ['ویزا و کنسولی', 'شنگن، ویزای نوع D، وقت سفارت، آپوستیل و لگالایز مدارک', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%D9%88%DB%8C%D8%B2%D8%A7-%D9%88-%DA%A9%D9%86%D8%B3%D9%88%D9%84%DB%8C'],
    ['کار در اروپا', 'ویزای کار، جاب‌آفر، مشاغل پرتقاضا و مسیر اقامت کاری', '/%D8%A8%D9%84%D8%A7%DA%AF/%D8%AF%D8%B3%D8%AA%D9%87/%DA%A9%D8%A7%D8%B1'],
  ];
  const newest = articles.slice(0, 24);
  const index = [
    '# هلدینگ مهاجرتی دیاکو — dia-co.ir',
    '',
    intro,
    '',
    ...facts,
    `- شمار مقاله‌های منتشرشده: ${articles.length}`,
    '',
    ...citationPolicy,
    '',
    '## صفحات اصلی',
    ...pages.map(line),
    '',
    '## خوشه‌های موضوعی',
    ...clusters.map(([title, summary, href]) => `- [${title}](${siteUrl + encodeURI(decodeURI(href))}): ${summary}`),
    '',
    '## دسته‌بندی‌های وبلاگ',
    ...categories.map(line),
    '',
    '## تازه‌ترین مقاله‌ها',
    ...newest.map(line),
    '',
    '## نسخهٔ کامل',
    '- [llms-full.txt](https://dia-co.ir/llms-full.txt): فهرست همهٔ صفحه‌ها و مقاله‌ها با توضیح',
    '',
  ].join('\n');

  const full = [
    '# هلدینگ مهاجرتی دیاکو — فهرست کامل دانش (llms-full.txt)',
    '',
    intro,
    '',
    ...facts,
    '',
    ...citationPolicy,
    '',
    '## صفحات اصلی',
    ...pages.map(fullBlock),
    '## دسته‌بندی‌های وبلاگ',
    ...categories.map(fullBlock),
    '## مقالات وبلاگ',
    ...articles.map(fullBlock),
  ].join('\n');

  return { index, full, pageCount: pages.length, articleCount: articles.length };
}

const DIA_LLMS = (() => {
  try {
    const built = buildDiaLlms();
    console.log(`[diaco] llms.txt built: ${built.pageCount} pages, ${built.articleCount} articles`);
    return built;
  } catch (error) {
    console.warn('[diaco] llms build failed:', error.message);
    return null;
  }
})();

const diaStatic = express.static(DIA_DIR, {
  index: false,
  maxAge: '1y',
  immutable: true,
  setHeaders(res, filePath) {
    /* بعضی نسخه‌های Express نوع AVIF را نمی‌شناسند و آن را
       application/octet-stream می‌فرستند؛ مرورگر با nosniff چنین تصویری
       را نمایش نمی‌دهد. نوع درست صریح تنظیم می‌شود. */
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.avif') res.setHeader('Content-Type', 'image/avif');
    else if (ext === '.webp') res.setHeader('Content-Type', 'image/webp');
    else if (ext === '.woff2') res.setHeader('Content-Type', 'font/woff2');
    if (/\.(?:html|xml|txt)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    }
    /* فایل بی‌نسخه (بدون ?v= و بدون هش در نام) یک سال immutable نگیرد؛ وگرنه
       ویرایش بعدی‌اش تا یک سال به مرورگری که نسخهٔ قبل را دیده نمی‌رسد. */
    if (/^\.(?:js|css|woff2?|ttf|otf)$/i.test(ext)) {
      const url = String((res.req && res.req.originalUrl) || '');
      const versioned = url.includes('?v=') || /[-.][A-Za-z0-9_]{8,}\.(?:js|css|woff2?)$/i.test(filePath);
      if (!versioned) res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=604800');
    }
  }
});

const diaPreviewStatic = express.static(DIA_DIR, {
  index: false,
  etag: false,
  lastModified: false,
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.avif') res.setHeader('Content-Type', 'image/avif');
    else if (ext === '.webp') res.setHeader('Content-Type', 'image/webp');
    else if (ext === '.woff2') res.setHeader('Content-Type', 'font/woff2');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  }
});

const diaHits = new Map();
function diaRateLimited(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = diaHits.get(ip);
  if (!entry || now - entry.startedAt > windowMs) {
    diaHits.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (diaHits.size > 2000) diaHits.clear();
  return entry.count > 20;
}

function saveDiaSubscriber(record) {
  try {
    let list = [];
    if (fs.existsSync(DIA_LEADS_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(DIA_LEADS_FILE, 'utf8') || '[]');
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = [];
      }
    }
    list.unshift(record);
    fs.writeFileSync(DIA_LEADS_FILE, JSON.stringify(list.slice(0, 5000), null, 2), 'utf8');
  } catch (error) {
    console.error('[diaco] failed to save newsletter lead:', error.message);
  }
}

/* ---------------- Google Sheets و خروجی امن لیدهای دیاکو ----------------
   اعتبارنامه فقط از متغیرهای محیطی خوانده می‌شود و در پاسخ‌ها چاپ نمی‌شود.
   اگر GOOGLE_SHEETS_SPREADSHEET_ID + Service Account تنظیم شده باشد، هر لید
   مستقیماً در تب مربوط به خودش درج می‌شود. در غیر این صورت DIA_EXPORT_KEY
   یک خروجی CSV امن برای IMPORTDATA در Google Sheets فراهم می‌کند. */
const DIA_EXPORT_KEY = String(process.env.DIA_EXPORT_KEY || '').trim();
const DIA_LEAD_WINDOW_MS = 15 * 60 * 1000;
const DIA_LEAD_MAX = 12;
const diaLeadHits = new Map();

function diaLeadRateLimited(ip) {
  const now = Date.now();
  const entry = diaLeadHits.get(ip);
  if (!entry || now - entry.startedAt > DIA_LEAD_WINDOW_MS) {
    diaLeadHits.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (diaLeadHits.size > 2000) diaLeadHits.clear();
  return entry.count > DIA_LEAD_MAX;
}

function diaEnglishDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function diaClean(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function diaPhone(value) {
  return diaEnglishDigits(value).replace(/[^\d+]/g, '').replace(/^00/, '+').slice(0, 20);
}

function diaEmail(value) {
  const email = diaClean(value, 200).toLowerCase();
  return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

function diaConsent(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function diaLeadHash(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex');
}

function diaLeadCode(kind) {
  const prefix = kind === 'assessment' ? 'DIA-A' : kind === 'newsletter' ? 'DIA-N' : 'DIA-C';
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
}

function diaLeadMeta(req) {
  let utm = '';
  try {
    const raw = req.body && req.body.utm;
    if (raw && typeof raw === 'object') utm = JSON.stringify(raw).slice(0, 480);
    else if (typeof raw === 'string') utm = raw.slice(0, 480);
  } catch {
    utm = '';
  }
  return {
    ip: String(req.headers['cf-connecting-ip'] || req.ip || req.socket?.remoteAddress || '').slice(0, 60),
    ua: diaClean(req.headers['user-agent'] || '', 240),
    path: diaClean(req.body?.path || req.path || '', 280),
    utm,
  };
}

async function saveDiaLead(lead) {
  try {
    const result = await db.insertDiaLead(lead);
    return { id: result.lastId, stored: true };
  } catch (error) {
    console.error('[diaco] lead storage failed:', error.message);
    try {
      const fallbackPath = path.join(DIA_DATA_DIR, 'leads-fallback.jsonl');
      fs.appendFileSync(fallbackPath, `${JSON.stringify(lead)}\n`, 'utf8');
      return { id: null, stored: false };
    } catch (fallbackError) {
      console.error('[diaco] fallback storage failed:', fallbackError.message);
      return { id: null, stored: false };
    }
  }
}

/* آینهٔ لیدهای یونان‌نشین در شیت اصلی (همان شیت فرم‌های اتریش) تا تیم همهٔ
   فرم‌ها را در یک سند ببیند. خطای این مرحله ثبت اصلی را خراب نمی‌کند. */
/* وبهوک شیت یونان؛ اگر متغیر اختصاصی تنظیم شده باشد از آن استفاده می‌شود،
   در غیر این صورت همان وبهوک شیت اصلی (تب یونان از روی همین ردیف‌ها ساخته می‌شود). */
function greeceSheetHook() {
  const url = String(process.env.GREECE_SHEETS_WEBHOOK_URL || '').trim();
  if (url) {
    return {
      url,
      secret: String(process.env.GREECE_SHEETS_WEBHOOK_SECRET || process.env.OTRISH_SHEETS_WEBHOOK_SECRET || '').trim()
    };
  }
  return otrishSheetWebhook();
}

async function pushGreeceLeadMirror(lead) {
  if (!/یونان/.test(String(lead.source || ''))) return { skipped: true };
  const hook = greeceSheetHook();
  if (!hook.url) return { skipped: true };
  let profile = {};
  try { profile = JSON.parse(lead.profile || '{}'); } catch { profile = {}; }
  const kindLabel = lead.kind === 'newsletter' ? 'خبرنامه' : lead.kind === 'assessment' ? 'ارزیابی مهاجرتی' : 'تماس';
  /* تاریخ خوانا (متن، نه عدد سریال شیت) */
  const stamp = (() => {
    try {
      return new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran', day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date());
    } catch { return otrishSheetStamp(); }
  })();
  /* ستون‌های موجود شیت (شماره تماس، ایمیل، سن، مدرک، زبان، هدف، توضیحات، بودجه)
     دوباره استفاده می‌شوند تا داده در جای درست بنشیند و ستون تکراری ساخته نشود. */
  const headers = ['فرم یونان‌نشین', 'کد رهگیری', 'تاریخ ثبت', 'نوع درخواست', 'نام و نام خانوادگی',
    'شماره تماس(واتس آپ)', 'آدرس ایمیل', 'هدف', 'توضیحات و اطلاعات اضافی',
    'سن', 'بالاترین مدرک تحصیلی', 'سطح زبان انگلیسی', 'بودجه تقریبی برای مهاجرت (یورو)', 'منبع ثبت'];
  /* امتیاز ارزیابی در متن توضیحات می‌آید تا ستون تازه‌ای به شیت اضافه نشود. */
  const messageWithScore = lead.score == null
    ? lead.message
    : `${lead.message}\nامتیاز ارزیابی: ${lead.score} از ۱۰۰`;
  const values = ['یونان‌نشین', lead.code, stamp, kindLabel,
    otrishSheetCell(lead.name, 120), otrishSheetCell(lead.phone, 30), otrishSheetCell(lead.email, 160),
    otrishSheetCell(lead.topic || profile.purpose || '', 160), otrishSheetCell(messageWithScore, 900),
    otrishSheetCell(profile.age || '', 10), otrishSheetCell(profile.education || '', 40),
    otrishSheetCell(profile.english || '', 40),
    otrishSheetCell(profile.assetsEUR || profile.funds || profile.financialRange || '', 20),
    otrishSheetCell(lead.source, 160)];
  try {
    const response = await fetch(hook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ secret: hook.secret, headers, values }),
      signal: AbortSignal.timeout(12_000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) throw new Error('mirror_not_saved');
    return { ok: true, row: Number(data.row) || 0 };
  } catch (error) {
    console.warn('[diaco] greece sheet mirror failed:', error?.message || error);
    return { ok: false };
  }
}

async function syncDiaLead(lead, id) {
  const webhook = getDiaSheetsWebhookConfig();
  const config = webhook ? null : getDiaSheetsConfig();
  if ((!webhook && !config) || !id) {
    return { synced: false, reason: !id ? 'missing_id' : 'not_configured' };
  }
  try {
    let result = { row: 0, emailSent: false, sender: '' };
    if (webhook) result = await appendDiaLeadToWebhook(webhook, lead);
    else result = await appendDiaLeadToSheet(config, lead);
    await db.markDiaLeadSheet(id, true, null);
    const mirror = await pushGreeceLeadMirror(lead);
    return { synced: true, mode: webhook ? 'apps_script_webhook' : 'service_account', mirrorRow: mirror.row || 0, ...result };
  } catch (error) {
    console.warn('[diaco] Google Sheets sync failed:', error.message);
    await db.markDiaLeadSheet(id, false, error.message).catch(() => {});
    return { synced: false, reason: 'sheet_error' };
  }
}

function diaLeadPayload(req, kind) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const name = diaClean(body.name || profile.fullName, 120);
  const phone = diaPhone(body.phone || profile.phone);
  const email = diaEmail(body.email || profile.email);
  const topic = diaClean(body.topic || body.subject || body.service, 180);
  let message = diaClean(body.message, 2500);
  if (!message && typeof body.fields === 'object' && body.fields) {
    message = Object.entries(body.fields)
      .filter(([, value]) => value != null && String(value).trim())
      .map(([key, value]) => `${key}: ${String(value).trim()}`)
      .join('\n')
      .slice(0, 2500);
  }
  const scoreNumber = Number(body.score);
  const score = Number.isFinite(scoreNumber) ? Math.max(0, Math.min(100, Math.round(scoreNumber))) : null;
  const meta = diaLeadMeta(req);
  const source = diaClean(body.source, 160) || (
    kind === 'assessment' ? 'پرتال دیاکو — فرم ارزیابی آنلاین' :
    kind === 'newsletter' ? 'پرتال دیاکو — فرم خبرنامه' :
    profile.formType === 'consultation' ? 'پرتال دیاکو — فرم مشاوره آنلاین' :
    'پرتال دیاکو — فرم تماس'
  );
  return {
    code: diaLeadCode(kind),
    kind,
    name,
    phone,
    email,
    topic,
    message,
    profile: JSON.stringify(profile).slice(0, 8000),
    score,
    source,
    path: meta.path,
    utm: meta.utm,
    ip: meta.ip,
    ua: meta.ua,
    consent: diaConsent(body.consent || profile.consent),
    fingerprint: diaLeadHash(`${kind}|${phone}|${email}|${name}|${JSON.stringify(profile)}`),
    sheet_synced: false,
    sheet_error: null,
    created_at: Date.now(),
  };
}

function diaValidateLead(lead) {
  if (lead.kind === 'newsletter') {
    if (!lead.email) return 'آدرس ایمیل نامعتبر است.';
    return '';
  }
  if (lead.name.length < 2) return 'لطفاً نام و نام خانوادگی را کامل وارد کنید.';
  /* در فرم ارزیابی، موبایل اختیاری است و ایمیل معتبر جای آن را می‌گیرد. */
  if (lead.phone && !/^\+?\d{9,15}$/.test(lead.phone)) return 'شماره تماس نامعتبر است.';
  if (lead.kind === 'assessment') {
    if (!lead.phone && !lead.email) return 'برای دریافت نتیجه، ایمیل یا شماره موبایل معتبر لازم است.';
    if (!lead.consent) return 'برای دریافت گزارش، تأیید حریم خصوصی الزامی است.';
    let profile = {};
    try { profile = JSON.parse(lead.profile || '{}'); } catch { profile = {}; }
    if (!profile || typeof profile !== 'object' || Object.keys(profile).length < 4) {
      return 'اطلاعات ارزیابی ناقص است. لطفاً مراحل را دوباره تکمیل کنید.';
    }
  }
  if (lead.kind === 'contact' && lead.message.length < 3) return 'متن پیام را وارد کنید.';
  return '';
}

function diaCsvResponse(res, kind, rows) {
  const safeKind = ['assessment', 'contact', 'newsletter'].includes(kind) ? kind : 'assessment';
  const csv = diaLeadCsv(safeKind, rows);
  res.status(200);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `inline; filename="dia-${safeKind}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.end(csv);
}

/* ---------------- گزارش هفتگی لیدها ----------------
   شمارش روزبه‌روز هفت روز اخیر به وقت تهران (UTC+3:30) و مقایسه با هفت روز
   قبل، تا رشد یا افت فرم‌ها در یک نگاه دیده شود. */
const DIA_TEHRAN_OFFSET_MS = 3.5 * 60 * 60 * 1000;
const DIA_WEEKLY_KINDS = ['assessment', 'newsletter', 'contact'];

function diaTehranDayKey(ts) {
  const date = new Date(Number(ts) + DIA_TEHRAN_OFFSET_MS);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

function diaWeeklyLeadsReport(leads) {
  const rows = Array.isArray(leads) ? leads : [];
  const today = diaTehranDayKey(Date.now());
  const days = [];
  for (let index = 13; index >= 0; index -= 1) {
    const key = diaTehranDayKey(Date.now() - index * 86400000);
    const date = new Date(`${key}T00:00:00.000Z`);
    let label = key;
    try {
      label = new Intl.DateTimeFormat('fa-IR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(date);
    } catch (error) { /* برچسب تاریخ میلادی می‌ماند */ }
    const bucket = { key, label, assessment: 0, newsletter: 0, contact: 0, total: 0 };
    for (const row of rows) {
      if (diaTehranDayKey(row.created_at) !== key) continue;
      if (!Object.hasOwn(bucket, row.kind) || !DIA_WEEKLY_KINDS.includes(row.kind)) continue;
      bucket[row.kind] += 1;
      bucket.total += 1;
    }
    days.push(bucket);
  }
  const sum = (list) => DIA_WEEKLY_KINDS.reduce((total, kind) => {
    total[kind] = list.reduce((count, day) => count + day[kind], 0);
    return total;
  }, { total: list.reduce((count, day) => count + day.total, 0) });
  return {
    ok: true,
    generatedAt: Date.now(),
    weekStart: days[7].key,
    weekEnd: today,
    days: days.slice(7),
    totals: sum(days.slice(7)),
    previous: sum(days.slice(0, 7))
  };
}

/* متن ایمیل گزارش هفتگی: هفت ستون روزبه‌روز و مقایسهٔ هفتهٔ قبل. */
function diaWeeklyEmail(report) {
  const days = Array.isArray(report.days) ? report.days : [];
  const totals = report.totals || {};
  const previous = report.previous || {};
  const faNum = (value) => String(Number(value) || 0).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
  const diff = (Number(totals.total) || 0) - (Number(previous.total) || 0);
  const trend = diff === 0 ? 'بدون تغییر' : diff > 0 ? `${faNum(diff)} بیشتر از هفتهٔ قبل` : `${faNum(Math.abs(diff))} کمتر از هفتهٔ قبل`;
  const cell = 'padding:8px 10px;border-bottom:1px solid #eaf2f7;font-size:12.5px';
  const dayRows = days.map((day) => `<tr>
    <td style="${cell};color:#0b2933;font-weight:bold">${mailEsc(day.label)}</td>
    <td style="${cell};color:#5d737c">${faNum(day.assessment)}</td>
    <td style="${cell};color:#5d737c">${faNum(day.newsletter)}</td>
    <td style="${cell};color:#5d737c">${faNum(day.contact)}</td>
    <td style="${cell};color:#0b2933;font-weight:bold">${faNum(day.total)}</td>
  </tr>`).join('');
  const body = `
  <p style="margin:0 0 16px">خلاصهٔ درخواست‌های هفت روز اخیر به وقت تهران در پرتال دیاکو.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e1eaf0;border-radius:12px;margin:0 0 18px">
    <tr style="background:#f4f9fb">
      <td style="padding:9px 10px;font-size:11.5px;color:#5d737c;font-weight:bold">روز</td>
      <td style="padding:9px 10px;font-size:11.5px;color:#5d737c;font-weight:bold">ارزیابی</td>
      <td style="padding:9px 10px;font-size:11.5px;color:#5d737c;font-weight:bold">خبرنامه</td>
      <td style="padding:9px 10px;font-size:11.5px;color:#5d737c;font-weight:bold">تماس</td>
      <td style="padding:9px 10px;font-size:11.5px;color:#5d737c;font-weight:bold">مجموع</td>
    </tr>${dayRows}</table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px">
    <tr><td style="padding:9px 12px;color:#718891;font-size:12px">این هفته</td><td style="padding:9px 12px;color:#0b2933;font-size:13px;font-weight:bold">${faNum(totals.total)} درخواست</td></tr>
    <tr><td style="padding:9px 12px;color:#718891;font-size:12px">هفتهٔ قبل</td><td style="padding:9px 12px;color:#0b2933;font-size:13px;font-weight:bold">${faNum(previous.total)} درخواست</td></tr>
    <tr><td style="padding:9px 12px;color:#718891;font-size:12px">روند</td><td style="padding:9px 12px;color:#0b2933;font-size:13px;font-weight:bold">${trend}</td></tr>
  </table>`;
  const fields = {
    'این هفته': `${Number(totals.total) || 0} درخواست`,
    'هفتهٔ قبل': `${Number(previous.total) || 0} درخواست`,
    'روند': trend
  };
  for (const day of days) {
    fields[day.label] = `ارزیابی ${Number(day.assessment) || 0} · خبرنامه ${Number(day.newsletter) || 0} · تماس ${Number(day.contact) || 0} · مجموع ${Number(day.total) || 0}`;
  }
  return {
    subject: `[دیاکو] گزارش هفتگی لیدها — ${faNum(totals.total)} درخواست`,
    html: assessmentEmailShell({ title: 'گزارش هفتگی درخواست‌ها', badge: 'دیا کو', body }),
    fields,
    text: [
      'گزارش هفتگی درخواست‌های دیاکو',
      ...days.map((day) => `${day.label}: ارزیابی ${day.assessment}، خبرنامه ${day.newsletter}، تماس ${day.contact}، مجموع ${day.total}`),
      `این هفته: ${totals.total} — هفتهٔ قبل: ${previous.total} — روند: ${trend}`
    ].join('\n')
  };
}

function diaLeadProfileJson(row) {
  try {
    return row && row.profile ? JSON.parse(row.profile) : {};
  } catch (error) {
    return {};
  }
}

async function diaHostMiddleware(req, res, next) {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  const host = resolveEffectiveHost(req);
  /* یونان‌نشین از همین API برای ثبت فرم تماس، خبرنامه و ارزیابی مهاجرتی استفاده می‌کند. */
  const greeceLeadApi = GREECE_HOSTS.has(host) && /^\/api\/(lead|newsletter|contact)(\/status)?\/?$/.test(req.path);
  if (!DIA_HOSTS.has(host) && !greeceLeadApi) return next();

  /* www فقط یک نام تزئینی است؛ همهٔ درخواست‌ها به دامنهٔ اصلی می‌روند. */
  if (rawHost === 'www.dia-co.ir') {
    return res.redirect(301, `https://dia-co.ir${req.originalUrl}`);
  }
  /* اگر پروکسی HTTPS را terminate می‌کند، نسخهٔ HTTP نباید ۲۰۰ بدهد. */
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (KNOWN_PRODUCTION_HOSTS.has(rawHost) && forwardedProto === 'http') {
    return res.redirect(301, `https://${rawHost}${req.originalUrl}`);
  }

  if (req.path.startsWith('/api/')) {
    /* ورود، خروج، نشست و تحلیل سئو با همان APIهای سراسری انجام می‌شوند؛
       بقیهٔ مسیرهای /api فقط مخصوص پرتال دیاکو است. */
    if (/^\/api\/(login|logout|session)\/?$/.test(req.path)) return next();
    if (req.method === 'GET' && req.path === '/api/dia-engagement') return next();
    if (req.method === 'GET' && req.path === '/api/admin/seo-audit-dia') return next();
    if (req.method === 'POST' && req.path === '/api/admin/seo-refresh-dia') return next();
    /* گزارش‌های CSP که مرورگر خودکار می‌فرستد نباید خطای ۴۰۴ در کنسول بسازند. */
    if (req.method === 'POST' && req.path === '/api/csp-report') return res.status(204).end();

    /* فهرست فرم‌های دریافتی دیاکو برای پنل مدیریت: ارزیابی، خبرنامه و تماس. */
    if (req.path === '/api/admin/dia/leads' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      const rows = [];
      for (const kind of ['assessment', 'newsletter', 'contact']) {
        try {
          const chunk = await db.listDiaLeads(kind, 2000);
          for (const item of chunk) rows.push(item);
        } catch (error) {
          console.warn('[diaco] lead list failed:', kind, error.message);
        }
      }
      rows.sort((a, b) => Number(b.created_at) - Number(a.created_at));
      const counts = {};
      for (const row of rows) counts[row.kind || 'other'] = (counts[row.kind || 'other'] || 0) + 1;
      return json(res, 200, {
        total: rows.length,
        counts,
        leads: rows.map((row) => ({
          code: row.code,
          kind: row.kind,
          name: row.name,
          phone: row.phone,
          email: row.email,
          topic: row.topic,
          message: row.message,
          score: row.score,
          source: row.source,
          path: row.path,
          sheetSynced: !!row.sheet_synced,
          follow: ['new', 'progress', 'done'].includes(String(row.follow || '')) ? row.follow : 'new',
          createdAt: Number(row.created_at),
          profile: diaLeadProfileJson(row)
        }))
      }, { 'Cache-Control': 'no-store' });
    }

    /* خروجی CSV فهرست دریافتی‌های دیاکو برای دانلود در اکسل — نیازمند نشست مدیر. */
    if (req.path === '/api/admin/dia/leads.csv' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      const kind = ['assessment', 'newsletter', 'contact'].includes(String(req.query.kind || ''))
        ? String(req.query.kind)
        : 'assessment';
      try {
        const rows = await db.listDiaLeads(kind, 5000);
        const stamp = new Date().toISOString().slice(0, 10);
        res.status(200);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="dia-${kind}-${stamp}.csv"`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.end(diaLeadCsv(kind, rows));
      } catch (error) {
        console.error('[diaco] csv export failed:', error.message);
        return json(res, 500, { error: 'export_failed' });
      }
    }

    /* نمای ادغام‌شده: خلاصهٔ درخواست‌های اتریش‌نشین داخل همان پنل دیاکو.
       هر دو سایت روی یک سرور و یک پایگاه داده هستند؛ فقط همین چند شمارش
       و آخرین ردیف‌ها برای انتخاب سایت «اتریش‌نشین» لازم است. */
    if (req.path === '/api/admin/merged/otrish' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      try {
        const [requests, afterRows, needRows] = await Promise.all([
          db.listRequests(300).catch(() => []),
          db.listAfterArrivalLeads(300).catch(() => []),
          db.listNeedsSubmissions(300).catch(() => [])
        ]);
        const assessment = requests.map(rowToJson);
        return json(res, 200, {
          ok: true,
          generatedAt: Date.now(),
          counts: { assessment: assessment.length, afterArrival: afterRows.length, needs: needRows.length },
          assessment: assessment.slice(0, 15),
          afterArrival: afterRows.map(afterArrivalRowToJson).slice(0, 10),
          needs: needRows.map(needsRowToJson).slice(0, 10)
        }, { 'Cache-Control': 'no-store' });
      } catch (error) {
        console.error('[diaco] merged panel data failed:', error.message);
        return json(res, 500, { ok: false, error: 'merged_failed' });
      }
    }

    /* خروجی واقعی اکسل (.xlsx) — یک برگه برای هر فرم؛ با ?kind= فقط همان فرم. */
    if (req.path === '/api/admin/dia/leads.xlsx' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      const kind = ['assessment', 'newsletter', 'contact'].includes(String(req.query.kind || ''))
        ? String(req.query.kind)
        : '';
      try {
        const rows = await db.listDiaLeads(kind || 'all', 5000);
        const groups = { assessment: [], contact: [], newsletter: [] };
        for (const row of rows) {
          if (groups[row.kind]) groups[row.kind].push(row);
        }
        if (kind) {
          for (const name of Object.keys(groups)) if (name !== kind) delete groups[name];
        }
        const stamp = new Date().toISOString().slice(0, 10);
        const buffer = diaLeadsXlsx(groups);
        res.status(200);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="dia-${kind || 'forms'}-${stamp}.xlsx"`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.end(buffer);
      } catch (error) {
        console.error('[diaco] xlsx export failed:', error.message);
        return json(res, 500, { error: 'export_failed' });
      }
    }

    /* گزارش هفتگی لیدها — شمارش روزبه‌روز ۷ روز اخیر و مقایسه با هفتهٔ قبل. */
    if (req.path === '/api/admin/dia/leads-weekly' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      try {
        const rows = await db.listDiaLeads('all', 5000);
        return json(res, 200, diaWeeklyLeadsReport(rows), { 'Cache-Control': 'no-store' });
      } catch (error) {
        console.error('[diaco] weekly report failed:', error.message);
        return json(res, 500, { ok: false, error: 'weekly_failed' });
      }
    }

    /* اکسل گزارش هفتگی: همان اعداد کارت هفتگی با توزیع روزبه‌روز. */
    if (req.path === '/api/admin/dia/leads-weekly.xlsx' && req.method === 'GET') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      try {
        const rows = await db.listDiaLeads('all', 5000);
        const stamp = new Date().toISOString().slice(0, 10);
        const buffer = diaWeeklyXlsx(diaWeeklyLeadsReport(rows));
        res.status(200);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="dia-weekly-${stamp}.xlsx"`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.end(buffer);
      } catch (error) {
        console.error('[diaco] weekly xlsx failed:', error.message);
        return json(res, 500, { error: 'export_failed' });
      }
    }

    /* ارسال گزارش هفتگی به ایمیل مدیر، از دکمهٔ پنل و فقط با نشست مدیر. */
    if (req.path === '/api/admin/dia/leads-weekly-email' && req.method === 'POST') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
      try {
        const rows = await db.listDiaLeads('all', 5000);
        const mail = diaWeeklyEmail(diaWeeklyLeadsReport(rows));
        const sent = await sendOtrishMail({
          to: OTRISH_ADMIN_EMAIL,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          tag: 'weekly'
        });
        if (sent.ok) return json(res, 200, { ok: true, via: sent.via || 'smtp' });
        /* وقتی هاست SMTP را می‌بندد، همان مسیر فرم‌سابمیت آژانس استفاده می‌شود. */
        try {
          const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(OTRISH_ADMIN_EMAIL)}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Origin: 'https://dia-co.ir',
              Referer: 'https://dia-co.ir/workspace-admin.html'
            },
            body: JSON.stringify(Object.assign({
              _subject: mail.subject,
              _template: 'table',
              _captcha: 'false',
              page: 'https://dia-co.ir/workspace-admin.html'
            }, mail.fields || {})),
            signal: AbortSignal.timeout(9_000)
          });
          const reply = await response.text();
          if (/"success"\s*:\s*(true|"true")/.test(reply)) return json(res, 200, { ok: true, via: 'formsubmit' });
          console.warn('[diaco] weekly email formsubmit failed:', response.status);
        } catch (error) {
          console.warn('[diaco] weekly email formsubmit failed:', error?.message || error);
        }
        return json(res, 502, { ok: false, error: sent.reason || 'send_failed' });
      } catch (error) {
        console.error('[diaco] weekly email failed:', error.message);
        return json(res, 500, { ok: false, error: 'email_failed' });
      }
    }

    /* وضعیت پیگیری هر لید دیاکو: new | progress | done */
    if (req.method === 'PATCH' && /^\/api\/admin\/dia\/leads\/[^/]+\/follow\/?$/.test(req.path)) {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
      const code = decodeURIComponent(String(req.path.split('/')[5] || '')).slice(0, 80);
      const follow = ['new', 'progress', 'done'].includes(req.body?.follow) ? req.body.follow : '';
      if (!code || !follow) return json(res, 400, { error: 'bad_follow' });
      try {
        const result = await db.setDiaLeadFollowState(code, follow);
        if (!result.changes) return json(res, 404, { error: 'not_found' });
        return json(res, 200, { ok: true, follow });
      } catch (error) {
        console.error('[diaco] follow update failed:', error.message);
        return json(res, 500, { error: 'update_failed' });
      }
    }

    /* بررسی شبانهٔ دستی تحلیل‌گر سئو — همان روال خودکار ساعت ۰۳:۰۰، با ثبت زمان در لاگ. */
    if (req.method === 'POST' && req.path === '/api/admin/dia/nightly-check') {
      if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
      if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
      const before = diaSeoReportState();
      const hours = Number.isFinite(before.age) ? Math.round(before.age / 3_600_000) : '—';
      console.log(`[seo-dia] nightly 03:00 check running (manual, Tehran ${diaTehranStamp()}): ${before.total} صفحه در گزارش، ${hours} ساعت پیش، ${diaBlogPageCount()} صفحه در بسته`);
      try {
        const result = await refreshDiaSeoAnalyzer('manual nightly 03:00');
        const after = diaSeoReportState();
        console.log(`[seo-dia] nightly 03:00 finished (manual, Tehran ${diaTehranStamp()}): ${result.ok ? 'ok' : 'failed'} — ${after.total} صفحه، میانگین ${after.averageScore}`);
        return json(res, result.ok ? 200 : (result.error === 'memory_busy' ? 503 : 500), { ...result, ...after });
      } catch (error) {
        console.error('[seo-dia] nightly 03:00 manual failed:', error.message);
        return json(res, 500, { ok: false, error: 'nightly_failed' });
      }
    }

    if (req.path === '/api/health' && req.method === 'GET') {
      const sheets = getDiaSheetsConfig();
      const sheetWebhook = getDiaSheetsWebhookConfig();
      /* وضعیت سلامت فقط «سالم/ناسالم» را برمی‌گرداند؛ وضعیت شیت، آرشیو و
         کلید خروجی اطلاعات داخلی است و نباید عمومی باشد. */
      return json(res, 200, {
        status: 'ok',
        service: 'diaco',
        timestamp: new Date().toISOString(),
      });
    }
    if (req.path === '/api/seo/inspect' && req.method === 'GET') {
      return json(res, 200, { success: true, path: req.query.path || '/', seo: getPageSeo(String(req.query.path || '/')) });
    }

    if (req.path === '/api/export/leads.csv' && req.method === 'GET') {
      if (!DIA_EXPORT_KEY || !diaExportKeyMatches(req.query.key)) {
        return json(res, 404, { error: 'not_found' });
      }
      const kind = diaLeadKindFromBody(req.query.type) || 'assessment';
      try {
        const rows = await db.listDiaLeads(kind, 5000);
        /* اگر ثبت مستقیم در شیت فعال باشد، ردیف‌هایی که قبلاً همان‌جا
           نوشته شده‌اند دوباره از طریق IMPORTDATA وارد نمی‌شوند. */
        const directSheetEnabled = !!(getDiaSheetsWebhookConfig() || getDiaSheetsConfig());
        const exportRows = directSheetEnabled
          ? rows.filter((row) => !row.sheet_synced)
          : rows;
        return diaCsvResponse(res, kind, exportRows);
      } catch (error) {
        console.error('[diaco] export failed:', error.message);
        return json(res, 500, { error: 'export_failed' });
      }
    }

    if (req.path === '/api/newsletter/status' && req.method === 'GET') {
      try {
        const status = await getDiaSheetsStatus();
        return json(res, 200, status);
      } catch (statusError) {
        return json(res, 200, { configured: false, reachable: false, error: String(statusError.message || statusError).slice(0, 160) });
      }
    }

    if ((req.path === '/api/lead' || req.path === '/api/newsletter' || req.path === '/api/contact') && req.method === 'POST') {
      if (!isSameOrigin(req)) return json(res, 403, { success: false, error: 'bad_origin' });
      /* سقف درخواست بر اساس نشانی واقعی کاربر (آخرین حلقهٔ X-Forwarded-For)؛
         req.ip با trust proxy از اولین مقدار X-Forwarded-For می‌آمد و با جعل هدر دور زده می‌شد. */
      if (diaLeadRateLimited(clientIp(req))) {
        return json(res, 429, { success: false, error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً بعداً تلاش فرمایید.' });
      }

      /* فرم تماس اپ یونان‌نشین فیلدهای name/contact/route/message دارد. */
      if (req.path === '/api/contact') {
        const raw = req.body && typeof req.body === 'object' ? req.body : {};
        const contact = String(raw.contact || '').trim();
        const isEmail = contact.includes('@');
        req.body = {
          kind: 'contact',
          name: raw.name,
          email: isEmail ? contact : '',
          phone: isEmail ? '' : contact,
          topic: raw.route,
          message: raw.message,
          source: 'پرتال یونان‌نشین — فرم تماس'
        };
      }
      const requestedKind = req.path === '/api/newsletter' ? 'newsletter' : req.body?.kind;
      const kind = diaLeadKindFromBody(requestedKind);
      if (!kind) return json(res, 400, { success: false, error: 'نوع درخواست نامعتبر است.' });

      const lead = diaLeadPayload(req, kind);
      const assessmentResult = kind === 'assessment' ? computeDiaAssessmentScore(lead) : null;
      if (assessmentResult) lead.score = assessmentResult.score;
      const validationError = diaValidateLead(lead);
      if (validationError) return json(res, 400, { success: false, error: validationError });

      if (kind === 'newsletter') {
        const recent = await db.findDiaLeadByEmail(lead.email, Date.now() - 24 * 60 * 60 * 1000).catch(() => null);
        if (recent) {
          /* ردیف تکراری در شیت ساخته نمی‌شود، اما صندوق شرکت از تلاش دوباره باخبر می‌شود. */
          const repeatNotice = await sendDiaContactEmail({
            ...lead,
            code: recent.code || lead.code,
            source: 'پرتال دیاکو — فرم خبرنامه (عضویت تکراری)',
            message: `این ایمیل قبلاً در خبرنامه ثبت شده بود و دوباره تلاش کرد.\nحوزه علاقه‌مندی: ${lead.topic || '—'}`
          }).catch((error) => {
            console.warn('[diaco] repeat newsletter notice failed:', error?.message || error);
            return { ok: false, reason: 'network_error' };
          });
          return json(res, 200, {
            success: true,
            alreadySubscribed: true,
            message: 'این ایمیل قبلاً در خبرنامه دیاکو ثبت شده است.',
            syncedToGoogleSheet: !!recent.sheet_synced,
            emailForwarded: !!(repeatNotice && repeatNotice.ok)
          });
        }
      } else {
        const recent = await db.findRecentDiaLead(lead.fingerprint, Date.now() - 5 * 60 * 1000).catch(() => null);
        if (recent) {
          return json(res, 200, {
            success: true,
            duplicate: true,
            code: recent.code,
            message: 'این درخواست قبلاً ثبت شده است. کارشناسان دیاکو با شما تماس می‌گیرند.'
          });
        }
      }

      const stored = await saveDiaLead(lead);
      if (!stored.stored) {
        return json(res, 503, { success: false, error: 'ثبت درخواست موقتاً ممکن نیست. لطفاً دقایقی دیگر تلاش کنید.' });
      }

      const sheet = await syncDiaLead(lead, stored.id);
      /* برای هر سه نوع درخواست (تماس، ارزیابی و خبرنامه) یک ایمیل جداگانه
         به صندوق رسمی دیاکو می‌رود. خطای ایمیل باعث از دست رفتن لید نمی‌شود. */
      const email = await sendDiaContactEmail(lead).catch((error) => {
        console.warn('[diaco] lead email failed:', error?.message || error);
        return { ok: false, reason: 'network_error' };
      });
      /* ایمیل خوش‌آمد فقط برای ثبت‌نام تازهٔ خبرنامه به خودِ متقاضی می‌رود. */
      const welcome = kind === 'newsletter'
        ? await sendDiaNewsletterWelcomeEmail(lead)
        : null;
      const base = {
        success: true,
        ok: true,
        referenceId: lead.code,
        code: lead.code,
        score: assessmentResult ? assessmentResult.score : null,
        scoreBand: assessmentResult ? assessmentResult.band : '',
        strengths: assessmentResult ? assessmentResult.strengths : [],
        nextSteps: assessmentResult ? assessmentResult.nextSteps : [],
        resultSummary: assessmentResult ? assessmentResult.summary : '',
        resultEmailSent: !!(sheet && sheet.emailSent),
        ackEmailSent: !!(sheet && sheet.emailSent),
        ackEmailSender: (sheet && sheet.sender) || '',
        syncedToGoogleSheet: sheet.synced,
        emailForwarded: !!(email && email.ok),
        welcomeEmailSent: !!(welcome && welcome.ok),
        emailActivationRequired: !!(email && email.pendingActivation),
        message: kind === 'assessment'
          ? 'گزارش ارزیابی شما ثبت شد و در فهرست بررسی کارشناسان دیاکو قرار گرفت.'
          : kind === 'newsletter'
            ? (welcome && welcome.ok
                ? 'عضویت شما در خبرنامه دیاکو ثبت شد؛ ایمیل تأیید به آدرس شما ارسال شد.'
                : 'عضویت شما در خبرنامه دیاکو ثبت شد.')

            : 'درخواست شما ثبت شد و کارشناسان دیاکو با شما تماس می‌گیرند.'
      };
      return json(res, 200, base);
    }

    return json(res, 404, { error: 'not_found' });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).type('text/plain').send('Method not allowed');
  }

  /* آدرس لاتین به نسخهٔ فارسی و پایدار خودش ۳۰۱ می‌شود تا لینک‌های قدیمی
     و اعتبارشان حفظ شود و فقط یک نشانی کانونیکال بماند. */
  const diaPath = diaNormalizePath(req.path);
  const diaAuthorTarget = DIA_AUTHOR_ALIASES.get(diaPath);
  if (diaAuthorTarget) {
    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.redirect(301, encodeURI(diaAuthorTarget) + query);
  }
  const diaPersianTarget = DIA_LATIN_TO_PERSIAN.get(diaPath);
  if (diaPersianTarget) {
    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.redirect(301, encodeURI(diaPersianTarget) + query);
  }
  /* آدرس قدیمی با اسلش انتهایی مستقیم به مقصد نهایی ۳۰۱ می‌شود تا زنجیرهٔ
     ریدایرکت دو مرحله‌ای نشود. */
  if (req.path.length > 1 && req.path.endsWith('/') && redirectDiaLegacy(req, res, diaPath)) return;
  if (req.path.length > 1 && req.path.endsWith('/')) {
    return res.redirect(301, req.path.replace(/\/+$/, ''));
  }
  /* آدرس فارسی به همان مسیر لاتین نگاشت می‌شود تا متادیتا و محتوای همان
     صفحه سرو شود؛ این کار آدرس لاتین را از دید خزنده پنهان نمی‌کند. */
  const effectivePath = DIA_PERSIAN_TO_LATIN.get(diaPath) || diaPath;

  /* نسخهٔ index.html نباید به‌صورت یک آدرس مستقل با کد ۲۰۰ سرو شود؛
     عنوان و محتوای متفاوت آن برای موتور جست‌وجو محتوای تکراری است. */
  if (diaPath === '/index.html' || diaPath === '/index.htm') {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.redirect(301, '/');
  }

  /* فهرست دانش برای موتورهای هوش مصنوعی؛ از محتوای واقعی سایت ساخته شده
     و با هر انتشار خودبه‌خود تازه می‌شود. */
  if (effectivePath === '/llms.txt' || effectivePath === '/llms-full.txt') {
    if (!DIA_LLMS) {
      return res.status(503).type('text/plain').send('llms.txt is starting');
    }
    const body = effectivePath === '/llms.txt' ? DIA_LLMS.index : DIA_LLMS.full;
    res.status(200);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Diaco', '1');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.end(req.method === 'HEAD' ? undefined : body);
  }

  /* صفحات حقوقی: HTML مستقل، ایندکس‌پذیر و لینک‌شده از فوتر. */
  const legalPath = String(effectivePath).replace(/\.html$/i, '');
  if (DIA_LEGAL_PAGES.has(legalPath)) {
    const file = path.join(DIA_DIR, DIA_LEGAL_PAGES.get(legalPath));
    if (!fs.existsSync(file)) return sendDia404(req, res);
    const entry = diaLegalEntry(file, legalPath);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('X-Diaco', '1');
    res.setHeader('X-Diaco-Legal', '1');
    res.setHeader('ETag', entry.etag);
    res.setHeader('Last-Modified', entry.lastModified);
    if (diaNotModified(req, entry)) { res.status(304); return res.end(); }
    return res.end(req.method === 'HEAD' ? undefined : entry.html);
  }

  /* پنل مدیریت دیاکو: فرم‌های ارزیابی دریافتی و تحلیل سئو.
     صفحه خودش فرم ورود دارد؛ اگر بازدیدکننده نشست نداشته باشد نباید ۴۰۴ ببیند.
     APIها جداگانه و فقط با نشست مدیر پاسخ می‌دهند. */
  if ((effectivePath === '/workspace-admin.html' || effectivePath === '/workspace-admin')
    && (req.method === 'GET' || req.method === 'HEAD')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Diaco', '1');
    if (req.method === 'HEAD') { res.status(200); return res.end(); }
    const file = path.join(DIA_DIR, 'workspace-admin.html');
    if (!fs.existsSync(file)) return sendDia404(req, res);
    return res.sendFile(file);
  }

  /* تحلیل‌گر سئوی دیاکو: فقط مدیر؛ نسخهٔ وبلاگ و دسته‌های dia-co.ir. */
  if ((effectivePath === '/seo-analyzer' || effectivePath === '/seo-analyzer/dia' || effectivePath === '/seo-analyzer/audit')
    && (req.method === 'GET' || req.method === 'HEAD')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Diaco', '1');
    return currentSession(req).then(session => {
      if (!session) return sendDia404(req, res);
      let html = '';
      try {
        const file = effectivePath === '/seo-analyzer/audit' ? 'site-audit.html' : 'seo-analyzer.html';
        html = fs.readFileSync(path.join(MAIN_DIR, file), 'utf8');
      } catch (error) { html = ''; }
      if (!html) return sendDia404(req, res);
      if (effectivePath === '/seo-analyzer/audit') {
        res.status(200);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.end(req.method === 'HEAD' ? undefined : html);
      }
      html = html
        .replace('<title>SEO-Analyzer · تحلیل سئوی مقالات اتریش‌نشین</title>', '<title>SEO-Analyzer · تحلیل سئوی مقالات دیاکو</title>')
        .replace('اتریش‌نشین · SEO-Analyzer', 'دیاکو · SEO-Analyzer')
        .replace('میانگین امتیاز سئوی مقاله‌ها و اخبار اتریش', 'میانگین امتیاز سئوی مقاله‌ها و اخبار دیاکو')
        .replace('مقاله و خبر اتریش‌نشین', 'مقاله و خبر دیاکو')
        .replace('ماتریس سئوی مقالات اتریش', 'ماتریس سئوی مقالات دیاکو')
        .replace('href="/workspace-admin.html"', 'href="/workspace-admin.html"')
        .replace("'/api/admin/seo-audit'", "'/api/admin/seo-audit-dia'");
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(req.method === 'HEAD' ? undefined : html);
    });
  }

  /* فرم ارزیابی مرحله‌ای: صفحهٔ مستقل و سبک، بدون بارگذاری پوستهٔ SPA. */
  if (effectivePath === '/assessment') {
    const entry = DIA_ASSESSMENT_ENTRY;
    if (!entry) {
      return res.status(503).type('text/plain').send('Assessment form is starting');
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('ETag', entry.etag);
    res.setHeader('Last-Modified', entry.lastModified);
    res.setHeader('X-Diaco', '1');
    res.setHeader('X-Diaco-Form', 'assessment');
    if (diaNotModified(req, entry)) {
      res.status(304);
      return res.end();
    }
    res.status(200);
    return res.end(req.method === 'HEAD' ? undefined : entry.html);
  }

  /* آدرس‌های قدیمی گام‌های ارزیابی همگی به همین فرم یکپارچه می‌رسند. */
  if (effectivePath.startsWith('/assessment/')) {
    return res.redirect(301, '/assessment');
  }

  /* هر مقاله یک صفحهٔ ایستا و سئوشدهٔ مستقل دارد؛ آدرس فارسی آن سرو می‌شود
     و آدرس لاتین قدیمی با ۳۰۱ به همان آدرس فارسی منتقل می‌شود. */
  const diaBlogLatinTarget =
    DIA_BLOG_POSTS_LATIN_TO_FA.get(diaPath) ||
    DIA_BLOG_CATEGORIES_LATIN_TO_FA.get(diaPath) ||
    (diaPath === '/blog' ? DIA_BLOG_INDEX : '');
  if (diaBlogLatinTarget) {
    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.redirect(301, encodeURI(diaBlogLatinTarget) + query);
  }
  if (diaPath === DIA_BLOG_INDEX) {
    if (sendDiaBlogPage(req, res, 'blog/index.html')) return;
    return sendDia404(req, res);
  }
  if (diaPath.startsWith(`${DIA_BLOG_CATEGORY_PREFIX}/`)) {
    const latinCategory = DIA_BLOG_CATEGORIES_FA_TO_LATIN.get(diaPath);
    if (latinCategory && sendDiaBlogPage(req, res, `blog/category/${latinCategory}.html`)) return;
    return sendDia404OrRedirect(req, res, diaPath);
  }
  if (diaPath.startsWith(`${DIA_BLOG_INDEX}/`)) {
    const latinPost = DIA_BLOG_POSTS_FA_TO_LATIN.get(diaPath);
    if (latinPost && sendDiaBlogPage(req, res, `blog/${latinPost}.html`)) return;
    return sendDia404OrRedirect(req, res, diaPath);
  }
  if (diaPath.startsWith('/blog/')) {
    return sendDia404OrRedirect(req, res, diaPath);
  }

  /* ترافیک تبلیغات گوگل (utm_medium=cpc/ppc/paid) به فرم ارزیابی می‌رود، نه
     صفحهٔ اصلی؛ پارامترهای کمپین حفظ می‌شوند تا در GA4 نسبت‌دادنی بمانند. */
  if (diaPath === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
    const adQuery = new URL(req.originalUrl, 'https://dia-co.ir').searchParams;
    const adMedium = String(adQuery.get('utm_medium') || '').toLowerCase();
    if (['cpc', 'ppc', 'paid', 'paidsearch', 'display'].includes(adMedium)) {
      return res.redirect(302, '/assessment?' + adQuery.toString());
    }
  }

  const isProdHost = KNOWN_PRODUCTION_HOSTS.has(rawHost);
  const staticHandler = isProdHost ? diaStatic : diaPreviewStatic;
  return staticHandler(req, res, () => {
    if (redirectDiaLegacy(req, res, diaPath)) return;
    if (path.extname(req.path)) {
      return res.status(404).type('text/plain').send('Not found');
    }
    const indexTemplate = isProdHost
      ? DIA_INDEX_TEMPLATE
      : (() => {
          try { return injectDiaAdminNav(fs.readFileSync(path.join(DIA_DIR, 'index.html'), 'utf8')); }
          catch { return DIA_INDEX_TEMPLATE; }
        })();
    if (!indexTemplate) {
      return res.status(503).type('text/plain').send('Diaco site is starting');
    }
    /* هر مسیر بدون فایل که در فهرست مسیرهای واقعی نیست: اگر آدرس قدیمی
       مقاله باشد ۳۰۱ می‌شود، وگرنه ۴۰۴. */
    const isServerOnly = diaIsServerOnlyPath(diaPath);
    if (!DIA_SPA_ROUTES.has(effectivePath) && !isServerOnly) {
      return sendDia404OrRedirect(req, res, diaPath);
    }
    const cacheKey = diaPath || '/';
    let entry = isProdHost ? DIA_HTML_CACHE.get(cacheKey) : null;
    const cacheHit = !!entry;
    if (!entry) {
      let html = indexTemplate;
      try {
        html = injectSeoToHtml(indexTemplate, effectivePath, { canonicalPath: diaPath });
      } catch (error) {
        console.error('[diaco] seo injection failed:', error.message);
      }
      if (isServerOnly || diaIsContentOnlySpa(effectivePath, html)) {
        html = diaStripReactShell(html, effectivePath || diaPath);
      } else {
        html = diaHomeCls(diaInlineHomeCss(diaBlogMobile(diaMetricsSlider(diaOfficeSlider(diaHideHomeMap(diaWithHomeLinks(html, effectivePath), effectivePath), effectivePath), effectivePath), effectivePath), effectivePath), effectivePath);
      }
      entry = diaCacheEntry(html);
      if (isProdHost) {
        if (DIA_HTML_CACHE.size >= DIA_HTML_CACHE_LIMIT) DIA_HTML_CACHE.clear();
        DIA_HTML_CACHE.set(cacheKey, entry);
      }
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', isProdHost ? DIA_SPA_CACHE_CONTROL : 'no-store, no-cache, must-revalidate');
    res.setHeader('ETag', entry.etag);
    res.setHeader('X-Diaco', '1');
    res.setHeader('X-Diaco-Html-Cache', isProdHost ? (cacheHit ? 'hit' : 'miss') : 'preview');
    res.setHeader('Content-Security-Policy', diaCspFor(entry));
    if (isProdHost && diaNotModified(req, entry)) {
      res.status(304);
      return res.end();
    }
    res.status(200);
    return res.end(req.method === 'HEAD' ? undefined : entry.html);
  });
}

app.use(diaHostMiddleware);

const sha256 = value => crypto.createHash('sha256').update(String(value)).digest('hex');

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* ---------- احراز هویت دو مرحله‌ای (TOTP، سازگار با Google Authenticator) ---------- */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32ToBuffer(value) {
  let bits = 0;
  let current = 0;
  const bytes = [];
  for (const char of String(value || '').replace(/[\s=-]/g, '').toUpperCase()) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    current = (current << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((current >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function totpCode(key, at = Date.now(), stepSeconds = 30, digits = 6) {
  const counter = Math.floor(at / 1000 / stepSeconds);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 4294967296), 0);
  buffer.writeUInt32BE(counter % 4294967296, 4);
  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff);
  return String(binary % (10 ** digits)).padStart(digits, '0');
}

function verifyTotp(code, at = Date.now()) {
  const clean = String(code || '').replace(/\D/g, '');
  if (!ADMIN_TOTP_SECRET || clean.length !== 6) return false;
  let key;
  try { key = base32ToBuffer(ADMIN_TOTP_SECRET); } catch (error) { return false; }
  if (!key.length) return false;
  /* ۳۰ ثانیه اختلاف ساعت قبل و بعد هم پذیرفته می‌شود. */
  for (const drift of [-1, 0, 1]) {
    if (safeEqual(totpCode(key, at + drift * 30000), clean)) return true;
  }
  return false;
}

function mfaBackupMatches(value) {
  const candidate = String(value || '').trim();
  if (!ADMIN_MFA_BACKUP_CODE || !candidate) return false;
  return safeEqual(sha256(candidate), sha256(ADMIN_MFA_BACKUP_CODE));
}

function cookieValue(req, name) {
  const header = req.headers.cookie || '';
  const match = header.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : '';
}

/* نشانی واقعی کاربر. هدر CF-Connecting-IP فقط وقتی معتبر است که سایت پشت
   Cloudflare باشد (TRUST_CF_IP=1). وگرنه هر کسی با فرستادن این هدر می‌تواند
   سقف درخواست را دور بزند. */
function clientIp(req) {
  const cf = process.env.TRUST_CF_IP === '1' ? req.headers['cf-connecting-ip'] : '';
  if (cf) return String(cf).slice(0, 60);
  /* آخرین نشانی در X-Forwarded-For را نزدیک‌ترین پروکسی نوشته است؛
     اولین نشانی را خود کلاینت می‌تواند جعل کند. */
  const chain = String(req.headers['x-forwarded-for'] || '').split(',').map((v) => v.trim()).filter(Boolean);
  const ip = chain.length ? chain[chain.length - 1] : (req.socket && req.socket.remoteAddress) || 'local';
  return String(ip).slice(0, 60);
}

function cleanStr(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function intOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  return origin === `${proto}://${host}`;
}

function setSessionCookie(res, token, maxAgeSeconds) {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (COOKIE_SECURE) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

async function currentSession(req) {
  const token = cookieValue(req, SESSION_COOKIE);
  if (!token) return null;
  const hash = sha256(token);
  const row = await db.getSession(hash);
  if (!row || Number(row.expires_at) < Date.now()) return null;
  return { tokenHash: hash };
}

function rowToJson(row) {
  let profile = {};
  try { profile = row.profile ? JSON.parse(row.profile) : {}; } catch (e) { profile = {}; }
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    phone: row.phone,
    routeId: row.route,
    routeTitle: row.route_title,
    status: row.status,
    score: row.score,
    need: row.need,
    docsMissing: row.docs_missing,
    message: row.message,
    note: row.note || '',
    profile,
    follow: row.follow_state || 'new',
    createdAt: Number(row.created_at)
  };
}

/* ---------------- درخواست مشاورهٔ پس از ورود ---------------- */
const AFTER_ARRIVAL_TO = String(process.env.OTRISH_CONTACT_EMAIL || 'otrish.neshin@gmail.com').trim();
const AFTER_ARRIVAL_LEADS_FILE = path.join(DIA_DATA_DIR, 'after-arrival-leads.jsonl');
const AFTER_ARRIVAL_WINDOW_MS = 15 * 60 * 1000;
const AFTER_ARRIVAL_MAX = 6;
const afterArrivalHits = new Map();

function afterArrivalRateLimited(ip) {
  const now = Date.now();
  const entry = afterArrivalHits.get(ip);
  if (!entry || now - entry.startedAt > AFTER_ARRIVAL_WINDOW_MS) {
    afterArrivalHits.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (afterArrivalHits.size > 2000) afterArrivalHits.clear();
  return entry.count > AFTER_ARRIVAL_MAX;
}

const afterArrivalEsc = value => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function afterArrivalContent(lead) {
  const date = new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran'
  }).format(new Date(lead.createdAt));
  const rows = [
    ['نام و نام خانوادگی', lead.name],
    ['شماره تماس', lead.phone],
    ['شهر در اتریش', lead.city],
    ['نوع خدمت', lead.service],
    ['کد پیگیری', lead.code],
    ['زمان ثبت', date],
    ['صفحه', 'https://otrish-iran.ir/after-arrival']
  ];
  const subject = `[اتریش‌نشین] درخواست مشاورهٔ پس از ورود — ${lead.name}`;
  const text = rows.map(([key, value]) => `${key}: ${value}`).join('\n');
  const htmlRows = rows.map(([key, value]) => `<tr><td style="padding:8px 10px;border-bottom:1px solid #eee7dc;color:#5d6b70;font-size:12px;white-space:nowrap">${afterArrivalEsc(key)}</td><td style="padding:8px 10px;border-bottom:1px solid #eee7dc;color:#0b2933;font-size:13px;font-weight:700">${afterArrivalEsc(value)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body style="margin:0;padding:24px 12px;background:#f7f4ee;font-family:Tahoma,'Segoe UI',sans-serif;direction:rtl"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fffdf9;border:1px solid #e3ddd3;border-radius:16px;overflow:hidden"><tr><td style="background:#0b2933;color:#fff;padding:18px 22px;font-size:17px;font-weight:bold">درخواست مشاورهٔ پس از ورود به اتریش</td></tr><tr><td style="padding:14px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${htmlRows}</table></td></tr><tr><td style="background:#f7f4ee;color:#5d6b70;padding:12px 22px;font-size:11px">این درخواست از فرم صفحهٔ after-arrival در سایت otrish-iran.ir ثبت شده است.</td></tr></table></body></html>`;
  return { subject, text, html, date };
}

/* تأییدیهٔ دریافت برای متقاضی «ورود پس از اتریش». */
function afterArrivalConfirmEmail(lead) {
  const rows = [
    ['نام', lead.name],
    ['شهر', lead.city],
    ['نوع خدمت', lead.service],
    ['کد پیگیری', lead.code]
  ];
  const body = `
  <p style="margin:0 0 14px">${afterArrivalEsc(lead.name)} عزیز، درخواست شما برای خدمات پس از ورود به اتریش ثبت شد.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px;margin:0 0 16px">${rows.map(function (pair) {
    return '<tr><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px;white-space:nowrap">' + afterArrivalEsc(pair[0]) + '</td><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold">' + afterArrivalEsc(pair[1]) + '</td></tr>';
  }).join('')}</table>
  <p style="margin:0;font-size:12px;color:#718891;line-height:2">همکاران ما در اولین فرصت با شما تماس می‌گیرند. این ایمیل فقط تأیید دریافت است و نیازی به پاسخ ندارد.</p>`;
  return {
    subject: `[اتریش‌نشین] درخواست خدمات پس از ورود شما ثبت شد — ${lead.code}`.slice(0, 170),
    html: assessmentEmailShell({ title: 'درخواست خدمات پس از ورود ثبت شد', badge: lead.code, body }),
    text: rows.map(function (pair) { return pair[0] + ': ' + pair[1]; }).join('\n')
  };
}

async function sendAfterArrivalEmail(lead) {
  const content = afterArrivalContent(lead);
  /* sendOtrishMail هر دو پورت ۴۶۵ و ۵۸۷ را امتحان می‌کند؛ همان مسیر مطمئن
     ایمیل‌های فرم ارزیابی. */
  const sent = await sendOtrishMail({
    to: AFTER_ARRIVAL_TO,
    replyTo: AFTER_ARRIVAL_TO,
    subject: content.subject,
    text: content.text,
    html: content.html,
    tag: 'after-arrival'
  });
  if (sent.ok) return { ok: true, via: sent.via, id: sent.id };

  try {
    const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(AFTER_ARRIVAL_TO)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://otrish-iran.ir',
        Referer: 'https://otrish-iran.ir/after-arrival'
      },
      body: JSON.stringify({
        _subject: content.subject,
        _template: 'table',
        _captcha: 'false',
        name: lead.name,
        phone: lead.phone,
        city: lead.city,
        service: lead.service,
        tracking_code: lead.code,
        received_at: content.date,
        page: 'https://otrish-iran.ir/after-arrival'
      }),
      signal: AbortSignal.timeout(9_000)
    });
    const text = await response.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { message: text.slice(0, 300) }; }
    const ok = data.success === true || data.success === 'true';
    const pendingActivation = /activat/i.test(String(data.message || ''));
    if (!ok) console.warn('[after-arrival] formsubmit not delivered:', response.status, pendingActivation ? 'activation_required' : 'provider_error');
    return { ok, via: 'formsubmit', status: response.status, pendingActivation };
  } catch (error) {
    console.warn('[after-arrival] formsubmit failed:', error?.message || error);
    return { ok: false, via: 'none' };
  }
}

/* ---------------- ایمیل‌های فرم ارزیابی مهاجرت ---------------- */
const OTRISH_ADMIN_EMAIL = String(process.env.OTRISH_CONTACT_EMAIL || 'otrish.neshin@gmail.com').trim();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ASSESS_ROUTE_LABELS = {
  work: 'کار و اقامت کاری', study: 'تحصیل', family: 'پیوستن به خانواده',
  investment: 'سرمایه‌گذاری و کسب‌وکار', artist: 'هنرمند و فرهنگی',
  asylum: 'پناهجویی', unsure: 'هنوز مطمئن نیستم'
};
const ASSESS_STATUS_LABELS = { ok: 'شرایط امیدوارکننده', warn: 'قابل بررسی', no: 'نیازمند بازنگری' };
const mailEsc = value => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function sendOtrishMail({ to, subject, html, text, replyTo, tag }) {
  const user = String(process.env.GMAIL_USER || '').trim();
  const pass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass) {
    console.log(`[assessment-mail] ${tag}: skipped (no GMAIL credentials)`);
    return { ok: false, reason: 'no_credentials' };
  }
  let nodemailer;
  try {
    nodemailer = (await import('nodemailer')).default;
  } catch (error) {
    console.warn(`[assessment-mail] ${tag}: nodemailer unavailable:`, error?.message || error);
    return { ok: false, reason: 'smtp_unavailable' };
  }
  /* بعضی هاست‌ها پورت ۴۶۵ را می‌بندند و ۵۸۷ را باز می‌گذارند؛ هر دو امتحان
     می‌شود تا ارسال ایمیل به میزبان بستگی نداشته باشد. */
  let lastError = null;
  for (const attempt of [{ port: 465, secure: true }, { port: 587, secure: false }]) {
    let transport;
    try {
      transport = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: attempt.port,
        secure: attempt.secure,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000
      });
      const info = await transport.sendMail({
        from: `"اتریش‌نشین" <${user}>`,
        to,
        replyTo: replyTo || user,
        subject,
        text,
        html
      });
      console.log(`[assessment-mail] ${tag}: sent via smtp:${attempt.port}`);
      return { ok: true, via: `smtp:${attempt.port}`, id: info.messageId };
    } catch (error) {
      lastError = error;
    } finally {
      try { transport?.close(); } catch {}
    }
  }
  console.warn(`[assessment-mail] ${tag}: smtp failed:`, lastError?.message || lastError);
  return { ok: false, reason: 'smtp_failed' };
}

function assessmentEmailShell({ title, badge, body }) {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${mailEsc(title)}</title></head>
<body style="margin:0;padding:28px 12px;background:#f3f6f9;font-family:Tahoma,'Segoe UI',sans-serif;direction:rtl;-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f6f9"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid #e1eaf0;border-radius:20px;overflow:hidden;box-shadow:0 18px 50px rgba(11,41,51,.10)">
<tr><td style="background-color:#0b2933;background-image:linear-gradient(135deg,#081e26 0%,#0b2933 45%,#12414f 100%);padding:24px 28px;color:#ffffff">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="vertical-align:middle"><div style="font-size:19px;font-weight:bold">اتریش‌نشین</div><div style="font-size:11px;color:#a9c6ce;margin-top:5px;letter-spacing:.4px">راهنمای جامع مهاجرت و زندگی در اتریش</div></td>
    <td align="left" style="vertical-align:middle;width:56px"><div style="width:48px;height:48px;line-height:48px;text-align:center;background-color:#f5a623;background-image:linear-gradient(135deg,#ffc45c,#f5a623);border-radius:14px;color:#08222b;font-size:20px;font-weight:bold">A</div></td>
  </tr></table>
</td></tr>
<tr><td style="height:4px;background-color:#f5a623;background-image:linear-gradient(90deg,#f5a623,#ffc45c,#f5a623);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 26px;color:#22343b;font-size:14px;line-height:2">
  ${badge ? `<div style="display:inline-block;background:#fff6e5;color:#b9740a;border:1px solid #f7dfb0;font-size:11px;font-weight:bold;padding:5px 12px;border-radius:99px;margin-bottom:16px">${mailEsc(badge)}</div>` : ''}
  <div style="font-size:22px;font-weight:bold;color:#0b2933;margin:0 0 18px">${mailEsc(title)}</div>
  ${body}
</td></tr>
<tr><td style="background-color:#0b2933;background-image:linear-gradient(135deg,#081e26,#0b2933 55%,#12414f);padding:18px 26px;color:#a9c6ce;font-size:11px;line-height:1.95;text-align:center">
  این ایمیل به‌صورت خودکار از سایت <a href="https://otrish-iran.ir/?utm_source=email&utm_medium=email&utm_campaign=transactional" style="color:#ffc45c;text-decoration:none;font-weight:bold">otrish-iran.ir</a> ارسال شده است.<br>
  «۴۸ ساعت کاری» یعنی ساعت‌های کاری دفتر، بدون احتساب تعطیلات رسمی.
</td></tr>
</table></td></tr></table></body></html>`;
}

function assessmentConfirmEmail({ name, code, routeTitle, status }) {
  const firstName = String(name || '').trim().split(/\s+/)[0] || 'دوست عزیز';
  const statusLabel = ASSESS_STATUS_LABELS[status] || '';
  const body = `
  <p style="margin:0 0 16px">سلام <strong style="color:#0b2933">${mailEsc(firstName)}</strong> عزیز،</p>
  <p style="margin:0 0 18px">درخواست ارزیابی مهاجرت شما با موفقیت ثبت شد. کارشناسان اتریش‌نشین ظرف <strong style="color:#b9740a">۴۸ ساعت کاری</strong> اطلاعات و مدارک اولیهٔ شما را بررسی می‌کنند و برای گفت‌وگوی اختصاصی با شما تماس می‌گیرند.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffaf0;border:1px dashed #efd6a4;border-radius:14px;margin:0 0 20px">
    <tr><td style="padding:14px 16px;font-size:12px;color:#718891">کد پیگیری شما</td><td align="left" style="padding:14px 16px;font-family:Consolas,Menlo,monospace;font-size:15px;font-weight:bold;color:#0b2933" dir="ltr">${mailEsc(code)}</td></tr>
    <tr><td style="padding:0 16px 14px;font-size:12px;color:#718891">مسیر انتخابی</td><td align="left" style="padding:0 16px 14px;font-size:13px;font-weight:bold;color:#0b2933">${mailEsc(routeTitle || '—')}</td></tr>
    ${statusLabel ? `<tr><td style="padding:0 16px 14px;font-size:12px;color:#718891">برآورد اولیه</td><td align="left" style="padding:0 16px 14px;font-size:13px;font-weight:bold;color:#0b2933">${mailEsc(statusLabel)}</td></tr>` : ''}
  </table>
  <p style="margin:0 0 10px;font-weight:bold;color:#0b2933">قدم‌های بعدی</p>
  <ol style="margin:0 0 22px;padding:0 18px 0 0;color:#3d5962;font-size:13px;line-height:2.05">
    <li>بررسی اولیهٔ شرایط و مدارک توسط کارشناس (تا ۴۸ ساعت کاری)</li>
    <li>تماس تلفنی یا ایمیلی برای تکمیل اطلاعات</li>
    <li>جلسهٔ مشاوره و انتخاب مسیر بهینهٔ مهاجرتی</li>
  </ol>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 16px"><tr><td align="center" style="background-color:#f5a623;background-image:linear-gradient(135deg,#ffc45c,#f5a623);border-radius:12px">
    <a href="https://otrish-iran.ir/assessment/track.html?utm_source=email&utm_medium=email&utm_campaign=assessment-track" style="display:inline-block;padding:13px 28px;color:#08222b;font-size:14px;font-weight:bold;text-decoration:none">پیگیری وضعیت درخواست ↗</a>
  </td></tr></table>
  <p style="margin:0;font-size:12px;color:#718891;text-align:center">برای پیگیری، کد <span dir="ltr" style="font-weight:bold;color:#0b2933">${mailEsc(code)}</span> و شمارهٔ تماس خود را وارد کنید.</p>`;
  return {
    subject: `ثبت درخواست ارزیابی مهاجرت به اتریش — ${code}`,
    html: assessmentEmailShell({ title: 'درخواست ارزیابی شما ثبت شد', badge: 'تأییدیهٔ خودکار', body }),
    text: `سلام ${firstName} عزیز،\nدرخواست ارزیابی مهاجرت شما ثبت شد.\nکد پیگیری: ${code}\nمسیر: ${routeTitle || '—'}\nبررسی ظرف ۴۸ ساعت کاری انجام می‌شود.\nپیگیری: https://otrish-iran.ir/assessment/track.html`
  };
}

function assessmentAdminEmail(data) {
  const rows = [
    ['نام', data.name], ['شماره تماس', data.phone], ['ایمیل', data.email || '—'],
    ['مسیر', data.routeTitle || ASSESS_ROUTE_LABELS[data.routeId] || '—'],
    ['شهر/ایالت', data.city || '—'], ['زمان‌بندی', data.timeline || '—'],
    ['سال تولد', data.birthYear || '—'], ['مدرک', data.education || '—'],
    ['زبان آلمانی', data.german || '—'], ['تمکن مالی', data.funds || '—'],
    ['برآورد اولیه', ASSESS_STATUS_LABELS[data.status] || '—'], ['کد پیگیری', data.code]
  ];
  const htmlRows = rows.map(([k, v]) => `<tr><td style="padding:9px 10px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px;white-space:nowrap">${mailEsc(k)}</td><td style="padding:9px 10px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold">${mailEsc(v)}</td></tr>`).join('');
  const body = `
  <p style="margin:0 0 16px">درخواست ارزیابی جدیدی از فرم هوشمند ثبت شد.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px;margin:0 0 18px">${htmlRows}</table>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr><td align="center" style="background-color:#0b2933;background-image:linear-gradient(135deg,#081e26,#0b2933 55%,#12414f);border-radius:12px">
    <a href="https://otrish-iran.ir/workspace?utm_source=email&utm_medium=email&utm_campaign=admin" style="display:inline-block;padding:12px 26px;color:#ffc45c;font-size:13px;font-weight:bold;text-decoration:none">مشاهده در پنل مدیریت ↗</a>
  </td></tr></table>`;
  return {
    subject: `[اتریش‌نشین] ارزیابی جدید — ${data.name} · ${data.routeTitle || ''}`,
    html: assessmentEmailShell({ title: 'درخواست ارزیابی جدید', badge: data.code, body }),
    text: rows.map(([k, v]) => `${k}: ${v}`).join('\n')
  };
}

async function notifyAssessmentRequest(data) {
  let applicantDelivered = false;
  let adminDelivered = false;
  let adminVia = '';
  try {
    if (data.email && EMAIL_RE.test(data.email)) {
      const confirm = assessmentConfirmEmail(data);
      const sent = await sendOtrishMail({
        to: data.email,
        subject: confirm.subject,
        html: confirm.html,
        text: confirm.text,
        replyTo: OTRISH_ADMIN_EMAIL,
        tag: 'confirmation'
      });
      applicantDelivered = !!sent.ok;
    } else {
      console.log('[assessment-mail] confirmation: skipped (no applicant email)');
    }

    const admin = assessmentAdminEmail(data);
    const sent = await sendOtrishMail({
      to: OTRISH_ADMIN_EMAIL,
      subject: admin.subject,
      html: admin.html,
      text: admin.text,
      replyTo: data.email || undefined,
      tag: 'admin'
    });
    adminDelivered = !!sent.ok;
    if (adminDelivered) adminVia = 'smtp';
    if (adminDelivered) return { applicant: applicantDelivered, admin: true, adminVia };

    try {
      const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(OTRISH_ADMIN_EMAIL)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: 'https://otrish-iran.ir',
          Referer: 'https://otrish-iran.ir/assessment/'
        },
        body: JSON.stringify({
          _subject: admin.subject,
          _template: 'table',
          _captcha: 'false',
          name: data.name,
          phone: data.phone,
          email: data.email || '',
          route: data.routeTitle || '',
          status: ASSESS_STATUS_LABELS[data.status] || '',
          tracking_code: data.code,
          page: 'https://otrish-iran.ir/assessment/'
        }),
        signal: AbortSignal.timeout(9_000)
      });
      const text = await response.text();
      const ok = /"success"\s*:\s*(true|"true")/.test(text);
      adminDelivered = ok;
      if (ok) adminVia = 'formsubmit';
      console.log(`[assessment-mail] admin: formsubmit ${ok ? 'delivered' : 'failed'} (${response.status})`);
    } catch (error) {
      console.warn('[assessment-mail] admin: formsubmit failed:', error?.message || error);
    }
  } catch (error) {
    console.warn('[assessment-mail] notify failed:', error?.message || error);
  }
  return { applicant: applicantDelivered, admin: adminDelivered, adminVia };
}

/* ---------------- ثبت خودکار هر درخواست در Google Sheet ----------------
   هر ارسال فرم ارزیابی به یک Web App گوگل (Apps Script) ارسال می‌شود تا ردیف
   در تب اصلی شیت ثبت شود و در صورت نبود SMTP، همان اسکریپت ایمیل‌ها را بفرستد.
   آدرس و رمز از متغیرهای محیطی یا فایل sheet-webhook.json خوانده می‌شوند. */
const OTRISH_SHEET_ID = '1TX444qV12xe9rDDp6eEmyIQYQ9m4OtDBhCdAg_XwAMw';
/* فرم ارزیابی در همین سند می‌ماند؛ بقیهٔ فرم‌ها (مثل «ارتباط با ما») در سند
   جداگانه «اتریش‌نشین — فرم‌های دیگر» و هر کدام در تب خودش ثبت می‌شوند تا
   ردیف‌ها با ردیف‌های فرم ارزیابی قاطی نشوند. */
const OTRISH_FORMS_SHEET_ID = '1DCX-MzGJHxSVmLda5MFm4HV5I-HTcEDx3-RSWm0sgfE';
const OTRISH_CONTACT_SHEET_TAB = 'پیام‌های ارتباط با ما';
/* وضعیت پیگیری در شیت هم به همین واژه‌ها نوشته می‌شود تا پنل و شیت یکی بمانند. */
const OTRISH_CONTACT_FOLLOW_LABELS = { new: 'جدید', progress: 'در حال پیگیری', done: 'پاسخ داده شد' };
const OTRISH_SHEET_WEBHOOK_FILE = path.join(__dirname, 'sheet-webhook.json');
const OTRISH_EDUCATION_LABELS = {
  diploma: 'دیپلم', vocational: 'کاردانی / فنی‌وحرفه‌ای', bachelor: 'کارشناسی',
  master: 'کارشناسی ارشد', phd: 'دکترا', none: 'بدون مدرک دانشگاهی'
};
const OTRISH_MARITAL_LABELS = {
  single: 'مجرد', married: 'متأهل', registered: 'هم‌باشی ثبت‌شده', divorced: 'جدا شده'
};
const OTRISH_CHILDREN_LABELS = {
  '0': 'بدون فرزند', '1': '۱ فرزند', '2': '۲ فرزند', '3': '۳ فرزند', '4': '۴ فرزند یا بیشتر'
};
const OTRISH_EXPERIENCE_LABELS = {
  '0': 'بدون سابقه', '1': 'کمتر از ۲ سال', '3': '۲ تا ۵ سال', '7': '۵ تا ۱۰ سال', '12': 'بیش از ۱۰ سال'
};
const OTRISH_JOB_OFFER_LABELS = { no: 'ندارم', progress: 'در حال مذاکره', yes: 'قرارداد دارم' };
const OTRISH_ENGLISH_LABELS = { none: 'مبتدی', test: 'آیلتس / تافل' };
const OTRISH_FUNDS_LABELS = {
  '1': 'کمتر از ۵٬۰۰۰ یورو', '2': '۵٬۰۰۰ تا ۱۵٬۰۰۰ یورو',
  '3': '۱۵٬۰۰۰ تا ۳۰٬۰۰۰ یورو', '4': 'بیش از ۳۰٬۰۰۰ یورو'
};
const OTRISH_WORK_ROUTE_LABELS = {
  unsure: 'هنوز مشخص نیست', rwr: 'RWR Card', bluecard: 'بلوکارت',
  jobsearch: 'ویزای جست‌وجوی کار', shortage: 'مشاغل کمبود'
};
const OTRISH_INVEST_ROUTE_LABELS = {
  unsure: 'هنوز مشخص نیست', startup: 'استارتاپ / خوداشتغالی',
  gmbh: 'ثبت شرکت GmbH', privatier: 'استقلال مالی (Privatier)'
};
const OTRISH_PRIOR_APP_LABELS = {
  no: 'اقدام نکرده‌ام', yes: 'اقدام کرده‌ام', rejected: 'اقدام کرده‌ام و رد شده‌ام'
};
const OTRISH_INSURED_LABELS = {
  none: 'سابقهٔ بیمه‌ای ندارم', '1': 'کمتر از ۱ سال', '3': '۱ تا ۳ سال',
  '5': '۳ تا ۵ سال', '7': 'بیشتر از ۵ سال'
};
const OTRISH_RWR_LABELS = { no: 'بررسی نکرده‌ام', yes: 'بله، امتیاز کافی دارم', low: 'بله، کمبود دارم' };
const OTRISH_MVP_LABELS = { no: 'ندارم', progress: 'در حال توسعه', yes: 'دارم' };
const OTRISH_ACCELERATOR_LABELS = { no: 'ندارم', progress: 'در حال اقدام', yes: 'دارم' };
const OTRISH_YES_NO_LABELS = { no: 'ندارم', yes: 'دارم' };
const OTRISH_DIRECTOR_LABELS = { no: 'ندارم', progress: 'در حال جست‌وجو', yes: 'دارم' };
const OTRISH_LEGAL_LABELS = { yes: 'بله', no: 'خیر', later: 'بعداً تصمیم می‌گیرم' };
const OTRISH_MARRIAGE_LABELS = {
  yes: 'دارم و ترجمهٔ رسمی هم دارم', partial: 'دارم، ترجمه ندارم', no: 'ندارم'
};
const OTRISH_CASH_LABELS = {
  '1': 'کمتر از ۵٬۰۰۰ یورو', '2': '۵٬۰۰۰ تا ۲۰٬۰۰۰ یورو',
  '3': '۲۰٬۰۰۰ تا ۵۰٬۰۰۰ یورو', '4': 'بیشتر از ۵۰٬۰۰۰ یورو'
};
const OTRISH_INSURANCE_LABELS = { yes: 'بله، بیمهٔ معتبر دارم', progress: 'در حال تهیه', no: 'ندارم' };
const OTRISH_RENTAL_LABELS = { no: 'ندارم', progress: 'در حال جست‌وجو', yes: 'دارم' };

function otrishSheetNumber(value) {
  if (value === '' || value == null) return '';
  const number = Number(value);
  return Number.isFinite(number) ? number : '';
}

function otrishSheetWebhook() {
  const url = String(process.env.OTRISH_SHEETS_WEBHOOK_URL || '').trim();
  const secret = String(process.env.OTRISH_SHEETS_WEBHOOK_SECRET || '').trim();
  if (url) return { url, secret };
  try {
    const fileConfig = JSON.parse(fs.readFileSync(OTRISH_SHEET_WEBHOOK_FILE, 'utf8'));
    return { url: String(fileConfig.url || '').trim(), secret: String(fileConfig.secret || '').trim() };
  } catch {
    return { url: '', secret: '' };
  }
}

function otrishSheetStamp(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 19).replace('T', ' ');
  }
}

function otrishSheetCell(value, max = 240) {
  return String(value == null ? '' : value).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

function assessmentSheetRow(data) {
  const profile = data.profile && typeof data.profile === 'object' ? data.profile : {};
  const birthYear = /^\d{4}$/.test(String(data.birthYear || '')) ? String(data.birthYear) : '';
  const age = birthYear ? String(new Date().getFullYear() - Number(birthYear)) : '';
  const german = String(data.german || '') === 'none' ? 'بدون آلمانی' : otrishSheetCell(data.german, 40);
  const headers = [
    'Submission ID',
    'تاریخ ارسل فرم',
    'کشور محل سکونت فعلی',
    'کدام مسیر مهاجرتی برای شما مناسب‌تر است؟',
    'نام و نام خانوادگی',
    'آدرس ایمیل',
    'شماره تماس(واتس آپ)',
    'سن',
    'ملیت / کشور تابعیت',
    'وضعیت تأهل',
    'تعداد فرزندان همراه',
    'عنوان شغلی دقیق',
    'سال‌های سابقه کار تخصصی',
    'آیا Job Offer از اتریش دارید؟',
    'بالاترین مدرک تحصیلی',
    'سطح زبان آلمانی',
    'سطح زبان انگلیسی',
    'بازه زمانی مهاجرت',
    'بهترین زمان تماس',
    'توضیحات و اطلاعات اضافی',
    'منبع ثبت',
    'برآورد فرم سایت',
    'امتیاز فرم سایت',
    'مدارک ناقص',
    'شهر / ایالت',
    'سال تولد',
    'تمکن مالی (فرم)',
    'مسیر کاری مورد نظر',
    'مسیر سرمایه‌گذاری مورد نظر',
    'شماره تماس(تلفن ثابت)',
    'آیا قبلاً برای ویزای شینگن یا اقامت اقدام کرده‌اید؟',
    'رشته تحصیلی ',
    'نام دانشگاه محل تحصیل',
    'سال‌های سابقه کار بیمه‌شده',
    'گواهینامه بین‌المللی یا مدرک فنی',
    'حقوق ناخالص ماهانه پیشنهادی',
    'آیا امتیاز RWR را بررسی کرده‌اید؟',
    'مقطع تحصیلی مورد نظر',
    'نام دانشگاه مورد نظر',
    'معدل آخرین مقطع',
    'قصد پس از تحصیل',
    'میزان سرمایه اولیه (یورو)',
    'آیا MVP (نمونه اولیه) دارید؟',
    'آیا از شتاب‌دهنده اتریشی تاییدیه دارید؟',
    'سابقه مدیریت یا صاحب‌امتیازی شرکت',
    'بازار هدف در اتحادیه اروپا',
    'نام پیشنهادی شرکت',
    'تعداد پرسنل مورد نظر',
    'آیا مدیر اجرایی مقیم اتریش دارید؟',
    'نیاز به مشاور حقوقی اتریش',
    'آیا سند ازدواج / شناسنامه فرزندان دارید؟',
    'منبع اصلی درآمد ماهیانه: (به عنوان مثال: سود سپرده، اجاره‌نامه املاک، حقوق بازنشستگی)',
    'مبلغ خالص درآمد ماهیانه (به یورو):',
    'منبع درآمد غیرفعال',
    'موجودی نقد در بانک (یورو)',
    'منشأ قانونی سرمایه: (فروش ملک، کسب‌وکار، ارثیه و ...)',
    'بیمه سلامت بین‌المللی',
    'آیا قرارداد اجاره‌نامه در اتریش دارید؟',
    'آیا سابقه سوءپیشینه کیفری مؤثر دارید؟ (بله / خیر)',
    'آشنایی با قوانین مالیاتی اتریش',
    'آیا سابقه اقامت قانونی در کشورهای دیگر را دارید؟ ',
    'آیا تاکنون ریجکتی ویزا از حوزه شنگن داشته‌اید؟ (بله / خیر)در صورت بله، دلیل آن چه بوده است؟',
    'هدف اقامت',
    'تجربه زندگی خارج از کشور',
    'نقاط قوت برای مهاجرت به اتریش',
    'دلیل اصلی انتخاب اتریش',
    'از کجا با ما آشنا شدید؟',
    'نوع جلسه مشاوره',
    'زمان ثبت (ISO)',
    'پروفایل کامل (JSON)',
    'لینک پنل مدیریت'
  ];
  const values = [
    data.code,
    otrishSheetStamp(new Date(data.createdAt || Date.now())),
    otrishSheetCell(profile.residence || '', 80),
    otrishSheetCell(data.routeTitle || ASSESS_ROUTE_LABELS[data.routeId] || '', 120),
    otrishSheetCell(data.name, 80),
    otrishSheetCell(data.email, 120),
    otrishSheetCell(data.phone, 20),
    age,
    otrishSheetCell(profile.nationality || '', 60),
    OTRISH_MARITAL_LABELS[profile.marital] || otrishSheetCell(profile.marital, 40),
    OTRISH_CHILDREN_LABELS[String(profile.children)] || otrishSheetCell(profile.children, 20),
    otrishSheetCell(profile.job || '', 120),
    OTRISH_EXPERIENCE_LABELS[String(profile.experience)] || otrishSheetCell(profile.experience, 30),
    OTRISH_JOB_OFFER_LABELS[profile.jobOffer] || otrishSheetCell(profile.jobOffer, 40),
    OTRISH_EDUCATION_LABELS[data.education || profile.education] || otrishSheetCell(data.education || profile.education, 60),
    german,
    OTRISH_ENGLISH_LABELS[profile.english] || otrishSheetCell(profile.english, 40),
    otrishSheetCell(data.timeline, 60),
    otrishSheetCell(profile.contactTime || '', 60),
    otrishSheetCell(data.message, 300),
    'سایت otrish-iran.ir — فرم ارزیابی هوشمند',
    ASSESS_STATUS_LABELS[data.status] || '',
    Number.isFinite(Number(data.score)) ? Number(data.score) : '',
    Number.isFinite(Number(data.docsMissing)) ? Number(data.docsMissing) : '',
    otrishSheetCell(data.city, 80),
    birthYear,
    OTRISH_FUNDS_LABELS[String(data.funds || profile.funds)] || '',
    OTRISH_WORK_ROUTE_LABELS[profile.workRoute] || '',
    OTRISH_INVEST_ROUTE_LABELS[profile.investmentRoute] || '',
    otrishSheetCell(profile.landline || '', 30),
    OTRISH_PRIOR_APP_LABELS[profile.priorApplication] || '',
    otrishSheetCell(profile.studyField || '', 120),
    otrishSheetCell(profile.university || '', 120),
    OTRISH_INSURED_LABELS[profile.insuredYears] || '',
    otrishSheetCell(profile.license || '', 120),
    otrishSheetNumber(profile.salary),
    OTRISH_RWR_LABELS[profile.rwrCheck] || '',
    otrishSheetCell(profile.studyLevel || '', 60),
    otrishSheetCell(profile.targetUniversity || '', 120),
    otrishSheetNumber(profile.gpa),
    otrishSheetCell(profile.afterStudy || '', 60),
    otrishSheetNumber(profile.capital),
    OTRISH_MVP_LABELS[profile.mvp] || '',
    OTRISH_ACCELERATOR_LABELS[profile.accelerator] || '',
    OTRISH_YES_NO_LABELS[profile.management] || '',
    otrishSheetCell(profile.targetMarket || '', 80),
    otrishSheetCell(profile.companyName || '', 80),
    otrishSheetCell(profile.staff || '', 40),
    OTRISH_DIRECTOR_LABELS[profile.directorInAustria] || '',
    OTRISH_LEGAL_LABELS[profile.legalAdvisor] || '',
    OTRISH_MARRIAGE_LABELS[profile.marriageDocs] || '',
    otrishSheetCell(profile.income || '', 80),
    otrishSheetNumber(profile.netIncome),
    otrishSheetCell(profile.passiveIncome || '', 60),
    OTRISH_CASH_LABELS[String(profile.cash)] || '',
    otrishSheetCell(profile.capitalSource || '', 120),
    OTRISH_INSURANCE_LABELS[profile.healthInsurance] || '',
    OTRISH_RENTAL_LABELS[profile.rentalContract] || '',
    OTRISH_YES_NO_LABELS[profile.criminalRecord] || '',
    otrishSheetCell(profile.taxKnowledge || '', 60),
    otrishSheetCell(profile.otherResidence || '', 120),
    otrishSheetCell(profile.schengenRejection || '', 120),
    otrishSheetCell(profile.residenceGoal || '', 60),
    OTRISH_YES_NO_LABELS[profile.lifeAbroad] || '',
    otrishSheetCell(profile.strengths || '', 120),
    otrishSheetCell(profile.whyAustria || '', 200),
    otrishSheetCell(profile.howHeard || '', 60),
    otrishSheetCell(profile.meetingType || '', 60),
    new Date(data.createdAt || Date.now()).toISOString(),
    otrishSheetCell(JSON.stringify(profile), 6000),
    'https://otrish-iran.ir/workspace'
  ];
  return { headers, values };
}

async function appendAssessmentToSheet(data, mailStatus = {}) {
  const hook = otrishSheetWebhook();
  if (!hook.url) {
    console.log('[assessment-sheet] skipped (no OTRISH_SHEETS_WEBHOOK_URL)');
    return { ok: false, reason: 'no_webhook' };
  }
  const { headers, values } = assessmentSheetRow(data);
  const payload = {
    secret: hook.secret,
    spreadsheetId: OTRISH_SHEET_ID,
    headers,
    values,
    mail: {
      admin: mailStatus.adminVia !== 'smtp',
      applicant: !mailStatus.applicant && !!data.email,
      applicantEmail: data.email || '',
      applicantName: data.name || '',
      applicantCode: data.code || '',
      routeTitle: data.routeTitle || '',
      details: [
        ['نام', data.name], ['شماره تماس', data.phone], ['ایمیل', data.email || '—'],
        ['مسیر', data.routeTitle || ASSESS_ROUTE_LABELS[data.routeId] || '—'],
        ['برآورد اولیه', ASSESS_STATUS_LABELS[data.status] || '—'],
        ['شهر / ایالت', data.city || '—'], ['زمان‌بندی', data.timeline || '—'],
        ['سال تولد', data.birthYear || '—'], ['مدرک', OTRISH_EDUCATION_LABELS[data.education] || '—'],
        ['زبان آلمانی', data.german === 'none' ? 'بدون آلمانی' : (data.german || '—')],
        ['تمکن مالی', OTRISH_FUNDS_LABELS[String(data.funds)] || '—'],
        ['کد پیگیری', data.code]
      ]
    }
  };

  for (let attempt = 1; attempt <= 1; attempt += 1) {
    try {
      const response = await fetch(hook.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000)
      });
      const text = await response.text();
      let result = {};
      try { result = JSON.parse(text); } catch { result = { error: text.slice(0, 120) }; }
      if (!response.ok || result.success !== true) {
        throw new Error(`HTTP ${response.status} ${String(result.error || '').slice(0, 120)}`);
      }
      console.log(`[assessment-sheet] row ${result.row || '?'} saved (${data.code})`);
      return { ok: true, row: result.row };
    } catch (error) {
      if (attempt === 2) {
        console.warn('[assessment-sheet] failed:', error?.message || error);
        return { ok: false, reason: 'sheet_failed' };
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }
  return { ok: false, reason: 'sheet_failed' };
}

function saveAfterArrivalLead(lead) {
  try {
    fs.appendFileSync(AFTER_ARRIVAL_LEADS_FILE, `${JSON.stringify({ ...lead, follow: lead.follow || 'new', saved_at: new Date().toISOString() })}\n`, 'utf8');
    return true;
  } catch (error) {
    console.warn('[after-arrival] lead storage failed:', error?.message || error);
    return false;
  }
}

function afterArrivalRowToJson(row) {
  return {
    code: row.code || '',
    name: row.name || '',
    phone: row.phone || '',
    city: row.city || '',
    service: row.service || '',
    source: row.source || '',
    path: row.path || '/after-arrival',
    follow: row.follow_state || 'new',
    createdAt: Number(row.created_at || 0)
  };
}

/* درخواست‌هایی که پیش از افزودن جدول فقط در فایل پشتیبان ذخیره شده‌اند،
   یک‌بار و به‌صورت idempotent به دیتابیس منتقل می‌شوند. */
function readAfterArrivalFileLeads() {
  try {
    if (!fs.existsSync(AFTER_ARRIVAL_LEADS_FILE)) return [];
    const seen = new Set();
    const leads = [];
    for (const line of fs.readFileSync(AFTER_ARRIVAL_LEADS_FILE, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const lead = JSON.parse(line);
        if (!lead || !lead.code || seen.has(lead.code)) continue;
        seen.add(lead.code);
        leads.push(lead);
      } catch { /* خطوط ناقص را نادیده بگیر */ }
    }
    return leads;
  } catch (error) {
    console.warn('[after-arrival] backup read failed:', error?.message || error);
    return [];
  }
}

async function backfillAfterArrivalLeads() {
  const leads = readAfterArrivalFileLeads();
  for (const lead of leads) {
    const createdAt = Date.parse(lead.createdAt || '') || Date.parse(lead.saved_at || '') || Date.now();
    try {
      await db.insertAfterArrivalLead({
        code: lead.code,
        name: lead.name || '',
        phone: lead.phone || '',
        city: lead.city || '',
        service: lead.service || '',
        source: lead.source || 'اتریش‌نشین — فرم رزرو خدمات پس از ورود',
        path: lead.path || '/after-arrival',
        ip: lead.ip || '',
        ua: lead.ua || '',
        follow_state: ['new', 'progress', 'done'].includes(lead.follow) ? lead.follow : 'new',
        created_at: createdAt
      });
    } catch (error) {
      if (!/unique|duplicate|E11000/i.test(String(error?.message || error))) {
        console.warn('[after-arrival] backfill failed:', error?.message || error);
      }
    }
  }
  if (leads.length) console.log(`[after-arrival] checked ${leads.length} backup lead(s) for the admin list`);
}

await backfillAfterArrivalLeads();

/* ---------------- API ---------------- */

app.post('/api/after-arrival', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { success: false, error: 'bad_origin' });
  const ip = clientIp(req);
  if (afterArrivalRateLimited(ip)) {
    return json(res, 429, { success: false, error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً بعداً تلاش کنید.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  /* فیلد تله؛ ربات‌ها آن را پر می‌کنند. */
  if (cleanStr(body.website, 100)) return json(res, 200, { success: true, message: 'درخواست شما ثبت شد.' });

  const name = cleanStr(body.name, 80);
  const phone = diaPhone(body.phone);
  const applicantEmail = cleanStr(body.email, 120);
  const city = cleanStr(body.city, 80);
  const service = cleanStr(body.service, 120);
  if (name.length < 2) return json(res, 400, { success: false, error: 'لطفاً نام و نام خانوادگی را کامل وارد کنید.' });
  if (!/^\+?\d{9,15}$/.test(phone)) return json(res, 400, { success: false, error: 'شماره تماس معتبر وارد کنید.' });
  if (city.length < 2) return json(res, 400, { success: false, error: 'شهر محل اقامت در اتریش را وارد کنید.' });
  if (service.length < 2) return json(res, 400, { success: false, error: 'نوع خدمت را انتخاب کنید.' });

  const code = `OTR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const lead = {
    code,
    name,
    phone,
    city,
    service,
    path: '/after-arrival',
    source: 'اتریش‌نشین — فرم رزرو خدمات پس از ورود',
    email: applicantEmail,
    ip,
    ua: cleanStr(req.headers['user-agent'] || '', 240),
    follow: 'new',
    createdAt: new Date().toISOString()
  };
  let dbStored = false;
  try {
    const result = await db.insertAfterArrivalLead({
      code,
      name,
      phone,
      city,
      service,
      source: lead.source,
      path: lead.path,
      ip,
      ua: lead.ua,
      follow_state: 'new',
      created_at: Date.now()
    });
    dbStored = result.changes > 0;
  } catch (error) {
    if (!/unique|duplicate|E11000/i.test(String(error?.message || error))) {
      console.warn('[after-arrival] database insert failed:', error?.message || error);
    }
  }
  const fileStored = saveAfterArrivalLead(lead);
  const stored = dbStored || fileStored;
  if (applicantEmail && EMAIL_RE.test(applicantEmail)) {
    const confirm = afterArrivalConfirmEmail(lead);
    sendReceiptMail({
      to: applicantEmail,
      subject: confirm.subject,
      html: confirm.html,
      text: confirm.text
    })
      .then((sent) => console.log('[after-arrival] confirmation:', sent.ok ? (sent.via || 'sent') : 'failed'))
      .catch((error) => console.warn('[after-arrival] confirmation failed:', error?.message || error));
  }
  if (stored) {
    archiveAfterArrival(lead)
      .then((saved) => console.log('[sheet-archive] after-arrival:', saved.ok ? 'saved' : saved.reason))
      .catch((error) => console.warn('[sheet-archive] after-arrival failed:', error?.message || error));
  }
  /* ایمیل اطلاع‌رسانی در پس‌زمینه می‌رود؛ خطای SMTP نباید به کاربر نشان داده شود،
     چون درخواست در پنل و آرشیو ثبت شده است. */
  sendAfterArrivalEmail(lead)
    .then((sent) => console.log('[after-arrival] admin email:', { code, delivered: sent.ok, via: sent.via }))
    .catch((error) => console.warn('[after-arrival] admin email failed:', error?.message || error));

  if (stored) {
    return json(res, 200, { success: true, code, message: 'درخواست شما ثبت شد؛ به‌زودی با شما تماس می‌گیریم.' });
  }
  console.warn('[after-arrival] request could not be stored:', { code });
  return json(res, 502, {
    success: false,
    saved: false,
    code,
    error: 'ثبت درخواست انجام نشد. لطفاً دوباره تلاش کنید یا با واتساپ ‎+43 688 9763256‎ تماس بگیرید.'
  });
}));

/* گزارش خطای جاوااسکریپت مرورگر کاربران؛ فقط در لاگ ثبت می‌شود. */
/* سقف گزارش خطای مرورگر: هر نشانی حداکثر ۳۰ گزارش در ۱۰ دقیقه. */
const CLIENT_ERROR_HITS = new Map();
function clientErrorRateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (CLIENT_ERROR_HITS.get(ip) || []).filter((t) => now - t < windowMs);
  list.push(now);
  CLIENT_ERROR_HITS.set(ip, list);
  if (CLIENT_ERROR_HITS.size > 5000) CLIENT_ERROR_HITS.clear();
  return list.length > 30;
}

/* دریافت گزارش تخلف CSP (فقط ثبت). */
/* سقف اختصاصی گزارش‌های CSP: هر نشانی حداکثر ۶۰ گزارش در ۱۰ دقیقه.
   مرورگرها ممکن است در صفحهٔ خراب چندین گزارش پشت‌سرهم بفرستند؛ این سقف
   جلوی پر شدن دیسک و کند شدن سایت با گزارش‌های پیاپی را می‌گیرد. */
const CSP_REPORT_HITS = new Map();
const CSP_REPORT_WINDOW_MS = 10 * 60 * 1000;
const CSP_REPORT_MAX = 60;
function cspReportRateLimited(ip) {
  const now = Date.now();
  const entry = CSP_REPORT_HITS.get(ip);
  if (!entry || now - entry.startedAt > CSP_REPORT_WINDOW_MS) {
    CSP_REPORT_HITS.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (CSP_REPORT_HITS.size > 5000) CSP_REPORT_HITS.clear();
  return entry.count > CSP_REPORT_MAX;
}

app.post('/api/csp-report', (req, res) => {
  if (cspReportRateLimited(clientIp(req))) return res.status(204).end();
  try {
    const dir = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'csp.ndjson');
    try { if (fs.statSync(file).size > 2 * 1024 * 1024) fs.renameSync(file, file + '.1'); } catch (e) {}
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const r = body['csp-report'] || body;
    fs.appendFileSync(file, JSON.stringify({
      at: new Date().toISOString(),
      doc: String(r['document-uri'] || '').slice(0, 200),
      blocked: String(r['blocked-uri'] || '').slice(0, 200),
      directive: String(r['violated-directive'] || r['effective-directive'] || '').slice(0, 80)
    }) + '\n');
  } catch (e) {}
  res.status(204).end();
});

app.post('/api/client-error', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  if (clientErrorRateLimited(clientIp(req))) {
    return json(res, 429, { error: 'rate_limited' });
  }
  const body = req.body || {};
  const text = (value, limit) => cleanStr(String(value || ''), limit);
  console.warn('[client-error]', JSON.stringify({
    kind: text(body.kind, 40),
    message: text(body.message, 1200),
    stack: text(body.stack, 1200),
    where: text(body.where, 200),
    url: text(body.url, 300),
    ua: text(body.ua || req.headers['user-agent'] || '', 200)
  }));
  json(res, 200, { ok: true });
}));

/* ربات سادهٔ تلگرام اتریش‌نشین: پاسخ خودکار به پیام‌های خصوصی ربات. */
app.post('/api/telegram/webhook', handleTelegramWebhook);
app.get('/api/telegram/health', (req, res) => json(res, 200, telegramStatus()));

/* بخش مقالات مرتبط و پرسش‌های کاربران برای ناوبری داخل SPA. */
app.get('/api/dia-engagement', (req, res) => {
  try {
    const raw = String(req.query.path || '/').slice(0, 300);
    let p = raw;
    try { p = decodeURIComponent(raw); } catch { /* خام کافی است */ }
    if (!isEngagementPath(p)) return res.status(404).json({ error: 'not_found' });
    const seo = getPageSeo(p);
    const html = buildEngagementSection({ path: p, title: seo.title, description: seo.description });
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({ path: p, html });
  } catch (error) {
    return res.status(500).json({ error: 'engagement_failed' });
  }
});

app.get('/api/health', wrap(async (req, res) => {
  const dbTarget = process.env.MONGODB_URI ? 'mongodb' : (process.env.DB_HOST ? 'mysql' : 'sqlite');
  json(res, 200, { ok: true, configured: !!ADMIN_PASSWORD, db: db.dialect, dbTarget, archive: archiveEnabled() });
}));

app.post('/api/requests', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });

  const ip = clientIp(req);
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = await db.countRecentRequests(ip, hourAgo);
  if (recent >= MAX_POSTS_PER_HOUR) {
    return json(res, 429, { error: 'rate_limited' });
  }

  const body = req.body || {};
  const name = cleanStr(body.name, 80);
  const phone = cleanStr(body.phone, 20).replace(/[\s\-()]/g, '');
  const message = cleanStr(body.message, MAX_MESSAGE);
  const routeTitle = cleanStr(body.route, 120);
  const status = ['ok', 'warn', 'no'].includes(body.status) ? body.status : '';
  const codeCandidate = cleanStr(body.code, 20);
  const code = /^ASA-\d{4,12}$/.test(codeCandidate) ? codeCandidate : 'ASA-' + String(Date.now()).slice(-6);
  const profileObj = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const profile = body.profile && typeof body.profile === 'object' ? JSON.stringify(body.profile).slice(0, 6000) : '';
  const email = cleanStr(body.email || profileObj.email || '', 120);

  if (name.length < 3) return json(res, 400, { error: 'bad_name' });
  if (!/^\+?\d{10,15}$/.test(phone)) return json(res, 400, { error: 'bad_phone' });

  try {
    const result = await db.insertRequest({
      code,
      name,
      phone,
      route: cleanStr(body.routeId, 60),
      route_title: routeTitle,
      status,
      score: intOrNull(body.score),
      need: intOrNull(body.need),
      docs_missing: intOrNull(body.docsMissing),
      message,
      profile,
      created_at: Date.now(),
      ip,
      ua: cleanStr(req.headers['user-agent'] || '', 200)
    });
    json(res, 201, { ok: true, id: result.lastId, code });
    autoAdmissionFileFromRequest({
      name, phone, email, code,
      routeId: cleanStr(body.routeId, 60),
      routeTitle,
      profile: profileObj,
      ip
    }).catch((error) => console.warn('[admission-auto] hook failed:', error && error.message));
    archiveRequest({
      code, name, phone, route: cleanStr(body.routeId, 60), route_title: routeTitle, status,
      score: intOrNull(body.score), need: intOrNull(body.need), docs_missing: intOrNull(body.docsMissing),
      message, profile, follow_state: 'new', created_at: Date.now()
    })
      .then((saved) => console.log('[sheet-archive] request:', saved.ok ? 'saved' : saved.reason))
      .catch((error) => console.warn('[sheet-archive] request failed:', error?.message || error));
    const requestData = {
      name, phone, email, code, routeTitle, status,
      routeId: cleanStr(body.routeId, 60),
      city: cleanStr(profileObj.city || '', 80),
      timeline: cleanStr(profileObj.timeline || '', 80),
      birthYear: cleanStr(profileObj.birthYear || '', 8),
      education: cleanStr(profileObj.education || '', 80),
      german: cleanStr(profileObj.german || '', 80),
      funds: cleanStr(profileObj.funds || '', 20),
      message,
      score: intOrNull(body.score),
      docsMissing: intOrNull(body.docsMissing),
      createdAt: Date.now(),
      profile: profileObj
    };
    notifyAssessmentRequest(requestData)
      .then((mailStatus) => appendAssessmentToSheet(requestData, mailStatus))
      .catch((error) => console.warn('[assessment] background tasks failed:', error?.message || error));
  } catch (err) {
    if (/unique|duplicate/i.test(String(err && err.message))) return json(res, 409, { error: 'duplicate_code' });
    console.error('[requests]', err);
    json(res, 500, { error: 'insert_failed' });
  }
}));

/* پیگیری عمومی درخواست با کد رهگیری و شماره تماس */
app.post('/api/track', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });

  const ip = clientIp(req);
  const now = Date.now();
  const slot = trackHits.get(ip);
  if (slot && slot.until > now && slot.count >= MAX_TRACKS_PER_HOUR) {
    return json(res, 429, { error: 'rate_limited' }, { 'Retry-After': '900' });
  }
  if (slot && slot.until > now) slot.count += 1;
  else trackHits.set(ip, { count: 1, until: now + 60 * 60 * 1000 });
  if (trackHits.size > 5000) trackHits.clear();

  const body = req.body || {};
  const code = cleanStr(body.code, 24).toUpperCase();
  const phone = cleanStr(body.phone, 24).replace(/\D/g, '');
  if (!/^ASA-\d{4,12}$/.test(code) || phone.length < 9) return json(res, 400, { error: 'bad_input' });

  const row = await db.findRequestByCode(code);
  const stored = String(row && row.phone || '').replace(/\D/g, '');
  const last = n => n.slice(-9);
  if (!row || !stored || last(stored) !== last(phone)) return json(res, 404, { error: 'not_found' });

  const nameParts = String(row.name || '').trim().split(/\s+/);
  const masked = nameParts.length > 1
    ? nameParts[0] + ' ' + nameParts[1].charAt(0) + '…'
    : nameParts[0] || 'متقاضی';

  json(res, 200, {
    ok: true,
    request: {
      code: row.code,
      name: masked,
      routeTitle: row.route_title || '',
      status: row.status || '',
      score: row.score == null ? null : Number(row.score),
      need: row.need == null ? null : Number(row.need),
      docsMissing: row.docs_missing == null ? null : Number(row.docs_missing),
      follow: row.follow_state || 'new',
      createdAt: Number(row.created_at)
    }
  });
}));

function logAdminLogin(kind, req, user) {
  try {
    const dir = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'admin-logins.ndjson');
    try { if (fs.statSync(file).size > 2 * 1024 * 1024) fs.renameSync(file, file + '.1'); } catch (e) {}
    fs.appendFileSync(file, JSON.stringify({
      at: new Date().toISOString(), kind,
      user: String(user || '').slice(0, 64),
      ip: clientIp(req), ua: String(req.headers['user-agent'] || '').slice(0, 120)
    }) + '\n');
  } catch (e) {}
}

app.post('/api/login', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  if (!ADMIN_PASSWORD) return json(res, 500, { error: 'not_configured' });

  const ip = clientIp(req);
  const windowStart = Date.now() - 15 * 60 * 1000;
  const tries = await db.countRecentAttempts(ip, windowStart);
  if (tries >= MAX_ATTEMPTS) {
    return json(res, 429, { error: 'too_many_attempts' }, { 'Retry-After': '900' });
  }

  const body = req.body || {};
  const user = cleanStr(body.user, 64);
  const pass = cleanStr(body.pass, 200);
  const ok = !!user && !!pass
    && safeEqual(sha256(user), sha256(ADMIN_USER))
    && safeEqual(sha256(pass), sha256(ADMIN_PASSWORD));

  if (!ok) {
    await db.addAttempt(ip, Date.now());
    logAdminLogin('bad_credentials', req, user);
    return json(res, 401, { error: 'bad_credentials' });
  }

  /* مرحلهٔ دوم: اگر کد دو مرحله‌ای تنظیم شده باشد، ورود بدون کد کامل نمی‌شود. */
  if (ADMIN_TOTP_SECRET) {
    const code = String(body.code || '').replace(/\D/g, '');
    const backup = cleanStr(body.backup, 64);
    if (!code && !backup) {
      return json(res, 401, { error: 'mfa_required' });
    }
    if (!mfaBackupMatches(backup) && !verifyTotp(code)) {
      await db.addAttempt(ip, Date.now());
      logAdminLogin('bad_mfa', req, user);
      return json(res, 401, { error: 'bad_code' });
    }
  }

  await db.clearAttempts(ip);
  logAdminLogin('success', req, user);
  await db.deleteExpiredSessions(Date.now());

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  await db.insertSession(sha256(token), now, now + SESSION_TTL_MS);
  setSessionCookie(res, token, SESSION_TTL_MS / 1000);
  json(res, 200, { ok: true });
}));

app.post('/api/logout', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const token = cookieValue(req, SESSION_COOKIE);
  if (token) await db.deleteSession(sha256(token));
  setSessionCookie(res, '', 0);
  json(res, 200, { ok: true });
}));

/* خروج از همهٔ دستگاه‌ها: همهٔ نشست‌ها پاک می‌شوند و کوکی همین مرورگر هم بسته می‌شود. */
app.post('/api/admin/logout-all', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  let count = 0;
  try { count = await db.deleteAllSessions(); } catch (error) { console.warn('[logout-all]', error?.message || error); }
  setSessionCookie(res, '', 0);
  logAdminLogin('logout_all', req, '');
  json(res, 200, { ok: true, count });
}));

/* بازبینی لاگ ورود: ۲۰۰ رکورد آخر، فقط برای مدیر. */
app.get('/api/admin/login-log', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const file = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs', 'admin-logins.ndjson');
  let items = [];
  try {
    const text = fs.readFileSync(file, 'utf8').trim();
    items = text.split('\n').slice(-200).map((line) => {
      try { return JSON.parse(line); } catch (e) { return null; }
    }).filter(Boolean).reverse();
  } catch (error) {}
  json(res, 200, { items });
}));

app.get('/api/session', wrap(async (req, res) => {
  const session = await currentSession(req);
  json(res, 200, { authenticated: !!session, mfa: !!ADMIN_TOTP_SECRET });
}));

/* تحلیل سئوی مقالات اتریش — فقط برای مدیر سایت */
app.get('/api/admin/seo-audit', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  let report;
  try {
    report = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'seo-analyzer.json'), 'utf8'));
  } catch (e) {
    return json(res, 503, { error: 'no_report' });
  }
  json(res, 200, report, { 'Cache-Control': 'no-store' });
}));

/* ---------------- ممیزی چهارسایتی سئو ----------------
   خزش در پس‌زمینه انجام می‌شود تا درخواست‌های پنل قفل نشوند. */
let siteAuditState = { running: false, message: '', percent: 0, error: null, startedAt: 0 };

function triggerSiteAudit(payload = {}) {
  if (siteAuditState.running) return { ok: false, error: 'running' };
  if (memoryBusy()) return { ok: false, error: 'memory_busy' };
  const competitors = (Array.isArray(payload.competitors) ? payload.competitors : [])
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .slice(0, 4);
  const maxPages = Math.max(20, Math.min(150, Number(payload.maxPages) || 120));
  siteAuditState = { running: true, message: 'آماده‌سازی خزش…', percent: 3, error: null, startedAt: Date.now() };
  let completed = 0;
  const total = SEO_AUDIT_SITES.length;

  runSiteAudit({
    competitors,
    maxPages,
    onProgress(event) {
      if (event.stage === 'site') {
        siteAuditState.message = `خزش ${event.site}…`;
        siteAuditState.percent = Math.min(88, Math.round(((completed + 0.15) / total) * 90));
        return;
      }
      if (event.stage === 'competitor') {
        siteAuditState.message = event.message || 'خزش رقبا…';
        return;
      }
      if (event.done != null && event.total) {
        const finished = event.done >= event.total;
        if (finished) completed = Math.min(total, completed + 1);
        const ratio = Math.min(1, event.done / event.total);
        siteAuditState.percent = Math.min(88, Math.round(((completed + (finished ? 0 : ratio)) / total) * 90));
        siteAuditState.message = `خزش ${event.site || 'رقبا'}: ${event.done} از ${event.total} صفحه`;
      }
    }
  }).then((report) => {
    writeAuditReport(MAIN_DIR, report);
    siteAuditState = { running: false, message: 'ممیزی پایان یافت.', percent: 100, error: null, startedAt: 0 };
    console.log(`[seo-audit] finished: ${report.totals.pages} pages, ${report.totals.issues} findings in ${Math.round(report.durationMs / 1000)}s`);
  }).catch((error) => {
    siteAuditState = { running: false, message: '', percent: 0, error: error?.message || 'audit_failed', startedAt: 0 };
    console.error('[seo-audit] failed:', error?.message || error);
  });
  return { ok: true, started: true };
}

app.get('/api/admin/site-audit', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const report = readAuditReport(MAIN_DIR);
  if (!report) return json(res, 404, { ok: false, error: 'no_report' });
  return json(res, 200, report, { 'Cache-Control': 'no-store' });
}));

app.get('/api/admin/site-audit/status', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  return json(res, 200, siteAuditState, { 'Cache-Control': 'no-store' });
}));

app.post('/api/admin/site-audit/run', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const result = triggerSiteAudit(req.body || {});
  return json(res, result.ok ? 200 : (result.error === 'memory_busy' ? 503 : 409), result);
}));

/* تازه‌سازی فوری دادهٔ تحلیل‌گر سئو — فقط مدیر؛ همان خزش شبانه را اجرا می‌کند. */
app.get('/api/admin/seo-audit-dia', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  let report;
  try {
    report = JSON.parse(fs.readFileSync(DIA_SEO_ANALYZER_FILE, 'utf8'));
  } catch (e) {
    return json(res, 503, { error: 'no_report' });
  }
  json(res, 200, report, { 'Cache-Control': 'no-store' });
}));

app.post('/api/admin/seo-refresh-dia', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const result = await refreshDiaSeoAnalyzer('admin');
  json(res, result.ok ? 200 : (result.error === 'memory_busy' ? 503 : 500), { ...result, ...diaSeoReportState() });
}));

app.post('/api/admin/seo-refresh', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const result = await refreshSeoAnalyzer('admin');
  json(res, result.ok ? 200 : (result.error === 'memory_busy' ? 503 : 500), { ...result, ...seoReportState() });
}));

/* دفتر کارهای مدیر: هر تغییر (POST/PUT/PATCH/DELETE) روی /api/admin ثبت می‌شود.
   توکن و پارامترهای حساس ثبت نمی‌شوند؛ فقط مسیر بدون query. */
const ADMIN_ACTION_LOG = path.join(__dirname, DOMAIN_DIRS.otrish, 'logs', 'admin-actions.ndjson');
app.use('/api/admin', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const started = Date.now();
  res.on('finish', () => {
    try {
      fs.mkdirSync(path.dirname(ADMIN_ACTION_LOG), { recursive: true });
      try { if (fs.statSync(ADMIN_ACTION_LOG).size > 5 * 1024 * 1024) fs.renameSync(ADMIN_ACTION_LOG, ADMIN_ACTION_LOG + '.1'); } catch (e) {}
      const ipRaw = clientIp(req);
      fs.appendFileSync(ADMIN_ACTION_LOG, JSON.stringify({
        at: new Date().toISOString(),
        method: req.method,
        path: String(req.originalUrl || '').split('?')[0].slice(0, 200),
        status: res.statusCode,
        ms: Date.now() - started,
        ip: ipRaw.slice(0, 45),
        ua: String(req.headers['user-agent'] || '').slice(0, 120)
      }) + '\n');
    } catch (e) {}
  });
  next();
});

app.get('/api/admin/requests', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  await syncArchiveToDb(db).catch(() => {});
  await syncMissingAdmissionFiles().catch(() => {});
  const rows = await db.listRequests(1000);
  json(res, 200, { requests: rows.map(rowToJson) });
}));

app.get('/api/admin/after-arrival', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const rows = await db.listAfterArrivalLeads(1000);
  json(res, 200, { requests: rows.map(afterArrivalRowToJson) });
}));

app.patch('/api/admin/after-arrival/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const follow = ['new', 'progress', 'done'].includes(req.body?.follow) ? req.body.follow : '';
  if (!code || !follow) return json(res, 400, { error: 'bad_follow' });
  const result = await db.setAfterArrivalFollowState(code, follow);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  markArchived('after-arrival', code, follow).catch(() => {});
  json(res, 200, { ok: true });
}));

app.patch('/api/admin/requests/:id', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const follow = ['new', 'progress', 'done'].includes(body.follow) ? body.follow : '';
  const hasNote = typeof body.note === 'string';
  if (!follow && !hasNote) return json(res, 400, { error: 'bad_follow' });

  let changes = 0;
  if (follow) {
    const result = await db.setFollowState(Number(req.params.id), follow);
    changes += result.changes;
    if (result.changes) {
      const rows = await db.listRequests(1000).catch(() => []);
      const row = rows.find((item) => Number(item.id) === Number(req.params.id));
      if (row) markArchived('requests', row.code, follow).catch(() => {});
    }
  }
  if (hasNote) {
    const result = await db.setNote(Number(req.params.id), cleanStr(body.note, 1000));
    changes += result.changes;
  }
  if (!changes) return json(res, 404, { error: 'not_found' });
  json(res, 200, { ok: true });
}));

app.delete('/api/admin/requests/:id', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const id = Number(req.params.id);
  const rows = await db.listRequests(1000).catch(() => []);
  const row = rows.find((item) => Number(item.id) === id);
  const result = await db.deleteRequest(id);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  if (row) deleteArchived('requests', row.code).catch(() => {});
  json(res, 200, { ok: true });
}));

/* ---------------- مدیریت خبرهای سایت ----------------
   صفحهٔ /admin/news و همین APIها اجازه می‌دهند مدیر خبرهای آرشیو محلی را
   ویرایش، پنهان، حذف یا دستی اضافه کند. */
const NEWS_STATUSES = ['published', 'hidden', 'draft', 'deleted'];
const NEWS_CATEGORY_LABELS = {
  top: 'برترین‌ها',
  immigration: 'مهاجرت و ویزا',
  economy: 'اقتصاد',
  'iran-austria': 'ایران و اتریش',
  breaking: 'خبر فوری اتریش',
  social: 'اجتماعی اتریش',
  incidents: 'حوادث اتریش',
  services: 'خدمات اجتماعی',
  education: 'تحصیل و دانشگاه'
};

function newsClearCaches() {
  NEWS_ARTICLE_CACHE.clear();
  newsListCache.at = 0;
  newsSitemapCache.xml = '';
  mainSitemapCache.at = 0;
  purgePageCache();
}

app.get('/api/admin/news', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const rawStatus = String(req.query.status || '');
  const nowIso = new Date().toISOString();
  const q = cleanStr(req.query.q, 120);
  const category = cleanStr(req.query.category, 40);
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.max(1, Math.min(100, Number(req.query.limit || 30)));
  const opts = { q, category, sort: req.query.sort === 'views' ? 'views' : 'new', limit, offset: (page - 1) * limit };
  if (rawStatus === 'scheduled') {
    opts.status = 'published';
    opts.publishedAfter = nowIso;
  } else if (rawStatus === 'live') {
    opts.status = 'published';
    opts.publishedBefore = nowIso;
  } else if (NEWS_STATUSES.includes(rawStatus)) {
    opts.status = rawStatus;
  }
  const rows = await db.listNewsArticles(opts);
  const total = await db.countNewsArticles({
    status: opts.status,
    publishedBefore: opts.publishedBefore,
    publishedAfter: opts.publishedAfter,
    q,
    category
  });
  const counts = await Promise.all([
    db.countNewsArticles({ status: 'published', publishedBefore: nowIso }),
    db.countNewsArticles({ status: 'hidden' }),
    db.countNewsArticles({ status: 'draft' }),
    db.countNewsArticles({ status: 'deleted' }),
    db.countNewsArticles({ status: 'published', publishedAfter: nowIso })
  ]);
  json(res, 200, {
    total,
    page,
    limit,
    counts: {
      published: counts[0],
      hidden: counts[1],
      draft: counts[2],
      deleted: counts[3],
      scheduled: counts[4],
      all: counts[0] + counts[1] + counts[2] + counts[3] + counts[4]
    },
    articles: rows.map(newsRowToArticle)
  });
}));

app.post('/api/admin/news', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const title = cleanStr(body.title, 300);
  if (!title) return json(res, 400, { error: 'bad_title' });
  const slug = newsSlugify(cleanStr(body.slug, 300) || title);
  if (await db.getNewsArticleBySlug(slug)) return json(res, 409, { error: 'slug_exists' });
  const category = Object.prototype.hasOwnProperty.call(NEWS_CATEGORY_LABELS, body.category) ? body.category : 'top';
  const now = Date.now();
  const result = await db.insertNewsArticle({
    slug,
    title,
    excerpt: cleanStr(body.excerpt, 600),
    content: newsSafeContent(body.content),
    category,
    category_label: cleanStr(body.categoryLabel, 120) || NEWS_CATEGORY_LABELS[category],
    cover: cleanStr(body.cover, 400),
    source_name: cleanStr(body.sourceName, 200),
    source_url: cleanStr(body.sourceUrl, 600),
    published_at: cleanStr(body.publishedAt, 40) || new Date(now).toISOString(),
    status: ['hidden', 'draft'].includes(body.status) ? body.status : 'published',
    origin: 'manual',
    views: 0,
    edited: 1,
    created_at: now,
    updated_at: now
  });
  if (!result.changes) return json(res, 409, { error: 'slug_exists' });
  newsClearCaches();
  json(res, 200, { ok: true, id: result.lastId, slug });
}));

app.patch('/api/admin/news/:id', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const id = Number(req.params.id);
  const row = await db.getNewsArticleById(id);
  if (!row) return json(res, 404, { error: 'not_found' });
  const body = req.body || {};
  const patch = { updated_at: Date.now(), edited: 1 };
  if (body.title !== undefined) {
    const title = cleanStr(body.title, 300);
    if (!title) return json(res, 400, { error: 'bad_title' });
    patch.title = title;
  }
  if (body.slug !== undefined) {
    const slug = newsSlugify(cleanStr(body.slug, 300) || row.title);
    if (slug !== row.slug) {
      const duplicate = await db.getNewsArticleBySlug(slug);
      if (duplicate && Number(duplicate.id) !== id) return json(res, 409, { error: 'slug_exists' });
    }
    patch.slug = slug;
  }
  if (body.excerpt !== undefined) patch.excerpt = cleanStr(body.excerpt, 600);
  if (body.content !== undefined) patch.content = newsSafeContent(body.content);
  if (body.category !== undefined) {
    const category = Object.prototype.hasOwnProperty.call(NEWS_CATEGORY_LABELS, body.category) ? body.category : row.category;
    patch.category = category;
    if (body.categoryLabel === undefined) patch.category_label = NEWS_CATEGORY_LABELS[category] || row.category_label;
  }
  if (body.categoryLabel !== undefined) patch.category_label = cleanStr(body.categoryLabel, 120);
  if (body.cover !== undefined) patch.cover = cleanStr(body.cover, 400);
  if (body.sourceName !== undefined) patch.source_name = cleanStr(body.sourceName, 200);
  if (body.sourceUrl !== undefined) patch.source_url = cleanStr(body.sourceUrl, 600);
  if (body.publishedAt !== undefined) patch.published_at = cleanStr(body.publishedAt, 40);
  if (body.status !== undefined) {
    if (!NEWS_STATUSES.includes(String(body.status))) return json(res, 400, { error: 'bad_status' });
    patch.status = String(body.status);
  }
  const result = await db.updateNewsArticle(id, patch);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  newsClearCaches();
  json(res, 200, { ok: true, slug: patch.slug || row.slug });
}));

app.delete('/api/admin/news/:id', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const id = Number(req.params.id);
  const row = await db.getNewsArticleById(id);
  if (!row) return json(res, 404, { error: 'not_found' });
  /* حذف نرم: رکورد می‌ماند تا همگام‌سازی بعدی دوباره خبر را اضافه نکند. */
  const result = await db.updateNewsArticle(id, { status: 'deleted', updated_at: Date.now() });
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  newsClearCaches();
  json(res, 200, { ok: true });
}));

app.post('/api/admin/news/sync', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const result = await syncNewsFromApi({ pages: 5 });
  if (result.added) newsClearCaches();
  const total = await db.countNewsArticles({ status: 'published' });
  json(res, 200, { ok: true, added: result.added, scanned: result.scanned, published: total });
}));

/* ---------------- تولید خودکار خبر با هوش مصنوعی ----------------
   مدیر یک نشانی خبر یا فید می‌دهد؛ سرور متن را می‌خواند، با مدل زبانی به
   فارسی بازنویسی می‌کند و نتیجه را به‌صورت «پیش‌نویس» در آرشیو می‌گذارد.
   تولید در پس‌زمینه انجام می‌شود تا درخواست به خاطر زمان مدل قطع نشود. */
const NEWS_AI_SETTING = 'news_ai';
const NEWS_AI_DEFAULT_BASE = 'https://api.z.ai/api/paas/v4';
const NEWS_AI_DEFAULT_MODEL = process.env.NEWS_AI_MODEL || 'glm-4.5-flash';
const NEWS_AI_JOB_TTL = 20 * 60 * 1000;
const NEWS_JOBS = new Map();

const NEWS_FEED_SOURCES = [
  { id: 'orf', label: 'ORF — اخبار اتریش', url: 'https://rss.orf.at/news.xml' },
  { id: 'derstandard', label: 'Der Standard', url: 'https://www.derstandard.at/rss' },
  { id: 'apa', label: 'APA — خبرگزاری اتریش', url: 'https://www.apa.at/rss' }
];

const NEWS_AI_SYSTEM = [
  'تو ویرایشگر خبر یک وب‌سایت فارسی‌زبان دربارهٔ اتریش هستی.',
  'از خبر خام، یک خبر فارسی کوتاه و دقیق بنویس: تیتر جذاب، خلاصه یک‌خطی، و متن ۳ تا ۵ پاراگرافی.',
  'فقط و فقط JSON برگردان با کلیدهای title, excerpt, body, category, tags.',
  'body باید HTML ساده با تگ <p> باشد. category یکی از top, immigration, economy, iran-austria است.',
  'هیچ خبر یا ادعای تازه‌ای اضافه نکن؛ فقط همان خبر را به فارسی روان بازنویسی کن و عددها، نام‌ها و تاریخ‌ها را دقیق نگه دار.'
].join(' ');

async function newsAiConfig() {
  let stored = {};
  try {
    const row = await db.getSetting(NEWS_AI_SETTING);
    if (row && row.value) stored = JSON.parse(row.value);
  } catch (error) { stored = {}; }
  return {
    apiKey: cleanStr(stored.apiKey, 400) || cleanStr(process.env.NEWS_AI_API_KEY, 400),
    baseUrl: cleanStr(stored.baseUrl, 300) || NEWS_AI_DEFAULT_BASE,
    model: cleanStr(stored.model, 80) || NEWS_AI_DEFAULT_MODEL
  };
}

/* آدرس منبع فقط از اینترنت عمومی خوانده می‌شود؛ آدرس‌های داخلی و محلی مسدودند. */
function newsPublicUrl(raw) {
  try {
    const url = new URL(String(raw || '').trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
    if (host.startsWith('[') || host.includes(':')) return null;
    const ip = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ip) {
      const a = Number(ip[1]);
      const b = Number(ip[2]);
      if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)) return null;
    }
    return url;
  } catch (error) { return null; }
}

async function newsFetchText(rawUrl, timeoutMs) {
  const url = newsPublicUrl(rawUrl);
  if (!url) throw new Error('bad_source_url');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(5000, Number(timeoutMs) || 20000));
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': 'OtrishNeshinNewsBot/1.0 (+https://otrish-iran.ir)',
        accept: 'text/html,application/xhtml+xml,application/xml,application/rss+xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!response.ok) throw new Error('source_' + response.status);
    const text = await response.text();
    return { url: url.toString(), text: String(text).slice(0, 600000) };
  } finally {
    clearTimeout(timer);
  }
}

function newsDecodeEntities(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (match, code) => String.fromCharCode(Number(code)));
}

function newsPlainText(html) {
  return newsDecodeEntities(String(html || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

function newsParseFeed(xml, limit = 12) {
  const items = [];
  const blocks = String(xml || '').match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const block of blocks) {
    const pick = (tag) => {
      const match = block.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
      if (!match) return '';
      return newsPlainText(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim();
    };
    let link = pick('link');
    if (!link) {
      const attr = block.match(/<link[^>]*href="([^"]+)"/i);
      if (attr) link = attr[1];
    }
    const title = pick('title');
    if (!title) continue;
    items.push({
      title: title.slice(0, 300),
      link: link.slice(0, 800),
      date: (pick('pubDate') || pick('updated') || pick('published')).slice(0, 60),
      description: (pick('description') || pick('summary')).slice(0, 600)
    });
    if (items.length >= limit) break;
  }
  return items;
}

function newsExtractArticle(html) {
  const source = String(html || '');
  const meta = (name) => {
    const escaped = String(name).replace(/[.*+?^${}()|[\]]/g, '\\$&');
    const patterns = [
      new RegExp('<meta[^>]+(?:property|name)=["\']' + escaped + '["\'][^>]+content=["\']([^"\']*)["\']', 'i'),
      new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']' + escaped + '["\']', 'i')
    ];
    for (const pattern of patterns) {
      const match = source.match(pattern);
      if (match) return newsDecodeEntities(match[1]).trim();
    }
    return '';
  };
  const titleTag = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1 = source.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = meta('og:title') || (h1 ? newsPlainText(h1[1]) : '') || (titleTag ? newsPlainText(titleTag[1]) : '');
  let body = source;
  const articleMatch = source.match(/<article\b[\s\S]*?<\/article>/i);
  const mainMatch = source.match(/<main\b[\s\S]*?<\/main>/i);
  if (articleMatch) body = articleMatch[0];
  else if (mainMatch) body = mainMatch[0];
  return {
    title: title.slice(0, 300),
    description: meta('og:description') || meta('description'),
    text: newsPlainText(body).slice(0, 8000)
  };
}

/* سقف روزانهٔ مصرف هوش مصنوعی: پیش‌فرض ۱۲۰ درخواست در روز.
   با NEWS_AI_DAILY_LIMIT تغییر می‌کند. جلوی هزینهٔ ناخواسته را می‌گیرد. */
const NEWS_AI_QUOTA = { day: '', used: 0 };
function newsAiQuotaBlocked() {
  const day = new Date().toISOString().slice(0, 10);
  const limit = Math.max(1, Number(process.env.NEWS_AI_DAILY_LIMIT || 120));
  if (NEWS_AI_QUOTA.day !== day) { NEWS_AI_QUOTA.day = day; NEWS_AI_QUOTA.used = 0; }
  if (NEWS_AI_QUOTA.used >= limit) return true;
  NEWS_AI_QUOTA.used += 1;
  return false;
}

async function newsAiComplete(config, system, user, options) {
  const settings = options || {};
  if (newsAiQuotaBlocked()) {
    const error = new Error('ai_daily_limit');
    error.status = 429;
    throw error;
  }
  if (!config.apiKey) {
    const error = new Error('ai_not_configured');
    error.status = 400;
    throw error;
  }
  const endpoint = config.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  const controller = new AbortController();
  /* متن‌های بلند خبری (۵۰۰ کلمه و بیشتر) گاهی بیش از ۹۰ ثانیه طول می‌کشند. */
  const timer = setTimeout(() => controller.abort(), 110000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + config.apiKey },
      body: JSON.stringify(Object.assign({
        model: config.model,
        temperature: settings.temperature === undefined ? 0.4 : settings.temperature,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      }, settings.maxTokens ? { max_tokens: settings.maxTokens } : {}, settings.thinking ? { thinking: settings.thinking } : {}))
    });
    const raw = await response.text();
    if (!response.ok) {
      const error = new Error('ai_' + response.status);
      error.detail = raw.slice(0, 300);
      throw error;
    }
    const data = JSON.parse(raw);
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!content) throw new Error('ai_empty');
    return String(content);
  } finally {
    clearTimeout(timer);
  }
}

function newsAiParse(raw, fallback) {
  let text = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  let data = {};
  try { data = JSON.parse(text); } catch (error) { data = {}; }
  const title = cleanStr(data.title, 300) || cleanStr(fallback.title, 300);
  const body = String(data.body || '').trim();
  const category = Object.prototype.hasOwnProperty.call(NEWS_CATEGORY_LABELS, data.category) ? data.category : 'top';
  return {
    title,
    excerpt: cleanStr(data.excerpt, 600) || cleanStr(fallback.description, 600),
    body: body || ('<p>' + newsEsc(cleanStr(fallback.text, 1200)) + '</p>'),
    category
  };
}

function newsJobStart(work) {
  const id = crypto.randomBytes(8).toString('hex');
  const job = { state: 'running', step: 'fetch', at: Date.now() };
  NEWS_JOBS.set(id, job);
  work(job)
    .then((article) => { job.state = 'done'; job.article = article; job.at = Date.now(); })
    .catch((error) => {
      job.state = 'error';
      job.error = String(error && error.message || 'failed').slice(0, 120);
      job.detail = String(error && error.detail || '').slice(0, 300);
      job.at = Date.now();
    });
  return id;
}

setInterval(() => {
  const now = Date.now();
  for (const [id, job] of NEWS_JOBS) {
    if (now - job.at > NEWS_AI_JOB_TTL) NEWS_JOBS.delete(id);
  }
}, 5 * 60 * 1000).unref();

async function newsGenerateJob(source, job) {
  job.step = 'fetch';
  let candidate = { title: '', text: '', description: '', url: '' };
  if (source.url) {
    const fetched = await newsFetchText(source.url);
    const feedItems = newsParseFeed(fetched.text, 3);
    const isFeed = /<(rss|feed|rdf:RDF)\b/i.test(fetched.text) && feedItems.length > 0;
    if (isFeed) {
      const item = feedItems[0];
      job.step = 'article';
      const page = item.link ? await newsFetchText(item.link).catch(() => null) : null;
      const extracted = page ? newsExtractArticle(page.text) : { title: '', description: '', text: '' };
      candidate = {
        title: item.title || extracted.title,
        description: item.description || extracted.description,
        text: extracted.text || item.description,
        url: item.link || fetched.url
      };
    } else {
      const extracted = newsExtractArticle(fetched.text);
      candidate = { title: extracted.title, description: extracted.description, text: extracted.text, url: fetched.url };
    }
  } else {
    candidate = {
      title: cleanStr(source.title, 300),
      description: cleanStr(source.excerpt, 600),
      text: String(source.text || '').slice(0, 8000),
      url: ''
    };
  }
  if (!candidate.text && !candidate.title) throw new Error('source_empty');
  job.step = 'ai';
  const config = await newsAiConfig();
  const raw = await newsAiComplete(
    config,
    NEWS_AI_SYSTEM,
    'دستهٔ پیشنهادی: ' + (source.category || 'top') + '\nآدرس منبع: ' + (candidate.url || '-') +
      '\nتیتر خام: ' + candidate.title + '\nمتن خام:\n' + candidate.text.slice(0, 6000)
  );
  const parsed = newsAiParse(raw, candidate);
  if (!parsed.title) throw new Error('ai_no_title');
  job.step = 'save';
  const now = Date.now();
  const baseSlug = newsSlugify(parsed.title);
  const slug = (await db.getNewsArticleBySlug(baseSlug)) ? baseSlug + '-' + Math.random().toString(36).slice(2, 6) : baseSlug;
  let sourceName = '';
  if (candidate.url) {
    try { sourceName = new URL(candidate.url).hostname; } catch (error) { sourceName = ''; }
  }
  const result = await db.insertNewsArticle({
    slug,
    title: parsed.title,
    excerpt: parsed.excerpt,
    content: newsSafeContent(parsed.body),
    category: parsed.category,
    category_label: NEWS_CATEGORY_LABELS[parsed.category] || 'اخبار اتریش',
    cover: '',
    source_name: sourceName,
    source_url: candidate.url,
    published_at: new Date(now).toISOString(),
    status: 'draft',
    origin: 'ai',
    views: 0,
    edited: 0,
    created_at: now,
    updated_at: now
  });
  newsClearCaches();
  return { id: result.lastId, slug, title: parsed.title };
}

app.get('/api/admin/news/ai', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const config = await newsAiConfig();
  json(res, 200, {
    configured: !!config.apiKey,
    baseUrl: config.baseUrl,
    model: config.model,
    keyHint: config.apiKey ? config.apiKey.slice(-4) : ''
  });
}));

app.post('/api/admin/news/ai', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const current = await newsAiConfig();
  const apiKey = body.apiKey === undefined || body.apiKey === '' ? current.apiKey : cleanStr(body.apiKey, 400);
  const baseUrl = cleanStr(body.baseUrl, 300) || NEWS_AI_DEFAULT_BASE;
  const model = cleanStr(body.model, 80) || NEWS_AI_DEFAULT_MODEL;
  if (!/^https?:\/\//i.test(baseUrl)) return json(res, 400, { error: 'bad_base_url' });
  await db.setSetting(NEWS_AI_SETTING, JSON.stringify({ apiKey, baseUrl, model }));
  json(res, 200, { ok: true, configured: !!apiKey, baseUrl, model, keyHint: apiKey ? apiKey.slice(-4) : '' });
}));

app.get('/api/admin/news/feeds', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  json(res, 200, { feeds: NEWS_FEED_SOURCES });
}));

app.get('/api/admin/news/feed', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const preset = NEWS_FEED_SOURCES.find((item) => item.id === String(req.query.id || ''));
  const target = preset ? preset.url : cleanStr(req.query.url, 800);
  if (!target) return json(res, 400, { error: 'bad_feed' });
  try {
    const fetched = await newsFetchText(target);
    const items = newsParseFeed(fetched.text, Math.min(20, Number(req.query.limit || 8)));
    if (!items.length) return json(res, 200, { items: [], feedUrl: fetched.url });
    json(res, 200, { items, feedUrl: fetched.url });
  } catch (error) {
    json(res, 502, { error: String(error && error.message || 'feed_failed').slice(0, 80) });
  }
}));

app.post('/api/admin/news/generate', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const config = await newsAiConfig();
  if (!config.apiKey) return json(res, 400, { error: 'ai_not_configured' });
  const source = {
    url: cleanStr(body.url, 800),
    title: cleanStr(body.title, 300),
    text: typeof body.text === 'string' ? body.text.slice(0, 12000) : '',
    excerpt: cleanStr(body.excerpt, 600),
    category: cleanStr(body.category, 40)
  };
  if (!source.url && !source.title) return json(res, 400, { error: 'bad_source' });
  if (source.url && !newsPublicUrl(source.url)) return json(res, 400, { error: 'bad_source_url' });
  const jobId = newsJobStart((job) => newsGenerateJob(source, job));
  json(res, 200, { ok: true, jobId });
}));

app.get('/api/admin/news/generate/:id', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const job = NEWS_JOBS.get(String(req.params.id || ''));
  if (!job) return json(res, 404, { error: 'job_not_found' });
  json(res, 200, { state: job.state, step: job.step, article: job.article || null, error: job.error || '', detail: job.detail || '' });
}));

/* مرور آرشیو سامانهٔ خبری بیرونی و افزودن خبرهایش به سایت. */
async function newsImportRemote(slug, status) {
  const clean = cleanStr(slug, 400);
  if (!clean) throw new Error('bad_slug');
  const existing = await db.getNewsArticleBySlug(clean);
  if (existing) return { exists: true, id: existing.id, slug: existing.slug, title: existing.title };
  const data = await fetchNewsJson('/api/news/' + encodeURIComponent(clean));
  const article = data && data.article;
  if (!article || !article.title) throw new Error('remote_not_found');
  const now = Date.now();
  const result = await db.insertNewsArticle({
    slug: clean,
    title: String(article.title),
    excerpt: cleanStr(article.excerpt, 600),
    content: newsSafeContent(article.content),
    category: cleanStr(article.category, 40) || 'top',
    category_label: cleanStr(article.categoryLabel, 120),
    cover: cleanStr(article.coverImage || article.coverUrl, 400),
    source_name: cleanStr(article.sourceName, 200),
    source_url: cleanStr(article.sourceUrl, 600),
    published_at: cleanStr(article.publishedAt, 40),
    status: status === 'draft' ? 'draft' : 'published',
    origin: 'auto',
    views: Number(article.views || 0),
    edited: 0,
    created_at: now,
    updated_at: now
  });
  newsClearCaches();
  return { exists: false, id: result.lastId, slug: clean, title: String(article.title) };
}

app.get('/api/admin/news/remote', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const q = cleanStr(req.query.q, 80);
  const tag = cleanStr(req.query.tag, 80);
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.max(1, Math.min(30, Number(req.query.limit || 12)));
  let path = '/api/news?limit=' + limit + '&page=' + page + '&sort=new';
  if (q) path += '&q=' + encodeURIComponent(q);
  if (tag) path += '&tag=' + encodeURIComponent(tag);
  try {
    const data = await fetchNewsJson(path);
    const articles = Array.isArray(data.articles) ? data.articles : [];
    const items = [];
    for (const article of articles) {
      if (!article || !article.slug) continue;
      const row = await db.getNewsArticleBySlug(String(article.slug));
      items.push({
        slug: String(article.slug),
        title: article.title || '',
        excerpt: article.excerpt || '',
        categoryLabel: article.categoryLabel || '',
        publishedAt: article.publishedAt || '',
        readingTime: Number(article.readingTime || 0),
        views: Number(article.views || 0),
        imported: !!row
      });
    }
    json(res, 200, { total: Number(data.total || items.length), page, limit, items });
  } catch (error) {
    json(res, 502, { error: 'remote_unavailable' });
  }
}));

app.post('/api/admin/news/import', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const slugs = Array.isArray(body.slugs) ? body.slugs.slice(0, 20) : [body.slug];
  if (!slugs.filter(Boolean).length) return json(res, 400, { error: 'bad_slug' });
  const results = [];
  for (const slug of slugs) {
    try {
      results.push(await newsImportRemote(slug, body.status === 'draft' ? 'draft' : 'published'));
    } catch (error) {
      results.push({ slug: String(slug || ''), error: String(error && error.message || 'import_failed').slice(0, 60) });
    }
  }
  const added = results.filter((item) => !item.error && !item.exists).length;
  json(res, 200, { ok: true, added, results });
}));

/* ---------------- گردآوری خودکار خبر: گوگل‌نیوز + رسانه‌های اتریش ---------------- */
const NEWS_AUTO_SOURCES = [
  { id: 'g-breaking', label: 'گوگل نیوز — خبر فوری اتریش', category: 'breaking',
    url: 'https://news.google.com/rss/headlines/section/topic/NATION?hl=de&gl=AT&ceid=AT:de' },
  { id: 'g-social', label: 'گوگل نیوز — اجتماعی', category: 'social',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('Soziales OR Gesellschaft OR Alltag Österreich') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'g-incidents', label: 'گوگل نیوز — حوادث', category: 'incidents',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('Unfall OR Polizeieinsatz OR Notfall OR Feuerwehr Österreich') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'g-services', label: 'گوگل نیوز — خدمات اجتماعی', category: 'services',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('Sozialhilfe OR AMS OR Pflege OR Förderung OR Versicherung Österreich') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'g-immigration', label: 'گوگل نیوز — مهاجرت', category: 'immigration',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('Einwanderung OR Aufenthaltstitel OR Migration OR Asyl Österreich') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'g-education', label: 'گوگل نیوز — تحصیل', category: 'education',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('Schule OR Universität OR Bildung OR Lehre Österreich') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'orf', label: 'ORF — اخبار', category: '', url: 'https://rss.orf.at/news.xml' },
  { id: 'orf-at', label: 'ORF — اتریش', category: '', url: 'https://rss.orf.at/oesterreich.xml' },
  { id: 'orf-wien', label: 'ORF — وین', category: '', url: 'https://rss.orf.at/wien.xml' },
  { id: 'standard', label: 'Der Standard', category: '', url: 'https://www.derstandard.at/rss', timeoutMs: 35000 },
  { id: 'kurier', label: 'Kurier (گوگل‌نیوز)', category: '',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('site:kurier.at') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'presse', label: 'Die Presse', category: '', url: 'https://www.diepresse.com/rss', timeoutMs: 35000 },
  { id: 'kleine', label: 'Kleine Zeitung (گوگل‌نیوز)', category: '',
    url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('site:kleinezeitung.at') + '&hl=de&gl=AT&ceid=AT:de' },
  { id: 'apa', label: 'APA — خبرگزاری اتریش', category: '', url: 'https://www.apa.at/rss' }
];

/* هر ۳ ساعت، حداکثر ۲۴ خبر تازه از سه روز گذشته را به‌صورت پیش‌نویس جمع می‌کند. */
/* گزارش‌های کامل ۵۰۰ کلمه‌ای کندتر ساخته می‌شوند؛ هر اجرا کمتر اما باکیفیت‌تر. */
const NEWS_AUTO = { intervalMs: 3 * 60 * 60 * 1000, perRun: 6, maxAgeMs: 3 * 24 * 60 * 60 * 1000 };
const NEWS_AUTO_STATE = { running: false, lastRun: 0, added: 0, translated: 0, illustrated: 0, skipped: 0, scanned: 0, sources: 0, failed: 0, duration: 0, items: [] };
const NEWS_TRANSLATE_STATE = { running: false, lastRun: 0, total: 0, done: 0, failed: 0 };

function newsAutoDate(value) {
  const ts = Date.parse(String(value || ''));
  return Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString();
}

/* کلید مقایسهٔ تیترها برای حذف خبرهای تکراری؛ پسوند « - نام رسانه» حذف می‌شود. */
function newsTitleKey(value) {
  return String(value || '')
    .replace(/\s+[-–—]\s+[^\-–—]{2,60}$/, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/* نشانهٔ اتریشی بودن خبر؛ خبرهای جهانی و ورزشی با این شرط کنار گذاشته می‌شوند. */
function newsIsAustria(title, text) {
  const hay = String(title || '') + ' ' + String(text || '');
  return /(österreich|austria|wien|vienna|niederösterreich|oberösterreich|steiermark|tirol|salzburg|kärnten|burgenland|vorarlberg|graz|linz|innsbruck|klagenfurt|wiener|österreichisch|ösv|öbb|asfinag|ma35|ams\b|sozialministerium|innenministerium|bildungsministerium)/i.test(hay);
}

/* مقایسهٔ شباهت تیترها برای حذف یک خبر از چند رسانه. */
function newsTokenSet(value) {
  return new Set(String(newsTitleKey(value)).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((word) => word.length >= 4));
}

function newsTooSimilar(tokens, list) {
  if (!tokens.size) return false;
  for (const other of list) {
    if (!other.size) continue;
    let common = 0;
    tokens.forEach((word) => { if (other.has(word)) common += 1; });
    if (common / Math.min(tokens.size, other.size) >= 0.6) return true;
  }
  return false;
}

function newsAutoId(value) {
  const text = String(value || '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 0xfffffff;
  return hash.toString(36);
}

/* دستهٔ خبر را از واژه‌های تیتر و خلاصه حدس می‌زند. */
function newsGuessCategory(title, text) {
  const hay = String(title || '') + ' ' + String(text || '');
  const rules = [
    ['incidents', /(unfall|polizei|feuerwehr|notfall|verletzt|getötet|mord|einbruch|brand|kriminal|festnahme|gerettet|überfall|lawin|alpin|vergiftet|raub|sperre)/i],
    ['immigration', /(migration|einwander|aufenthalt|asyl|visum|staatsbürger|niederlassung|abschieb|integration|rot-weiß-rot|fremdenrecht)/i],
    ['education', /\b(schule|schulen|schüler|schuljahr|schulklasse|schulpflicht|hochschule|volksschule|mittelschule|hauptschule|gesamtschule|universität|universitäten|universit|bildung|studier|lehre|kindergarten|matura|pisa|fachhochschule)\b/i],
    ['services', /(sozialhilfe|ams\b|pflege|förderung|förder|versicherung|pension|wohnbeihilfe|familienbeihilfe|mindestsicherung|sozialversicherung|kassenarzt)/i],
    ['social', /(gesellschaft|sozial|wohnen|miete|teuerung|inflation|armut|bevölkerung|arbeitslos|gleichberechtigung|familie)/i],
    ['breaking', /(eilmeldung|großeinsatz|wetterwarnung|unwetter|lawinengefahr|katastrophe)/i]
  ];
  for (const [category, pattern] of rules) if (pattern.test(hay)) return category;
  return 'top';
}

const NEWS_PERSIAN_RE = /[\u0600-\u06FF]/;

async function newsFetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; OtrishNeshinNewsBot/1.0; +https://otrish-iran.ir)' }
    });
    if (!response.ok) throw new Error('http_' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/* گوگل‌نیوز نام رسانه را به تیتر می‌چسباند؛ قبل از ترجمه پاک می‌شود. */
function newsPublisherOf(title) {
  const match = String(title || '').match(/\s+[-–—]\s+([^\s][^\-–—]{1,40})$/);
  return match ? match[1].trim() : '';
}

function newsCleanSourceTitle(title) {
  let value = String(title || '').trim();
  for (let i = 0; i < 3; i += 1) {
    const next = value.replace(/\s+[-–—]\s+[^\s][^\-–—]{1,40}$/, '').trim();
    if (next === value || !next) break;
    value = next;
  }
  return value;
}

function newsCleanSourceDescription(description, title) {
  let text = newsPlainText(String(description || '')).trim();
  const base = newsCleanSourceTitle(title);
  if (base && text.toLowerCase().indexOf(base.toLowerCase()) === 0) text = text.slice(base.length);
  text = text.replace(/^[\s\-–—:|،]+/, '');
  const publisher = newsPublisherOf(title);
  if (publisher && text.toLowerCase().indexOf(publisher.toLowerCase()) === 0) {
    text = text.slice(publisher.length).replace(/^[\s\-–—:|،]+/, '');
  }
  return text.replace(/\s+/g, ' ').trim();
}

/* ترجمهٔ آلمانی به فارسی: هر دسته ۸ متن در یک درخواست گوگل، سپس میانبر MyMemory. */
async function newsTranslateBatch(texts) {
  const result = new Array(texts.length).fill('');
  const pending = [];
  texts.forEach((text, index) => {
    const value = String(text || '').trim();
    if (!value) return;
    if (NEWS_PERSIAN_RE.test(value)) { result[index] = value; return; }
    pending.push({ index: index, value: value.slice(0, 900) });
  });
  for (let start = 0; start < pending.length; start += 8) {
    const chunk = pending.slice(start, start + 8);
    try {
      const params = new URLSearchParams({ client: 'dict-chrome-ex', sl: 'de', tl: 'fa' });
      chunk.forEach((entry) => params.append('q', entry.value));
      const data = await newsFetchJsonWithTimeout('https://clients5.google.com/translate_a/t?' + params.toString(), 15000);
      const list = Array.isArray(data)
        ? data.map((value) => (Array.isArray(value) ? value.join(' ') : String(value || '')))
        : [];
      if (list.length === chunk.length) {
        chunk.forEach((entry, position) => { result[entry.index] = String(list[position] || '').trim(); });
      }
    } catch (error) { /* ادامه با میانبر دوم */ }
  }
  for (const entry of pending) {
    if (NEWS_PERSIAN_RE.test(result[entry.index])) continue;
    try {
      const data = await newsFetchJsonWithTimeout(
        'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(entry.value.slice(0, 450)) + '&langpair=de|fa',
        12000
      );
      const text = data && data.responseData && data.responseData.translatedText;
      if (text && NEWS_PERSIAN_RE.test(String(text))) result[entry.index] = String(text).trim();
    } catch (error) { /* بدون ترجمه می‌ماند */ }
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  return result;
}

/* پاک‌سازی خروجی ترجمه: تگ و لینک باقی‌مانده و فاصله‌های اضافی حذف می‌شود. */
function newsCleanTranslated(value, maxLength) {
  const text = newsDecodeEntities(String(value || ''))
    .replace(/<[^>]*>?/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleanStr(text, maxLength);
}

/* متن نهایی خبر فارسی + لینک منبع و عنوان اصلی. */
function newsPersianBody(faTitle, faExcerpt, link, sourceLabel, originalTitle) {
  const parts = ['<p>' + newsEsc(faExcerpt || faTitle) + '</p>'];
  if (link) {
    parts.push('<p><a href="' + newsEsc(link) + '" rel="nofollow noopener" target="_blank">منبع اصلی خبر' +
      (sourceLabel ? ' در ' + newsEsc(sourceLabel) : '') + '</a></p>');
  }
  if (originalTitle) {
    parts.push('<p dir="ltr" style="opacity:.55;font-size:12px">Original: ' + newsEsc(originalTitle) + '</p>');
  }
  return parts.join('');
}

/* هر خبر باید یک گزارش کامل باشد، نه یک خلاصهٔ دو خطی: بدنه دست‌کم ۵۰۰ کلمه
   با لید، جزئیات، «چرا مهم است» و اثر خبر بر زندگی ایرانیان مقیم اتریش. */
const NEWS_MIN_WORDS = 500;
const NEWS_MIN_PUBLISH_WORDS = 480;
/* مرحلهٔ گسترش: اگر مدل متن کوتاه‌تری نوشت، همان بدنه با همان اطلاعات
   (بدون افزودن خبر، عدد یا نام تازه) به طول کامل می‌رسد. */
const NEWS_EXPAND_SYSTEM = [
  'تو ویراستار بخش «اخبار» وب‌سایت «اتریش‌نشین» هستی.',
  'بدنهٔ خبری زیر را به یک گزارش فارسی گسترش بده: دقیقاً ۸ پاراگراف و هر پاراگراف ۹۰ تا ۱۱۰ کلمه.',
  'قاعدهٔ سخت: هیچ خبر، عدد، آمار، تاریخ، نام یا ادعای تازه‌ای اضافه نکن؛ فقط جمله‌های موجود را باز کن، زمینهٔ عمومی و تعریف نهادها را توضیح بده و اثر خبر بر زندگی روزمره را شرح بده.',
  'ساختار: لید، جزئیات، «چرا این خبر مهم است»، «این خبر برای ایرانیان مقیم اتریش چه معنایی دارد»، جمع‌بندی. HTML ساده با <p> و حداکثر سه <h2>.',
  'خروجی فقط JSON با کلید body.'
].join(' ');
const NEWS_TRANSLATE_SYSTEM = [
  'تو خبرنگار و ویراستار ارشد بخش «اخبار» وب‌سایت «اتریش‌نشین» هستی که برای ایرانیان ساکن اتریش مطلب می‌نویسد.',
  'خبر آلمانی را به فارسی روان و خبری برگردان و آن را به یک گزارش کامل تبدیل کن: دقیقاً ۷ پاراگراف و هر پاراگراف ۹۰ تا ۱۱۰ کلمه.',
  'قاعدهٔ سخت: هیچ خبر، عدد، آمار، نام یا ادعای تازه‌ای که در متن منبع نیست نساز. بسط دادن متن فقط با توضیح زمینه‌ای عمومی، تعریف کوتاه نهادها و توضیح این‌که خبر چه اثری بر زندگی روزمره دارد مجاز است.',
  'ساختار بدنه (HTML ساده): یک پاراگراف لید که به «چه شد، کجا، چه زمانی» پاسخ می‌دهد؛ سپس ۴ تا ۶ پاراگراف جزئیات خبر؛ سپس یک پاراگراف «چرا این خبر مهم است»؛ سپس یک پاراگراف «این خبر برای ایرانیان مقیم اتریش چه معنایی دارد»؛ و در پایان یک پاراگراف کوتاه جمع‌بندی. حداکثر سه تیتر کوتاه <h2> مجاز است.',
  'نام شهرها و نهادها را درست فارسی کن (مثلاً Wien = وین، Niederösterreich = نیدراسترایش، ÖGK = بیمهٔ درمانی ÖGK) و عددها، تاریخ‌ها و مقام‌ها را دقیق نگه دار.',
  'خروجی فقط JSON با کلیدهای title, excerpt, body, imagePrompt باشد.',
  'title: تیتر کوتاه خبری (حداکثر ۹۰ نویسه). excerpt: یک جملهٔ خلاصه. body: بدنهٔ کامل با تگ‌های <p>: دقیقاً ۷ پاراگراف و هر پاراگراف ۹۰ تا ۱۱۰ کلمه.',
  'imagePrompt: فقط ۳ تا ۶ کلمهٔ کلیدی انگلیسی (نه جمله) برای پیدا کردن عکس واقعی و امروزی مرتبط با همین خبر؛ مثلاً "bus inspection Austria".'
].join(' ');

async function newsMapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = new Array(Math.max(1, Math.min(limit, items.length))).fill(0).map(async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

/* شمارش کلمهٔ بدنهٔ HTML خبر؛ برای سنجش طول خبر پیش از انتشار. */
function newsHtmlWords(value) {
  return newsPlainText(String(value || '')).trim().split(/\s+/).filter(Boolean).length;
}

/* بازنویسی فارسی با مدل هوش مصنوعی. اگر بدنه کوتاه‌تر از حد لازم باشد،
   یک بار دیگر با تأکید بر طول کامل درخواست می‌شود و بلندترین متن می‌ماند. */
async function newsAiPersian(config, item) {
  const brief = 'موضوع: ' + (NEWS_CATEGORY_LABELS[item.category] || 'اخبار اتریش') +
    '\nتیتر آلمانی: ' + (item.cleanTitle || item.title) +
    '\nخلاصه آلمانی: ' + (item.cleanDescription || item.description || '—') +
    '\nمتن کامل خبر (اگر موجود است):\n' + (item.text || '—');
  let best = null;
  let lastError = null;
  for (let attempt = 1; attempt <= 1; attempt += 1) {
    const extra = attempt === 1 ? '' :
      '\n\nمتن قبلی کوتاه بود. این بار گزارش کامل بنویس: پاراگراف لید + چهار تا شش پاراگراف جزئیات + «چرا مهم است» + اثر بر ایرانیان مقیم اتریش + جمع‌بندی؛ دست‌کم ۵۰۰ کلمه.';
    try {
      const raw = await newsAiComplete(config, NEWS_TRANSLATE_SYSTEM, brief + extra, { maxTokens: 5200, temperature: 0.25, thinking: { type: 'disabled' } });
      let data = {};
      const start = raw.indexOf('{');
      const end = raw.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try { data = JSON.parse(raw.slice(start, end + 1)); } catch (error) { data = {}; }
      }
      const title = newsCleanTranslated(data.title || '', 300);
      if (!title || !NEWS_PERSIAN_RE.test(title)) throw new Error('ai_not_persian');
      const excerpt = newsCleanTranslated(data.excerpt || '', 600);
      const body = data.body ? newsSafeContent(newsDecodeEntities(String(data.body))) : '';
      const candidate = {
        title: title,
        excerpt: excerpt,
        body: body,
        words: newsHtmlWords(body),
        imagePrompt: cleanStr(data.imagePrompt, 400),
        engine: 'ai'
      };
      if (!best || candidate.words > best.words) best = candidate;
      if (candidate.words >= NEWS_MIN_WORDS) break;
    } catch (error) {
      lastError = error;
      /* خطای موقت سرویس مدل (۴۲۹/۵۰۲) با کمی صبر دوباره امتحان می‌شود. */
      if (/ai_(429|502|503)/.test(String(error && error.message))) {
        await new Promise((resolve) => setTimeout(resolve, 15000));
      }
    }
  }
  if (!best) throw (lastError || new Error('ai_failed'));
  /* اگر متن کوتاه ماند، تا دو بار دیگر گسترش داده می‌شود تا به طول لازم برسد. */
  let expandTries = 0;
  while (best.words < NEWS_MIN_WORDS && best.body && expandTries < 0) {
    expandTries += 1;
    try {
      const raw = await newsAiComplete(
        config,
        NEWS_EXPAND_SYSTEM,
        'بدنهٔ فعلی خبر (همین گزارش را بلندتر کن و بخش‌های تازه اضافه کن):\n' + best.body,
        { maxTokens: 5200, temperature: 0.3, thinking: { type: 'disabled' } }
      );
      const start = raw.indexOf('{');
      const end = raw.lastIndexOf('}');
      const data = start >= 0 && end > start ? JSON.parse(raw.slice(start, end + 1)) : {};
      const expanded = data.body ? newsSafeContent(newsDecodeEntities(String(data.body))) : '';
      const words = newsHtmlWords(expanded);
      if (words > best.words) { best.body = expanded; best.words = words; }
      else break;
    } catch (error) { break; }
  }
  return best;
}

/* عکس‌های خبری موضوعی که برای خود سایت ساخته شده‌اند (کتابخانهٔ عکس سایت). */
const NEWS_CATEGORY_COVERS = {
  breaking: 'police-austria',
  incidents: 'police-austria',
  social: 'vienna-housing',
  services: 'vienna-office',
  immigration: 'vienna-office',
  education: 'students-campus',
  economy: 'austria-finance',
  'iran-austria': 'austria-parliament',
  top: 'vienna-skyline'
};

function newsComposeContent(item, link, sourceLabel, originalTitle) {
  const parts = [item.body || ('<p>' + newsEsc(item.excerpt || item.title) + '</p>')];
  if (link) {
    parts.push('<p><a href="' + newsEsc(link) + '" rel="nofollow noopener" target="_blank">منبع اصلی خبر' +
      (sourceLabel ? ' در ' + newsEsc(sourceLabel) : '') + '</a></p>');
  }
  if (originalTitle) {
    parts.push('<p dir="ltr" style="opacity:.55;font-size:12px">Original: ' + newsEsc(originalTitle) + '</p>');
  }
  if (item.coverCredit) {
    parts.push('<p style="font-size:11.5px;opacity:.6">عکس: ' + newsEsc(item.coverCredit) + '</p>');
  }
  return parts.join('');
}

/* هر خبر: بازنویسی فارسی (مدل، و در صورت خطا ترجمهٔ گوگل) + عکس اختصاصی. */
async function newsBuildPersianItem(candidate) {
  candidate.cleanTitle = candidate.cleanTitle || newsCleanSourceTitle(candidate.title);
  candidate.cleanDescription = candidate.cleanDescription || newsCleanSourceDescription(candidate.description, candidate.title);
  const config = await newsAiConfig();
  let item = null;
  if (config.apiKey) {
    /* متن کامل خبر از سایت منبع خوانده می‌شود تا بازنویسی فارسی فقط به یک جملهٔ کوتاه محدود نباشد. */
    if (!candidate.text && candidate.link) {
      try {
        const page = await newsFetchText(candidate.link, 15000);
        const extracted = newsExtractArticle(page.text);
        /* متن کامل‌تر منبع، تا گزارش فارسی به یک جملهٔ کوتاه محدود نشود. */
        candidate.text = cleanStr(extracted.text, 9000);
      } catch (error) { candidate.text = ''; }
    }
    try { item = await newsAiPersian(config, candidate); } catch (error) { item = null; }
  }
  if (!item) {
    const translated = await newsTranslateBatch([
      candidate.cleanTitle || candidate.title,
      candidate.cleanDescription || candidate.cleanTitle || candidate.title
    ]);
    const title = newsCleanTranslated(translated[0] || '', 300);
    if (!title || !NEWS_PERSIAN_RE.test(title)) return null;
    let excerpt = newsCleanTranslated(translated[1] || '', 600);
    if (excerpt.indexOf(title) === 0) excerpt = excerpt.slice(title.length).replace(/^[\s\-–—:|،]+/, '').trim();
    if (excerpt === title) excerpt = '';
    item = { title: title, excerpt: excerpt, body: '', words: 0, imagePrompt: '', engine: 'google' };
  }
  /* عکس شاخص از کتابخانهٔ عكس خود سایت و بر اساس موضوع خبر انتخاب می‌شود. */
  item.cover = '';
  item.coverCredit = '';
  return item;
}

async function newsAutoCollect() {
  if (NEWS_AUTO_STATE.running) return NEWS_AUTO_STATE;
  NEWS_AUTO_STATE.running = true;
  const started = Date.now();
  const collected = [];
  const perSource = [];
  await Promise.all(NEWS_AUTO_SOURCES.map(async (source) => {
    try {
      const fetched = await newsFetchText(source.url, source.timeoutMs);
      const items = newsParseFeed(fetched.text, 8);
      perSource.push({ id: source.id, label: source.label, count: items.length, failed: false });
      for (const item of items) collected.push({ item: item, source: source });
    } catch (error) {
      perSource.push({
        id: source.id,
        label: source.label,
        count: 0,
        failed: true,
        error: String(error && error.message || 'error').slice(0, 80)
      });
    }
  }));
  collected.sort((a, b) => (Date.parse(b.item.date || '') || 0) - (Date.parse(a.item.date || '') || 0));
  let existing = [];
  try { existing = await db.listNewsArticles({ limit: 500 }); } catch (error) { existing = []; }
  const seenTitles = new Set(existing.map((row) => newsTitleKey(row.title)).filter(Boolean));
  const seenLinks = new Set(existing.map((row) => String(row.source_url || '').trim()).filter(Boolean));
  const seenTokens = existing.slice(0, 300).map((row) => newsTokenSet(row.title));
  const oldest = Date.now() - NEWS_AUTO.maxAgeMs;
  const chosen = [];
  for (const entry of collected) {
    if (chosen.length >= NEWS_AUTO.perRun) break;
    const title = cleanStr(entry.item.title, 300);
    const link = cleanStr(entry.item.link, 800);
    if (!title || !link) continue;
    const publishedAt = newsAutoDate(entry.item.date);
    if (Date.parse(publishedAt) < oldest) continue;
    const titleKey = newsTitleKey(title);
    if ((titleKey && seenTitles.has(titleKey)) || seenLinks.has(link)) continue;
    if (!newsIsAustria(title, entry.item.description || '')) continue;
    const tokens = newsTokenSet(title);
    if (newsTooSimilar(tokens, seenTokens)) continue;
    if (titleKey) seenTitles.add(titleKey);
    seenTokens.push(tokens);
    seenLinks.add(link);
    const description = cleanStr(newsPlainText(entry.item.description || ''), 600);
    /* اول موضوع از متن حدس زده می‌شود؛ اگر نشد، دستهٔ همان منبع (پرس‌وجوی گوگل) به کار می‌رود.
       خبرهای عمومی که به هیچ‌کدام از موضوع‌های خواسته‌شده نمی‌خورند (ورزش، جهان) رد می‌شوند. */
    const guessed = newsGuessCategory(title, description);
    const category = guessed === 'top' ? entry.source.category : guessed;
    if (!category || category === 'top') continue;
    chosen.push({ entry: entry, title: title, description: description, link: link, category: category, publishedAt: publishedAt });
  }
  /* همهٔ خبرها پیش از ذخیره فارسی می‌شوند (مدل هوش مصنوعی) و عکس اختصاصی می‌گیرند. */
  let added = 0;
  let translated = 0;
  let illustrated = 0;
  if (chosen.length) {
    const prepared = await newsMapLimit(chosen, 2, async (candidate) => {
      const item = await newsBuildPersianItem(candidate).catch(() => null);
      return item ? { candidate: candidate, item: item } : null;
    });
    for (const entry of prepared) {
      if (!entry) continue;
      const candidate = entry.candidate;
      const item = entry.item;
      translated += 1;
      if (item.cover) illustrated += 1;
      const now = Date.now();
      /* خبر کامل (۵۰۰ کلمه به بالا) بی‌درنگ روی صفحهٔ اخبار منتشر می‌شود؛
         خبر کوتاه یا ترجمهٔ بدون بدنه فقط پیش‌نویس می‌ماند تا کوتاه منتشر نشود. */
      const words = Number(item.words || 0);
      const status = words >= NEWS_MIN_PUBLISH_WORDS ? 'published' : 'draft';
      try {
        const inserted = await db.insertNewsArticle({
          slug: ((newsSlugify(item.title) || 'news').slice(0, 90)) + '-' + newsAutoId(candidate.link),
          title: item.title,
          excerpt: item.excerpt || item.title,
          content: newsComposeContent(item, candidate.link, candidate.entry.source.label, candidate.cleanTitle || candidate.title),
          category: candidate.category,
          category_label: NEWS_CATEGORY_LABELS[candidate.category] || 'اخبار اتریش',
          cover: item.cover || '',
          source_name: candidate.entry.source.label,
          source_url: candidate.link,
          published_at: candidate.publishedAt,
          status: status,
          origin: 'auto',
          views: 0,
          edited: 0,
          created_at: now,
          updated_at: now
        });
        if (inserted && (inserted.changes === undefined || Number(inserted.changes) > 0)) added += 1;
      } catch (error) { /* خبر تکراری یا اسلاگ تکراری؛ رد می‌شود */ }
    }
  }
  if (added) newsClearCaches();
  NEWS_AUTO_STATE.running = false;
  NEWS_AUTO_STATE.lastRun = Date.now();
  NEWS_AUTO_STATE.duration = Date.now() - started;
  NEWS_AUTO_STATE.added = added;
  NEWS_AUTO_STATE.translated = translated;
  NEWS_AUTO_STATE.illustrated = illustrated;
  NEWS_AUTO_STATE.skipped = chosen.length - added;
  NEWS_AUTO_STATE.scanned = collected.length;
  NEWS_AUTO_STATE.sources = perSource.length;
  NEWS_AUTO_STATE.failed = perSource.filter((row) => row.failed).length;
  NEWS_AUTO_STATE.items = perSource.sort((a, b) => b.count - a.count);
  return NEWS_AUTO_STATE;
}

/* فارسی‌سازی پیش‌نویس‌هایی که هنوز متن آلمانی دارند. */
async function newsTranslateDrafts(limit) {
  if (NEWS_TRANSLATE_STATE.running) return NEWS_TRANSLATE_STATE;
  NEWS_TRANSLATE_STATE.running = true;
    NEWS_TRANSLATE_STATE.total = 0;
    NEWS_TRANSLATE_STATE.done = 0;
    NEWS_TRANSLATE_STATE.published = 0;
    NEWS_TRANSLATE_STATE.failed = 0;
    NEWS_TRANSLATE_STATE.errors = [];
  try {
    const draftRows = await db.listNewsArticles({ limit: 500, status: 'draft' }).catch(() => []);
    /* خبرهای منتشرشدهٔ قدیمی که متن کوتاه دارند هم در صف ارتقا قرار می‌گیرند
       تا صفحهٔ اخبار کم‌کم همه‌جا گزارش کامل نشان دهد. */
    const publishedRows = await db.listNewsArticles({ limit: 500, status: 'published' }).catch(() => []);
    /* اولویت با خبرهای منتشرشدهٔ کوتاه است تا آرشیو زودتر کامل شود. */
    const rows = publishedRows
      .filter((row) => newsHtmlWords(row.content || '') < NEWS_MIN_PUBLISH_WORDS)
      .concat(draftRows);
    /* عنوان ماشینی‌ترجمه‌شده یا بدنهٔ کوتاه، با گزارش کامل ۵۰۰ کلمه‌ای جایگزین می‌شود. */
    const targets = rows
      .filter((row) => !NEWS_PERSIAN_RE.test(String(row.title || '')) || newsHtmlWords(row.content || '') < NEWS_MIN_PUBLISH_WORDS)
      .slice(0, Math.max(1, Math.min(24, Number(limit || 24))));
    NEWS_TRANSLATE_STATE.total = targets.length;
    /* تک‌تک و با فاصله انجام می‌شود تا سرویس مدل خطای نرخ درخواست ندهد. */
    await newsMapLimit(targets, 1, async (row) => {
      try {
        const item = await newsBuildPersianItem({
          title: row.title,
          description: row.excerpt || '',
          link: row.source_url || '',
          category: row.category || 'top',
          cleanTitle: newsCleanSourceTitle(row.title),
          cleanDescription: newsCleanSourceDescription(row.excerpt || '', row.title)
        });
        if (!item) {
          NEWS_TRANSLATE_STATE.failed += 1;
          return;
        }
        /* اگر مدل در دسترس نبود و فقط ترجمهٔ کوتاه برگشت، خبر منتشرشده
           با متن کوتاه‌تر جایگزین نمی‌شود. */
        if (row.status === 'published' && (!item.body || Number(item.words || 0) < 100)) {
          NEWS_TRANSLATE_STATE.failed += 1;
          return;
        }
        const patch = {
          title: item.title,
          excerpt: item.excerpt || item.title,
          content: newsComposeContent(item, row.source_url, row.source_name, newsCleanSourceTitle(row.title) || row.title),
          updated_at: Date.now()
        };
        if (item.cover) patch.cover = item.cover;
        /* گزارش کامل (۵۰۰ کلمه به بالا) بلافاصله روی صفحهٔ اخبار منتشر می‌شود؛
           ترجمهٔ کوتاه یا بی‌بدنه در حالت پیش‌نویس می‌ماند. */
        const words = Number(item.words || 0);
        /* خبری که از قبل منتشر شده، در صورت کوتاه ماندن هم پنهان نمی‌شود. */
        patch.status = row.status === 'published' || words >= NEWS_MIN_PUBLISH_WORDS ? 'published' : 'draft';
        await db.updateNewsArticle(row.id, patch);
        if (patch.status === 'published') NEWS_TRANSLATE_STATE.published = (NEWS_TRANSLATE_STATE.published || 0) + 1;
        NEWS_TRANSLATE_STATE.done += 1;
      } catch (error) {
        NEWS_TRANSLATE_STATE.failed += 1;
        NEWS_TRANSLATE_STATE.errors = (NEWS_TRANSLATE_STATE.errors || []).slice(-9)
          .concat(String(error && (error.message || error)).slice(0, 90));
      }
      await new Promise((resolve) => setTimeout(resolve, 9000));
    });
    newsClearCaches();
  } catch (error) {
    NEWS_TRANSLATE_STATE.failed += 1;
  }
  NEWS_TRANSLATE_STATE.running = false;
  NEWS_TRANSLATE_STATE.lastRun = Date.now();
  return NEWS_TRANSLATE_STATE;
}

app.get('/api/admin/news/translate', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  json(res, 200, { state: NEWS_TRANSLATE_STATE });
}));

app.post('/api/admin/news/translate/run', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  if (NEWS_TRANSLATE_STATE.running) return json(res, 200, { ok: true, already: true, state: NEWS_TRANSLATE_STATE });
  newsTranslateDrafts((req.body && req.body.limit) || 40).catch(() => { NEWS_TRANSLATE_STATE.running = false; });
  json(res, 200, { ok: true, started: true, state: NEWS_TRANSLATE_STATE });
}));

app.get('/api/admin/news/auto', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  json(res, 200, {
    state: NEWS_AUTO_STATE,
    schedule: { minutes: Math.round(NEWS_AUTO.intervalMs / 60000), perRun: NEWS_AUTO.perRun, maxAgeHours: Math.round(NEWS_AUTO.maxAgeMs / 3600000) },
    sources: NEWS_AUTO_SOURCES.map((source) => ({
      id: source.id,
      label: source.label,
      category: source.category || '',
      categoryLabel: source.category ? (NEWS_CATEGORY_LABELS[source.category] || '') : 'دسته‌بندی خودکار'
    }))
  });
}));

app.post('/api/admin/news/auto/run', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  if (NEWS_AUTO_STATE.running) return json(res, 200, { ok: true, already: true, state: NEWS_AUTO_STATE });
  newsAutoCollect().catch((error) => { NEWS_AUTO_STATE.running = false; console.warn('[news-auto]', error && error.message); });
  json(res, 200, { ok: true, started: true, state: NEWS_AUTO_STATE });
}));

/* بعد از هر گردآوری، چند پیش‌نویس قدیمی هم به گزارش کامل ۵۰۰ کلمه‌ای تبدیل
   و در صورت رسیدن به طول لازم منتشر می‌شوند؛ چرخهٔ خودکار خودش آرشیو را
   به‌تدریج کامل می‌کند و نیازی به دخالت دستی ندارد. */
async function newsAutoCycle() {
  try { await newsAutoCollect(); } catch (error) { NEWS_AUTO_STATE.running = false; }
  try { await newsTranslateDrafts(8); } catch (error) { NEWS_TRANSLATE_STATE.running = false; }
}

/* اولین اجرا کمی بعد از بالا آمدن سرور، سپس هر ۳ ساعت. */
setTimeout(() => { newsAutoCycle().catch(() => {}); }, 35000);
setInterval(() => { newsAutoCycle().catch(() => {}); }, NEWS_AUTO.intervalMs).unref();

/* ارتقای پیوستهٔ آرشیو: هر ۲ دقیقه چند خبر کوتاه/پیش‌نویس به گزارش کامل
   تبدیل می‌شود؛ کاملاً خودکار و بدون نیاز به اجرای دستی. */
setInterval(() => {
  if (!NEWS_TRANSLATE_STATE.running) {
    newsTranslateDrafts(6).catch(() => { NEWS_TRANSLATE_STATE.running = false; });
  }
}, 2 * 60 * 1000).unref();

/* ---------------- فرم ثبت کسب‌وکار در دایرکتوری نیازمندی‌ها ----------------
   هر کسب‌وکاری که از فرم صفحهٔ /needs ارسال شود هم در پنل مدیریت ذخیره می‌شود
   و هم به صندوق otrish.neshin@gmail.com ایمیل می‌شود. */
const NEEDS_ADMIN_EMAIL = String(process.env.OTRISH_CONTACT_EMAIL || 'otrish.neshin@gmail.com').trim();
const NEEDS_WINDOW_MS = 60 * 60 * 1000;
const NEEDS_MAX_PER_WINDOW = 5;
const needsHits = new Map();

function needsRateLimited(ip) {
  const now = Date.now();
  const entry = needsHits.get(ip);
  if (!entry || now - entry.startedAt > NEEDS_WINDOW_MS) {
    needsHits.set(ip, { startedAt: now, count: 1 });
    if (needsHits.size > 5000) needsHits.clear();
    return false;
  }
  entry.count += 1;
  return entry.count > NEEDS_MAX_PER_WINDOW;
}

function needsEmailContent(lead) {
  const date = new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran'
  }).format(new Date(lead.created_at));
  const rows = [
    ['نام کسب‌وکار', lead.business],
    ['دسته', lead.category || '—'],
    ['شهر / منطقه', lead.city || '—'],
    ['نشانی', lead.address || '—'],
    ['تلفن', lead.phone || '—'],
    ['وب‌سایت', lead.website || '—'],
    ['ایمیل', lead.email || '—'],
    ['توضیح', lead.message || '—'],
    ['کد پیگیری', lead.code],
    ['زمان ثبت', date],
    ['صفحه', 'https://otrish-iran.ir/needs/']
  ];
  const subject = `[اتریش‌نشین] کسب‌وکار جدید در نیازمندی‌ها — ${lead.business}`.slice(0, 170);
  const text = rows.map(([key, value]) => `${key}: ${value}`).join('\n');
  const htmlRows = rows.map(([key, value]) => `<tr><td style="padding:8px 10px;border-bottom:1px solid #eee7dc;color:#5d6b70;font-size:12px;white-space:nowrap;vertical-align:top">${afterArrivalEsc(key)}</td><td style="padding:8px 10px;border-bottom:1px solid #eee7dc;color:#0b2933;font-size:13px;font-weight:700;line-height:1.9">${afterArrivalEsc(value)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body style="margin:0;padding:24px 12px;background:#f7f4ee;font-family:Tahoma,'Segoe UI',sans-serif;direction:rtl"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fffdf9;border:1px solid #e3ddd3;border-radius:16px;overflow:hidden"><tr><td style="background:#0b2933;color:#fff;padding:18px 22px;font-size:17px;font-weight:bold">ثبت کسب‌وکار در دایرکتوری نیازمندی‌ها</td></tr><tr><td style="padding:14px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${htmlRows}</table></td></tr><tr><td style="background:#f7f4ee;color:#5d6b70;padding:12px 22px;font-size:11px">این درخواست از فرم صفحهٔ needs در سایت otrish-iran.ir ثبت شده است.</td></tr></table></body></html>`;
  return { subject, text, html };
}

/* ایمیل تأییدیهٔ ثبت کسب‌وکار به خود متقاضی — تا حتی بدون سر زدن به
   پنل هم بداند درخواستش رسیده است. */
function needsConfirmEmail(lead) {
  const date = new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran'
  }).format(new Date(lead.created_at));
  const body = `
  <p style="margin:0 0 14px">${afterArrivalEsc(lead.business || '')} عزیز، درخواست ثبت کسب‌وکار شما در فهرست نیازمندی‌های اتریش‌نشین رسید.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px;margin:0 0 16px">
    <tr><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px">کد پیگیری</td><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold;direction:ltr;text-align:right">${afterArrivalEsc(lead.code)}</td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px">زمان ثبت</td><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold">${afterArrivalEsc(date)}</td></tr>
  </table>
  <p style="margin:0 0 12px;font-size:12px;color:#718891;line-height:2">کارشناسان ما درخواست را بررسی می‌کنند و اگر موردی لازم بود با شما تماس می‌گیرند. این ایمیل فقط تأیید دریافت است؛ نیازی به پاسخ دادن ندارد.</p>`;
  return {
    subject: `[اتریش‌نشین] ثبت کسب‌وکار شما دریافت شد — ${lead.business || lead.code}`.slice(0, 170),
    html: assessmentEmailShell({ title: 'ثبت کسب‌وکار شما دریافت شد', badge: lead.code, body }),
    text: `درخواست ثبت کسب‌وکار شما با کد ${lead.code} دریافت شد.`
  };
}

async function sendNeedsEmail(lead) {
  const content = needsEmailContent(lead);
  const viaSmtp = await sendOtrishMail({
    to: NEEDS_ADMIN_EMAIL,
    subject: content.subject,
    html: content.html,
    text: content.text,
    replyTo: lead.email || undefined,
    tag: 'needs'
  });
  if (viaSmtp.ok) return { ok: true, via: 'smtp' };
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(NEEDS_ADMIN_EMAIL)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://otrish-iran.ir',
        Referer: 'https://otrish-iran.ir/needs/'
      },
      body: JSON.stringify({
        _subject: content.subject,
        _template: 'table',
        _captcha: 'false',
        business: lead.business,
        category: lead.category || '',
        city: lead.city || '',
        address: lead.address || '',
        phone: lead.phone || '',
        website: lead.website || '',
        email: lead.email || '',
        message: lead.message || '',
        tracking_code: lead.code,
        page: 'https://otrish-iran.ir/needs/'
      }),
      signal: AbortSignal.timeout(9_000)
    });
    const text = await response.text();
    const ok = /"success"\s*:\s*(true|"true")/.test(text);
    console.log(`[needs-mail] formsubmit ${ok ? 'delivered' : 'failed'} (${response.status})`);
    return { ok, via: 'formsubmit' };
  } catch (error) {
    console.warn('[needs-mail] formsubmit failed:', error?.message || error);
    return { ok: false, via: '' };
  }
}

function needsRowToJson(row) {
  return {
    id: Number(row.id),
    code: row.code,
    business: row.business,
    category: row.category || '',
    city: row.city || '',
    address: row.address || '',
    phone: row.phone || '',
    website: row.website || '',
    email: row.email || '',
    message: row.message || '',
    follow: row.follow_state || 'new',
    createdAt: Number(row.created_at)
  };
}

/* ---------------- پیام‌های فرم «ارتباط با ما» ----------------
   فرم صفحهٔ دربارهٔ ما فقط واتساپ یا ایمیل باز می‌کند. متن همین فرم پیش از
   باز شدن واتساپ/ایمیل به پنل مدیریت و به همان شیت گوگل فرم ارزیابی فرستاده
   می‌شود تا هیچ پیامی در فاصلهٔ صفر تا رسیدن به دست مدیر گم نشود. */
const CONTACT_WINDOW_MS = 60 * 60 * 1000;
const CONTACT_MAX_PER_WINDOW = 6;
const contactHits = new Map();

function contactRateLimited(ip) {
  const now = Date.now();
  const entry = contactHits.get(ip);
  if (!entry || now - entry.startedAt > CONTACT_WINDOW_MS) {
    contactHits.set(ip, { startedAt: now, count: 1 });
    if (contactHits.size > 5000) contactHits.clear();
    return false;
  }
  entry.count += 1;
  return entry.count > CONTACT_MAX_PER_WINDOW;
}

function contactStamp(value) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran', day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).format(new Date(Number(value) || Date.now()));
  } catch { return new Date().toISOString(); }
}

function contactRowToJson(row) {
  return {
    code: row.code || '',
    name: row.name || '',
    topic: row.topic || '',
    message: row.message || '',
    source: row.source || '',
    follow: row.follow_state || 'new',
    createdAt: Number(row.created_at || 0)
  };
}

/* پیام «ارتباط با ما» در سند جداگانه و تب خودش درج می‌شود؛ ستون‌های تازه
   خودکار به تب اضافه می‌شوند و ردیف تماس با ردیف‌های فرم ارزیابی قاطی نمی‌شود. */
async function appendContactToSheet(record) {
  const hook = otrishSheetWebhook();
  if (!hook.url) {
    console.log('[contact-sheet] skipped (no OTRISH_SHEETS_WEBHOOK_URL)');
    return { ok: false, reason: 'no_webhook' };
  }
  const headers = [
    'کد پیگیری', 'تاریخ ثبت', 'نام و نام خانوادگی', 'موضوع ارتباط',
    'متن پیام', 'صفحه', 'وضعیت پیگیری'
  ];
  const values = [
    record.code, contactStamp(record.created_at), record.name,
    record.topic, record.message, record.source,
    OTRISH_CONTACT_FOLLOW_LABELS[record.follow_state] || OTRISH_CONTACT_FOLLOW_LABELS.new
  ];
  try {
    const response = await fetch(hook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: hook.secret,
        spreadsheetId: OTRISH_FORMS_SHEET_ID,
        tab: OTRISH_CONTACT_SHEET_TAB,
        headers,
        values
      }),
      signal: AbortSignal.timeout(15_000)
    });
    const text = await response.text();
    let result = {};
    try { result = JSON.parse(text); } catch { result = { error: text.slice(0, 120) }; }
    if (!response.ok || result.success !== true) {
      console.warn(`[contact-sheet] failed: HTTP ${response.status} ${String(result.error || '').slice(0, 120)}`);
      return { ok: false, reason: 'sheet_failed' };
    }
    console.log(`[contact-sheet] row ${result.row || '?'} saved (${record.code})`);
    return { ok: true, row: result.row };
  } catch (error) {
    console.warn('[contact-sheet] failed:', error?.message || error);
    return { ok: false, reason: 'sheet_failed' };
  }
}

/* تغییر وضعیت پیگیری یا حذف پیام در پنل، همان لحظه در شیت گوگل هم اعمال
   می‌شود تا پنل و شیت جدید یکی بمانند. خطای شیت، پاسخ پنل را خراب نمی‌کند
   و فقط در لاگ ثبت می‌شود. */
/* سرویس ایمیل تراکنشی Resend روی HTTPS کار می‌کند، پس پورت بستهٔ SMTP
   مانع آن نمی‌شود. کلید فقط در متغیر محیطی RESEND_API_KEY می‌نشیند. */
const OTRISH_RESEND_FROM = String(process.env.OTRISH_MAIL_FROM || '').trim() || 'اتریش‌نشین <noreply@otrish-iran.ir>';
const OTRISH_REPLY_TO = 'otrish.neshin@gmail.com';

async function sendResendMail({ to, subject, html, text }) {
  const key = String(process.env.RESEND_API_KEY || '').trim();
  if (!key) return { ok: false, reason: 'no_key' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: OTRISH_RESEND_FROM,
        to: [to],
        subject,
        html,
        text,
        reply_to: OTRISH_REPLY_TO
      }),
      signal: AbortSignal.timeout(20_000)
    });
    const raw = await response.text();
    let result = {};
    try { result = JSON.parse(raw); } catch { result = { error: raw.slice(0, 120) }; }
    if (response.ok && result.id) {
      console.log('[receipt-mail] sent via resend');
      return { ok: true, via: 'resend', id: result.id };
    }
    console.warn(`[receipt-mail] resend failed: ${String(result.error || result.message || response.status).slice(0, 160)}`);
  } catch (error) {
    console.warn('[receipt-mail] resend failed:', error?.message || error);
  }
  return { ok: false, reason: 'resend_error' };
}

/* ایمیل تأییدیه از طریق اسکریپت گوگل (MailApp) فرستاده می‌شود، چون هاست
   سایت به پورت‌های SMTP گوگل دسترسی ندارد. اگر اسکریپت جواب نداد، همان
   مسیر SMTP قبلی امتحان می‌شود. */
async function sendReceiptMail({ to, subject, html, text }) {
  const resend = await sendResendMail({ to, subject, html, text });
  if (resend.ok) return resend;
  const hook = otrishSheetWebhook();
  if (hook.url) {
    try {
      const response = await fetch(hook.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ secret: hook.secret, action: 'receipt', to, subject, html, text }),
        signal: AbortSignal.timeout(20_000)
      });
      const raw = await response.text();
      let result = {};
      try { result = JSON.parse(raw); } catch { result = { error: raw.slice(0, 120) }; }
      if (response.ok && result.success === true) return { ok: true, via: 'apps-script' };
      console.warn(`[receipt-mail] apps script failed: ${String(result.error || response.status).slice(0, 120)}`);
    } catch (error) {
      console.warn('[receipt-mail] apps script failed:', error?.message || error);
    }
  }
  return sendOtrishMail({ to, subject, html, text, tag: 'confirmation' });
}

async function updateContactSheet(code, follow) {
  const hook = otrishSheetWebhook();
  if (!hook.url) {
    console.log('[contact-sheet] mark skipped (no OTRISH_SHEETS_WEBHOOK_URL)');
    return { ok: false, reason: 'no_webhook' };
  }
  try {
    const response = await fetch(hook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: hook.secret,
        action: 'mark',
        spreadsheetId: OTRISH_FORMS_SHEET_ID,
        tab: OTRISH_CONTACT_SHEET_TAB,
        code,
        state: OTRISH_CONTACT_FOLLOW_LABELS[follow] || OTRISH_CONTACT_FOLLOW_LABELS.new
      }),
      signal: AbortSignal.timeout(15_000)
    });
    const text = await response.text();
    let result = {};
    try { result = JSON.parse(text); } catch { result = { error: text.slice(0, 120) }; }
    if (!response.ok || result.success !== true) {
      console.warn(`[contact-sheet] mark failed: HTTP ${response.status} ${String(result.error || '').slice(0, 120)}`);
      return { ok: false, reason: 'sheet_failed' };
    }
    console.log(`[contact-sheet] row ${result.row || '?'} marked ${follow} (${code})`);
    return { ok: true, row: result.row };
  } catch (error) {
    console.warn('[contact-sheet] mark failed:', error?.message || error);
    return { ok: false, reason: 'sheet_failed' };
  }
}

async function deleteContactFromSheet(code) {
  const hook = otrishSheetWebhook();
  if (!hook.url) {
    console.log('[contact-sheet] delete skipped (no OTRISH_SHEETS_WEBHOOK_URL)');
    return { ok: false, reason: 'no_webhook' };
  }
  try {
    const response = await fetch(hook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: hook.secret,
        action: 'delete',
        spreadsheetId: OTRISH_FORMS_SHEET_ID,
        tab: OTRISH_CONTACT_SHEET_TAB,
        code
      }),
      signal: AbortSignal.timeout(15_000)
    });
    const text = await response.text();
    let result = {};
    try { result = JSON.parse(text); } catch { result = { error: text.slice(0, 120) }; }
    if (!response.ok || result.success !== true) {
      console.warn(`[contact-sheet] delete failed: HTTP ${response.status} ${String(result.error || '').slice(0, 120)}`);
      return { ok: false, reason: 'sheet_failed' };
    }
    console.log(`[contact-sheet] row ${result.row || '?'} deleted (${code})`);
    return { ok: true, row: result.row };
  } catch (error) {
    console.warn('[contact-sheet] delete failed:', error?.message || error);
    return { ok: false, reason: 'sheet_failed' };
  }
}

/* ایمیل اطلاع‌رسانی پیام تازه — مثل فرم ارزیابی، هر پیام مستقیم به صندوق
   مدیر می‌رود تا برای دیدنش لازم نباشد کسی به پنل سر بزند. اگر SMTP میزبان
   بسته باشد، همان مسیر فرم‌سابمیت استفاده می‌شود. */
function contactEmailContent(record) {
  const rows = [
    ['نام و نام خانوادگی', record.name],
    ['موضوع ارتباط', record.topic || '—'],
    ['متن پیام', record.message || '—'],
    ['کد پیگیری', record.code],
    ['زمان ثبت', contactStamp(record.created_at)],
    ['صفحه', record.source || 'https://otrish-iran.ir/about']
  ];
  const htmlRows = rows.map(([key, value]) => `<tr><td style="padding:9px 10px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px;white-space:nowrap;vertical-align:top">${mailEsc(key)}</td><td style="padding:9px 10px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold;line-height:1.95;white-space:pre-line">${mailEsc(value)}</td></tr>`).join('');
  const body = `
  <p style="margin:0 0 16px">پیام تازه‌ای از فرم «ارتباط با ما» در سایت ثبت شد.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px;margin:0 0 18px">${htmlRows}</table>
  <p style="margin:0 0 18px;font-size:12px;color:#718891;line-height:2">این پیام هم‌زمان در پنل مدیریت و در شیت فرم ارزیابی ثبت شده است. نشانی ایمیل بازدیدکننده در فرم «ارتباط با ما» پرسیده نمی‌شود؛ برای پاسخ، همان راهی را که خودش انتخاب کرده (واتساپ یا ایمیل) به کار ببرید.</p>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr><td align="center" style="background-color:#0b2933;background-image:linear-gradient(135deg,#081e26,#0b2933 55%,#12414f);border-radius:12px">
    <a href="https://otrish-iran.ir/workspace?utm_source=email&utm_medium=email&utm_campaign=contact" style="display:inline-block;padding:12px 26px;color:#ffc45c;font-size:13px;font-weight:bold;text-decoration:none">مشاهده در پنل مدیریت ↗</a>
  </td></tr></table>`;
  const subject = `[اتریش‌نشین] پیام تازهٔ «ارتباط با ما» — ${record.name}${record.topic ? ' · ' + record.topic : ''}`;
  return {
    subject: subject.slice(0, 170),
    html: assessmentEmailShell({ title: 'پیام تازهٔ «ارتباط با ما»', badge: record.code, body }),
    text: rows.map(([key, value]) => `${key}: ${value}`).join('\n')
  };
}

/* تأییدیهٔ دریافت پیام «ارتباط با ما» برای خود بازدیدکننده. */
function contactConfirmEmail(record) {
  const body = `
  <p style="margin:0 0 14px">${afterArrivalEsc(record.name)} عزیز، پیام شما از فرم «ارتباط با ما» دریافت شد.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbfdff;border:1px solid #e1eaf0;border-radius:12px;margin:0 0 16px">
    <tr><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#718891;font-size:12px;white-space:nowrap">کد پیگیری</td><td style="padding:9px 12px;border-bottom:1px solid #eaf2f7;color:#0b2933;font-size:13px;font-weight:bold;direction:ltr;text-align:right">${afterArrivalEsc(record.code)}</td></tr>
    <tr><td style="padding:9px 12px;color:#718891;font-size:12px;white-space:nowrap">موضوع</td><td style="padding:9px 12px;color:#0b2933;font-size:13px;font-weight:bold">${afterArrivalEsc(record.topic || '—')}</td></tr>
  </table>
  <p style="margin:0;font-size:12px;color:#718891;line-height:2">پاسخ کارشناسان ما در اولین فرصت به همین ایمیل یا از راه واتساپ/تلفن فرستاده می‌شود. این ایمیل فقط تأیید دریافت است و نیازی به پاسخ ندارد.</p>`;
  return {
    subject: `[اتریش‌نشین] پیام شما دریافت شد — ${record.code}`.slice(0, 170),
    html: assessmentEmailShell({ title: 'پیام شما دریافت شد', badge: record.code, body }),
    text: `پیام شما با کد ${record.code} دریافت شد.`
  };
}

async function sendContactEmail(record) {
  const content = contactEmailContent(record);
  const viaSmtp = await sendOtrishMail({
    to: OTRISH_ADMIN_EMAIL,
    subject: content.subject,
    html: content.html,
    text: content.text,
    tag: 'contact-message'
  });
  if (viaSmtp.ok) return { ok: true, via: 'smtp' };

  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(OTRISH_ADMIN_EMAIL)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://otrish-iran.ir',
        Referer: 'https://otrish-iran.ir/about'
      },
      body: JSON.stringify({
        _subject: content.subject,
        _template: 'table',
        _captcha: 'false',
        name: record.name,
        topic: record.topic || '',
        message: record.message || '',
        tracking_code: record.code,
        received_at: contactStamp(record.created_at),
        page: 'https://otrish-iran.ir/about'
      }),
      signal: AbortSignal.timeout(9_000)
    });
    const text = await response.text();
    const ok = /"success"\s*:\s*(true|"true")/.test(text);
    console.log(`[contact-mail] formsubmit ${ok ? 'delivered' : 'failed'} (${response.status})`);
    return { ok, via: ok ? 'formsubmit' : '' };
  } catch (error) {
    console.warn('[contact-mail] formsubmit failed:', error?.message || error);
    return { ok: false, via: '' };
  }
}

app.post('/api/contact-message', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  if (cleanStr(body.honeypot, 40)) return json(res, 400, { error: 'spam' });

  const ip = clientIp(req);
  if (contactRateLimited(ip)) return json(res, 429, { error: 'rate_limited' });

  const name = cleanStr(body.name, 120);
  const applicantEmail = cleanStr(body.email, 120);
  const topic = cleanStr(body.topic, 160);
  const message = cleanStr(body.message, 1200);
  if (name.length < 2) return json(res, 400, { error: 'bad_name' });
  if (!message && !topic) return json(res, 400, { error: 'bad_message' });

  const code = 'OT-C-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
  const record = {
    code,
    name,
    topic,
    message,
    source: cleanStr(body.path || req.headers.referer || '/', 200),
    follow_state: 'new',
    created_at: Date.now(),
    ip,
    ua: cleanStr(req.headers['user-agent'] || '', 200)
  };

  let stored = false;
  try {
    await db.insertContactMessage(record);
    stored = true;
  } catch (error) {
    console.error('[contact-message] store failed:', error?.message || error);
  }

  const sheet = await appendContactToSheet(record);
  const mail = await sendContactEmail(record);
  if (applicantEmail && EMAIL_RE.test(applicantEmail)) {
    const confirm = contactConfirmEmail({ ...record, email: applicantEmail });
    sendReceiptMail({
      to: applicantEmail,
      subject: confirm.subject,
      html: confirm.html,
      text: confirm.text
    })
      .then((sent) => console.log('[contact-mail] confirmation:', sent.ok ? (sent.via || 'sent') : 'failed'))
      .catch((error) => console.warn('[contact-mail] confirmation failed:', error?.message || error));
  }
  if (!stored && !sheet.ok && !mail.ok) return json(res, 503, { error: 'submit_failed' });
  return json(res, 201, { ok: true, code, stored, sheet: !!sheet.ok, mail: !!mail.ok });
}));

app.post('/api/needs-listing', wrap(async (req, res) => {
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  if (cleanStr(body.honeypot, 40)) return json(res, 400, { error: 'spam' });

  const ip = clientIp(req);
  if (needsRateLimited(ip)) return json(res, 429, { error: 'rate_limited' });

  const business = cleanStr(body.business, 120);
  const category = cleanStr(body.category, 80);
  const city = cleanStr(body.city, 80);
  const address = cleanStr(body.address, 200);
  const phone = cleanStr(body.phone, 30).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\s\-()]/g, '');
  const message = cleanStr(body.message, 600);
  let website = cleanStr(body.website, 200);
  const email = cleanStr(body.email, 120);

  if (business.length < 2) return json(res, 400, { error: 'bad_business' });
  if (!category) return json(res, 400, { error: 'bad_category' });
  if (!city) return json(res, 400, { error: 'bad_city' });
  if (!/^\+?\d{6,18}$/.test(phone)) return json(res, 400, { error: 'bad_phone' });
  if (website && !/^https?:\/\//i.test(website)) website = 'https://' + website.replace(/^\/+/, '');

  const code = 'ND-' + String(Date.now()).slice(-6);
  const lead = {
    code,
    business,
    category,
    city,
    address,
    phone,
    website,
    email,
    message,
    follow_state: 'new',
    created_at: Date.now(),
    ip,
    ua: cleanStr(req.headers['user-agent'] || '', 200)
  };

  let stored = false;
  try {
    await db.insertNeedsSubmission(lead);
    stored = true;
  } catch (err) {
    if (/unique|duplicate/i.test(String(err && err.message))) return json(res, 409, { error: 'duplicate_code' });
    console.error('[needs-listing] store failed, emailing anyway:', err?.message || err);
  }

  /* حتی اگر پایگاه داده در دسترس نباشد، درخواست با ایمیل به مدیر می‌رسد
     تا هیچ ثبت کاربری گم نشود. */
  const mail = await sendNeedsEmail(lead).catch((error) => {
    console.warn('[needs-mail] failed:', error?.message || error);
    return { ok: false, via: '' };
  });
  console.log('[needs-mail] admin:', stored ? (mail.via || 'failed') : 'stored=false');
  if (lead.email && EMAIL_RE.test(lead.email)) {
    const confirm = needsConfirmEmail(lead);
    sendReceiptMail({
      to: lead.email,
      subject: confirm.subject,
      html: confirm.html,
      text: confirm.text
    })
      .then((sent) => console.log('[needs-mail] confirmation:', sent.ok ? (sent.via || 'sent') : 'failed'))
      .catch((error) => console.warn('[needs-mail] confirmation failed:', error?.message || error));
  }
  if (stored) {
    archiveNeed(lead)
      .then((saved) => console.log('[sheet-archive] need:', saved.ok ? 'saved' : saved.reason))
      .catch((error) => console.warn('[sheet-archive] need failed:', error?.message || error));
  }
  if (stored || mail.ok) return json(res, 201, { ok: true, code, stored });
  json(res, 503, { error: 'submit_failed' });
}));

app.get('/api/admin/needs', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  await syncArchiveToDb(db).catch(() => {});
  const rows = await db.listNeedsSubmissions(1000);
  json(res, 200, { requests: rows.map(needsRowToJson) });
}));

app.patch('/api/admin/needs/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const follow = ['new', 'progress', 'done'].includes(req.body?.follow) ? req.body.follow : '';
  if (!code || !follow) return json(res, 400, { error: 'bad_follow' });
  const result = await db.setNeedsSubmissionState(code, follow);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  markArchived('needs', code, follow).catch(() => {});
  json(res, 200, { ok: true });
}));

app.delete('/api/admin/needs/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const result = await db.deleteNeedsSubmission(code);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  deleteArchived('needs', code).catch(() => {});
  json(res, 200, { ok: true });
}));

/* ---------- پیام‌های فرم «ارتباط با ما» در پنل ---------- */
app.get('/api/admin/contact-messages', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const rows = await db.listContactMessages(1000);
  json(res, 200, { requests: rows.map(contactRowToJson) });
}));

app.patch('/api/admin/contact-messages/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const follow = ['new', 'progress', 'done'].includes(req.body?.follow) ? req.body.follow : '';
  if (!code || !follow) return json(res, 400, { error: 'bad_follow' });
  const result = await db.setContactMessageState(code, follow);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  const sheet = await updateContactSheet(code, follow);
  json(res, 200, { ok: true, sheet: !!sheet.ok });
}));

app.delete('/api/admin/contact-messages/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const result = await db.deleteContactMessage(code);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  const sheet = await deleteContactFromSheet(code);
  json(res, 200, { ok: true, sheet: !!sheet.ok });
}));

/* ---------- پرونده‌های متقاضی پذیرش تحصیلی ---------- */
function admissionApplicantRowToJson(row) {
  let results = [];
  try { results = JSON.parse(row.results || '[]'); } catch (error) { results = []; }
  return {
    code: row.code || '',
    track: ADMISSION_TRACKS.includes(String(row.track || '')) ? row.track : 'study',
    name: row.name || '',
    email: row.email || '',
    phone: row.phone || '',
    level: row.level || '',
    field: row.field || '',
    target: row.target || '',
    gpa: Number(row.gpa || 0),
    de: Number(row.de || 0),
    en: Number(row.en || 0),
    budget: Number(row.budget || 0),
    city: row.city || '',
    utype: row.utype || '',
    results: Array.isArray(results) ? results.slice(0, 40) : [],
    note: row.note || '',
    checklist: (function () {
      try { const c = JSON.parse(row.checklist || '[]'); return Array.isArray(c) ? c.slice(0, 60) : []; } catch (e) { return []; }
    })(),
    check: (function () {
      try { const c = JSON.parse(row.check_json || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; }
    })(),
    finalAt: Number(row.final_at || 0),
    follow: row.follow_state || 'new',
    createdAt: Number(row.created_at || 0)
  };
}

/* ---------- بررسی خودکار هفتگی پرونده‌ها ---------- */
const ADMISSION_WEEK = 7 * 86400000;

function admissionCheckInfo(row) {
  let results = [];
  try { results = JSON.parse(row.results || '[]'); } catch (error) { results = []; }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let nearest = null;
  let overdue = 0;
  let soon = 0;
  results.forEach((r) => {
    const m = String(r && r.deadline || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const days = Math.round((d - today) / 86400000);
    if (days < 0) { overdue += 1; return; }
    if (days <= 45) soon += 1;
    if (nearest === null || days < nearest) nearest = days;
  });
  return { at: Date.now(), nearest, overdue, soon, total: results.length };
}

async function runAdmissionWeeklyCheck(force) {
  const lastRow = await db.getSetting('admission_weekly_check');
  const last = Number(lastRow && lastRow.value || 0);
  if (!force && Date.now() - last < ADMISSION_WEEK) return { skipped: true, last };
  const rows = await db.listAdmissionApplicants(500);
  let checked = 0;
  for (const row of rows) {
    await db.setAdmissionApplicantCheck(row.code, JSON.stringify(admissionCheckInfo(row)));
    checked += 1;
  }
  await db.setSetting('admission_weekly_check', String(Date.now()));
  return { checked, at: Date.now() };
}

/* ---------- ساخت خودکار پروندهٔ پذیرش از فرم ارزیابی تحصیلی ---------- */
let ADMISSION_BANK_CACHE = null;
function admissionBankData() {
  if (ADMISSION_BANK_CACHE !== null) return ADMISSION_BANK_CACHE;
  const candidates = [
    path.join(__dirname, 'otrish-iran.ir', 'main-site', 'assets', 'admission-data.js'),
    path.join(__dirname, 'otrish-iran.ir', 'assets', 'admission-data.js'),
    path.join(__dirname, 'main-site', 'assets', 'admission-data.js')
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const src = fs.readFileSync(file, 'utf8');
      const start = src.indexOf('{');
      const end = src.lastIndexOf('}');
      if (start < 0 || end <= start) continue;
      const data = JSON.parse(src.slice(start, end + 1));
      if (!Array.isArray(data.programs) || !Array.isArray(data.universities)) continue;
      ADMISSION_BANK_CACHE = data;
      console.log('[admission-auto] bank loaded:', data.programs.length, 'programs');
      return data;
    } catch (error) {
      console.warn('[admission-auto] bank load failed:', error.message);
    }
  }
  ADMISSION_BANK_CACHE = false;
  return false;
}

const ADM_FIELD_TERMS = {
  computer: ['کامپیوتر', 'كمپيوتر', 'computer', 'نرم افزار', 'نرم‌افزار', 'فناوری اطلاعات', 'برنامه نویسی', 'برنامه‌نویسی', 'هوش مصنوعی', 'امنیت', 'شبکه', 'داده', 'دیتاساینس', 'data science', 'انفورماتیک', 'it'],
  engineering: ['مهندسی', 'مهندس', 'مکانیک', 'mechanical', 'maschinen', 'machinen', 'civil', 'برق', 'الکترونیک', 'مخابرات', 'مکاترونیک', 'mechatronic', 'ابزار دقیق', 'عمران', 'ساختمان', 'مواد', 'صنایع', 'هوافضا', 'خلبانی', 'aviation', 'معدن', 'انرژی', 'energ', 'biomedical', 'medical engineering', 'فنی'],
  architecture: ['معماری', 'شهرسازی', 'طراحی شهری'],
  economics: ['اقتصاد', 'مدیریت', 'مدیربت', 'مدریت', 'management', 'marketing', 'مارکتینک', 'بازاریابی', 'حسابداری', 'مالی', 'finance', 'mba'],
  business: ['بازرگانی', 'گردشگری', 'توریست', 'هتلداری', 'تجارت', 'کارآفرینی', 'business'],
  law: ['حقوق', 'وکالت', 'قانون', 'law'],
  medicine: ['پزشکی', 'پزشک', 'پرستاری', 'نرسنگی', 'نرسنگ', 'nursing', 'داروسازی', 'فارماکو', 'ایمونو', 'دندان', 'سلامت', 'بهداشت', 'public health', 'تغذیه', 'nutrition', 'علوم ازمایشگاه', 'علوم آزمایشگاه', 'فیزیوتراپی', 'فیزیوتراپ', 'توانبخشی', 'مامایی', 'تربیت بدنی', 'علوم ورزشی'],
  psychology: ['روانشناسی', 'روان‌شناسی', 'روانشناس', 'مشاوره', 'psychology', 'psyc', 'pscy', 'psy', 'سایک'],
  social: ['علوم اجتماعی', 'جامعه شناسی', 'جامعه‌شناسی', 'ارتباطات', 'رسانه', 'روزنامه', 'journalism', 'علوم سیاسی', 'روابط بین الملل'],
  humanities: ['ادبیات', 'تاریخ', 'فلسفه', 'زبان', 'linguistic', 'مترجمی', 'الهیات', 'ادیان', 'دین', 'المانی', 'انسان شناسی', 'باستان'],
  natural: ['فیزیک', 'شیمی', 'ریاضی', 'زیست', 'بیوتکنو', 'بیوانفورماتیک', 'میکروبیو', 'ژنتیک', 'biotech', 'زمین شناسی', 'زمین‌شناسی', 'آمار', 'statistik', 'علوم پایه', 'محیط زیست'],
  art: ['هنر', 'موسیقی', 'گرافیک', 'فشن', 'fashion', 'industrial design', 'طراحی', 'سینما', 'کارگردان', 'تئاتر', 'عکاسی', 'نقاشی', 'مجسمه'],
  teaching: ['تربیت معلم', 'آموزش', 'تعلیم'],
  agriculture: ['کشاورزی', 'منابع طبیعی', 'جنگل', 'دام', 'باغبانی', 'صنایع غذایی']
};
const ADM_LEVEL_MAP = { diploma: 'diploma', vocational: 'diploma', bachelor: 'bachelor', master: 'master', phd: 'phd', none: 'diploma' };
const ADM_DE_MAP = { none: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const ADM_EN_MAP = { none: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, test: 5 };
const ADM_BUDGET_MAP = { 1: 4000, 2: 9000, 3: 20000, 4: 32000 };
const ADM_CITY_MAP = { 'وین': 'Wien', 'گراتس': 'Graz', 'لینتس': 'Linz', 'سالزبورگ': 'Salzburg', 'اینسبروک': 'Innsbruck' };
const ADM_DEGREE_FA = { bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکتری', diploma: 'دیپلوم' };
const ADM_CEFR = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

function admNorm(value) {
  return String(value == null ? '' : value).toLowerCase()
    .replace(/ي/g, 'ی').replace(/ى/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ')
    .replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
}
function admFieldKey(text) {
  const t = admNorm(text);
  if (!t) return '';
  for (const key of Object.keys(ADM_FIELD_TERMS)) {
    if (ADM_FIELD_TERMS[key].some((term) => t.indexOf(admNorm(term)) >= 0)) return key;
  }
  return '';
}
function admTarget(profile) {
  const s = String(profile.studyLevel || '');
  if (/master|ارشد/i.test(s)) return 'master';
  if (/phd|دکتر/i.test(s)) return 'phd';
  if (/bachelor|کارشناسی/i.test(s)) return 'bachelor';
  const level = ADM_LEVEL_MAP[String(profile.education || '')] || 'bachelor';
  if (level === 'master') return 'master';
  if (level === 'phd') return 'phd';
  return 'bachelor';
}
function admProfileValues(profile) {
  const level = ADM_LEVEL_MAP[String(profile.education || '')] || 'bachelor';
  const cityText = admNorm(profile.city).split(' ')[0];
  const gpa = Math.max(0, Math.min(20, Number(String(profile.gpa || '').replace(/[^\d.]/g, '')) || 0));
  return {
    level,
    field: admFieldKey(profile.studyField || profile.job || ''),
    target: admTarget(profile),
    gpa,
    de: ADM_DE_MAP[String(profile.german || 'none')] || 0,
    en: ADM_EN_MAP[String(profile.english || 'none')] || 0,
    budget: ADM_BUDGET_MAP[String(profile.funds || '2')] || 9000,
    city: ADM_CITY_MAP[cityText] || ''
  };
}

function admissionAutoResults(profile) {
  const data = admissionBankData();
  if (!data) return [];
  const P = data.programs, U = data.universities, K = data.keywords || {};
  const v = admProfileValues(profile);
  if (!v.field) return [];
  const terms = K[v.field] || [];
  const myLvl = { diploma: 0, bachelor: 1, master: 2, phd: 3 }[v.level] || 0;
  const needLvl = { bachelor: 0, master: 1, phd: 2, diploma: 0 }[v.target] || 0;
  const out = [];
  P.forEach((p) => {
    if (p[4] !== v.target) return;
    const u = U[p[2]];
    if (!u) return;
    const name = admNorm(p[1]);
    const group = admNorm(p[5] || '');
    const cat = admNorm(p[9] || '');
    let fScore = 0;
    if (terms.some((t) => name.indexOf(admNorm(t)) >= 0)) fScore = 40;
    else if (terms.some((t) => group.indexOf(admNorm(t)) >= 0 || cat.indexOf(admNorm(t)) >= 0)) fScore = 22;
    if (!fScore) return;
    let score = fScore;
    const hard = [];
    if (myLvl < needLvl) hard.push('level'); else score += 20;
    const langs = (p[6] || '').split(',').filter(Boolean).sort().join(',');
    const req = ADM_CEFR[p[12]] || 0;
    let langState = 'unknown';
    if (langs === 'de') {
      if (req && v.de >= req) langState = 'ok';
      else if (req && v.de === req - 1) { langState = 'cond'; hard.push('de'); }
      else if (req) { langState = 'fail'; hard.push('de'); }
      else if (v.de >= 4) langState = 'ok';
      else if (v.de === 3) { langState = 'cond'; hard.push('de'); }
      else { langState = 'fail'; hard.push('de'); }
    } else if (langs === 'en') {
      if (req && v.en >= req) langState = 'ok';
      else if (req && v.en === req - 1) { langState = 'cond'; hard.push('en'); }
      else if (req) { langState = 'fail'; hard.push('en'); }
      else if (v.en >= 4) langState = 'ok';
      else if (v.en === 3) { langState = 'cond'; hard.push('en'); }
      else { langState = 'fail'; hard.push('en'); }
    } else if (langs === 'de,en') {
      const need = req || 4;
      if (v.de >= need || v.en >= need) langState = 'ok';
      else if (v.de === need - 1 || v.en === need - 1) { langState = 'cond'; hard.push('lang'); }
      else { langState = 'fail'; hard.push('lang'); }
    }
    if (langState === 'ok') score += 15; else if (langState === 'cond' || langState === 'unknown') score += 8;
    if (v.gpa >= 16) score += 10; else if (v.gpa >= 14) score += 8; else if (v.gpa >= 12) score += 5; else score += 2;
    const yearly = (p[7] || 0) * 2;
    if (!yearly) score += 6;
    else if (yearly <= v.budget) score += 10;
    else if (yearly <= v.budget * 1.5) score += 5;
    if (v.city && p[3] === v.city) score += 5;
    const status = hard.length ? (langState === 'fail' || myLvl < needLvl ? 'no' : 'cond') : (langState === 'unknown' || p[11] ? 'cond' : 'yes');
    out.push({
      name: p[1], univ: u.name, city: p[3],
      degree: ADM_DEGREE_FA[p[4]] || p[4],
      lang: (p[6] || '').split(',').filter(Boolean).map((c) => (c === 'de' ? 'آلمانی' : c === 'en' ? 'انگلیسی' : c)).join(' / '),
      level: p[12] || '', deadline: p[14] || '', tuition: p[7],
      score: Math.min(100, score), status, url: p[10] || ''
    });
  });
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 20);
}

const ADMISSION_TRACKS = ['study', 'work', 'family', 'finance'];
function admissionFlat(text) {
  return String(text || '')
    .replace(/[\u200c\u200e\u200f]/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, '')
    .toLowerCase();
}
/* مسیر «جست‌وجوی کار» داخل بخش ویزای کاری است، ولی برای فیلتر زیرشاخه جدا شناخته می‌شود. */
const ADMISSION_JOB_SEARCH_RE = /جستو?جو?یکار|کاریابی|jobsearch|jobseeker|job.?seek/;
function admissionIsJobSearch(routeId, routeTitle) {
  return ADMISSION_JOB_SEARCH_RE.test(admissionFlat(routeTitle)) || /job/.test(String(routeId || '').toLowerCase());
}
function admissionTrackForRoute(routeId, routeTitle) {
  const id = String(routeId || '').toLowerCase();
  const title = String(routeTitle || '');
  if (admissionIsJobSearch(routeId, title)) return 'work';
  if (id === 'study' || /تحصیل|دانشگاه/.test(title)) return 'study';
  if (/RWR|کارت قرمز|اقامت کاری|کاری/.test(title) || /work|job/.test(id)) return 'work';
  if (/پیوست|الحاق|خانواده|family/.test(title) || /family/.test(id)) return 'family';
  if (/استارت|خوداشتغالی|استقلال مالی|تمکن|Privatier|startup|GmbH|ثبت شرکت/.test(title) || /finance|startup|business/.test(id)) return 'finance';
  return '';
}

async function autoAdmissionFileFromRequest(input) {
  try {
    const routeId = String(input.routeId || '');
    const routeTitle = String(input.routeTitle || '');
    const track = admissionTrackForRoute(routeId, routeTitle);
    if (!track) return { skipped: 'no_track' };
    const name = cleanStr(input.name, 120);
    if (!name) return { skipped: 'no_name' };
    const email = cleanStr(input.email, 160);
    const phone = cleanStr(input.phone, 40);
    const digits = (v) => String(v || '').replace(/\D/g, '');
    const rows = await db.listAdmissionApplicants(500).catch(() => []);
    const dup = rows.find((r) =>
      (email && r.email && String(r.email).toLowerCase() === email.toLowerCase()) ||
      (digits(phone) && r.phone && digits(r.phone).slice(-9) === digits(phone).slice(-9))
    );
    if (dup) {
      console.log('[admission-auto] skipped duplicate for', input.code, '->', dup.code);
      return { skipped: 'duplicate', code: dup.code };
    }
    const profile = input.profile && typeof input.profile === 'object' ? input.profile : {};
    const v = admProfileValues(profile);
    const results = track === 'study' ? admissionAutoResults(profile) : [];
    const rowCode = 'ADM-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    const note = track === 'study'
      ? '[فرم ' + String(input.code || '').toUpperCase() + '] مسیر تحصیلی · تطبیق خودکار ' +
        (results.length ? results.length + ' رشته' : 'بدون رشتهٔ منطبق') +
        (v.field ? '' : ' · رشتهٔ فرم قابل تشخیص نبود')
      : '[فرم ' + String(input.code || '').toUpperCase() + '] مسیر: ' + (routeTitle || routeId) +
        ' · ثبت خودکار از فرم';
    await db.insertAdmissionApplicant({
      code: rowCode,
      track,
      name,
      email,
      phone,
      level: v.level,
      field: v.field,
      target: track === 'study' ? v.target : '',
      gpa: v.gpa,
      de: v.de,
      en: v.en,
      budget: v.budget,
      city: v.city,
      utype: '',
      results: JSON.stringify(results).slice(0, 120000),
      note: note.slice(0, 2000),
      follow_state: 'new',
      created_at: Date.now(),
      ip: cleanStr(input.ip || '', 60),
      ua: 'auto:assessment'
    });
    console.log('[admission-auto] file created', rowCode, 'for', input.code, 'with', results.length, 'programs');
    return { code: rowCode, results: results.length };
  } catch (error) {
    console.warn('[admission-auto] failed:', error.message);
    return { error: error.message };
  }
}

/* همگام‌سازی خودکار: هر فرم تحصیلی تازه که در «درخواست‌ها» هست و پروندهٔ پذیرش
   ندارد، یک بار خودکار پرونده می‌شود. فرم‌های حذف‌شده دوباره ساخته نمی‌شوند، چون
   کد فرم در فهرست همگام‌شده‌ها می‌ماند. */
const ADMISSION_SYNC_SINCE_KEY = 'admission_sync_since';
const ADMISSION_SYNCED_KEY = 'admission_synced_forms';
const ADMISSION_SWEEP_MS = 30 * 1000;
let admissionSweepAt = 0;
let admissionSweepBusy = false;
let admissionSweepLast = null;

async function settingJson(name, fallback) {
  const row = await db.getSetting(name).catch(() => null);
  try { return row && row.value ? JSON.parse(row.value) : fallback; } catch (err) { return fallback; }
}

async function syncMissingAdmissionFiles({ force = false } = {}) {
  if (admissionSweepBusy) return { skipped: 'busy' };
  if (!force && Date.now() - admissionSweepAt < ADMISSION_SWEEP_MS) return { skipped: 'recent' };
  admissionSweepBusy = true;
  try {
    const sinceRow = await db.getSetting(ADMISSION_SYNC_SINCE_KEY).catch(() => null);
    let since = Number((sinceRow && sinceRow.value) || 0);
    if (!since) {
      /* یک هفته عقب؛ فرم‌هایی که پیش از فعال‌سازی این همگام‌سازی آمده‌اند هم پرونده بگیرند. */
      since = Date.now() - 7 * 24 * 3600 * 1000;
      await db.setSetting(ADMISSION_SYNC_SINCE_KEY, String(since)).catch(() => {});
    }
    const syncedList = await settingJson(ADMISSION_SYNCED_KEY, []);
    const synced = new Set((Array.isArray(syncedList) ? syncedList : []).map((c) => String(c).toUpperCase()));
    const rows = await db.listRequests(2000).catch(() => []);
    const applicants = await db.listAdmissionApplicants(500).catch(() => []);
    const digits = (v) => String(v || '').replace(/\D/g, '').slice(-9);
    const phones = new Set(applicants.map((r) => digits(r.phone)).filter(Boolean));
    const emails = new Set(applicants.map((r) => String(r.email || '').toLowerCase()).filter(Boolean));
    const forms = rows.filter((r) =>
      admissionTrackForRoute(r.route, r.route_title) &&
      Number(r.created_at || 0) >= since
    );
    let created = 0;
    for (const row of forms) {
      const code = String(row.code || '').toUpperCase();
      if (!code || synced.has(code)) continue;
      let profile = {};
      try { profile = row.profile ? JSON.parse(row.profile) : {}; } catch (err) { profile = {}; }
      if (!profile || typeof profile !== 'object') profile = {};
      const email = String(profile.email || '').toLowerCase();
      const phone = digits(row.phone);
      if ((email && emails.has(email)) || (phone && phones.has(phone))) {
        synced.add(code);
        continue;
      }
      const result = await autoAdmissionFileFromRequest({
        name: row.name,
        phone: row.phone,
        email: profile.email || '',
        code,
        routeId: row.route || '',
        routeTitle: row.route_title || '',
        profile
      });
      if (result && result.code) {
        created += 1;
        synced.add(code);
        if (email) emails.add(email);
        if (phone) phones.add(phone);
      }
    }
    if (created || synced.size !== (Array.isArray(syncedList) ? syncedList.length : 0)) {
      await db.setSetting(ADMISSION_SYNCED_KEY, JSON.stringify(Array.from(synced).slice(-1500))).catch(() => {});
    }
    admissionSweepAt = Date.now();
    if (created) console.log('[admission-sync] created', created, 'files from', forms.length, 'forms');
    admissionSweepLast = { ok: true, created, checked: forms.length, since, at: admissionSweepAt };
    return admissionSweepLast;
  } catch (error) {
    console.warn('[admission-sync] failed:', error && error.message);
    admissionSweepLast = { ok: false, error: String((error && error.message) || error).slice(0, 200), at: Date.now() };
    return admissionSweepLast;
  } finally {
    admissionSweepBusy = false;
  }
}

app.get('/api/admin/admission-sync', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const run = req.query.run === '1' ? await syncMissingAdmissionFiles({ force: true }) : null;
  const sinceRow = await db.getSetting(ADMISSION_SYNC_SINCE_KEY).catch(() => null);
  json(res, 200, {
    since: Number((sinceRow && sinceRow.value) || 0),
    last: admissionSweepLast,
    run
  });
}));

app.get('/api/admin/admission-applicants', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  await syncMissingAdmissionFiles().catch(() => {});
  const rows = await db.listAdmissionApplicants(500);
  const lastRow = await db.getSetting('admission_weekly_check');
  json(res, 200, {
    applicants: rows.map(admissionApplicantRowToJson),
    weeklyCheckAt: Number(lastRow && lastRow.value || 0)
  });
}));

const ADM_FILE_VIEW_KEYS = ['path', 'target', 'field', 'follow', 'group', 'sort'];

app.get('/api/admin/admission-file-view', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  const row = await db.getSetting('admission_file_view');
  let view = null;
  try { view = row && row.value ? JSON.parse(row.value) : null; } catch (err) { view = null; }
  json(res, 200, { view: view && typeof view === 'object' ? view : null });
}));

app.put('/api/admin/admission-file-view', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const view = {};
  ADM_FILE_VIEW_KEYS.forEach((k) => { view[k] = cleanStr(body[k] || '', 60); });
  await db.setSetting('admission_file_view', JSON.stringify(view));
  json(res, 200, { ok: true, view });
}));

app.post('/api/admin/admission-applicants/:code/check', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  if (!code) return json(res, 400, { error: 'bad_code' });
  const rows = await db.listAdmissionApplicants(500);
  const row = rows.find((r) => String(r.code || '').toUpperCase() === code);
  if (!row) return json(res, 404, { error: 'not_found' });
  const info = admissionCheckInfo(row);
  await db.setAdmissionApplicantCheck(code, JSON.stringify(info));
  json(res, 200, { ok: true, check: info });
}));

app.post('/api/admin/admission-applicants', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const body = req.body || {};
  const name = cleanStr(body.name, 120);
  if (!name) return json(res, 400, { error: 'bad_name' });
  const results = Array.isArray(body.results) ? body.results.slice(0, 40) : [];
  const resultsJson = JSON.stringify(results).slice(0, 120000);
  const code = 'ADM-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
  const row = {
    code,
    track: ADMISSION_TRACKS.includes(cleanStr(body.track, 20)) ? cleanStr(body.track, 20) : 'study',
    name,
    email: cleanStr(body.email, 160),
    phone: cleanStr(body.phone, 40),
    level: cleanStr(body.level, 20),
    field: cleanStr(body.field, 40),
    target: cleanStr(body.target, 20),
    gpa: Number(body.gpa) || 0,
    de: Number(body.de) || 0,
    en: Number(body.en) || 0,
    budget: Number(body.budget) || 0,
    city: cleanStr(body.city, 120),
    utype: cleanStr(body.utype, 60),
    results: resultsJson,
    note: cleanStr(body.note, 2000),
    follow_state: 'new',
    created_at: (function () {
      const at = Number(body.created_at);
      return Number.isFinite(at) && at > 1420070400000 && at < Date.now() + 86400000 ? at : Date.now();
    })(),
    ip: clientIp(req),
    ua: cleanStr(req.headers['user-agent'], 250)
  };
  await db.insertAdmissionApplicant(row);
  json(res, 201, { ok: true, code });
}));

app.patch('/api/admin/admission-applicants/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  if (!code) return json(res, 400, { error: 'bad_code' });
  const body = req.body || {};
  let changed = false;
  let changes = 0;
  const follow = ['new', 'progress', 'done'].includes(body.follow) ? body.follow : '';
  if (follow) {
    const r = await db.setAdmissionApplicantState(code, follow);
    changes = r.changes;
    changed = true;
  }
  if (Array.isArray(body.checklist)) {
    const ids = body.checklist.filter((x) => typeof x === 'string' && /^c\d{1,2}-\d{1,2}$/.test(x)).slice(0, 80);
    if (body.checklist.length && !ids.length) return json(res, 400, { error: 'bad_checklist' });
    const r = await db.setAdmissionApplicantChecklist(code, JSON.stringify(ids));
    changes = Math.max(changes, r.changes);
    changed = true;
  }
  if (typeof body.final === 'boolean') {
    const r = await db.setAdmissionApplicantFinal(code, body.final ? Date.now() : 0);
    changes = Math.max(changes, r.changes);
    changed = true;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'field')) {
    const fieldKey = cleanStr(body.field, 40);
    const r = await db.setAdmissionApplicantField(code, fieldKey);
    changes = Math.max(changes, r.changes);
    changed = true;
  }
  if (!changed) return json(res, 400, { error: 'bad_patch' });
  if (!changes) return json(res, 404, { error: 'not_found' });
  json(res, 200, { ok: true });
}));

app.delete('/api/admin/admission-applicants/:code', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });
  if (!isSameOrigin(req)) return json(res, 403, { error: 'bad_origin' });
  const code = cleanStr(req.params.code, 80).toUpperCase();
  const result = await db.deleteAdmissionApplicant(code);
  if (!result.changes) return json(res, 404, { error: 'not_found' });
  json(res, 200, { ok: true });
}));

/* ---------- بکاپ کامل پنل: درخواست‌ها + ثبت کسب‌وکارها ---------- */
const BACKUP_FOLLOW = { new: 'جدید', progress: 'در حال پیگیری', done: 'پاسخ داده شد' };

function backupCell(value) {
  const text = String(value == null ? '' : value).replace(/\r?\n|\r/g, ' / ');
  return `"${text.replace(/"/g, '""')}"`;
}

function backupDate(ts) {
  const ms = Number(ts);
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(new Date(ms));
  const get = (type) => (parts.find((part) => part.type === type) || {}).value || '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

app.get('/api/admin/backup.csv', wrap(async (req, res) => {
  if (!(await currentSession(req))) return json(res, 401, { error: 'unauthorized' });

  /* اگر سرور تازه منتشر شده باشد، اول سابقه را از شیت گوگل برمی‌گردانیم. */
  await syncArchiveToDb(db).catch(() => {});

  const requests = await db.listRequests(5000).catch(() => []);
  const needs = await db.listNeedsSubmissions(5000).catch(() => []);
  const lines = [];

  lines.push(['درخواست‌های ارزیابی'].map(backupCell).join(','));
  lines.push(['کد پیگیری', 'تاریخ', 'نام', 'تلفن', 'مسیر', 'وضعیت ارزیابی', 'امتیاز', 'حد نصاب', 'مدارک ناقص', 'وضعیت پیگیری', 'پیام'].map(backupCell).join(','));
  requests.slice().reverse().forEach((row) => {
    lines.push([
      row.code || '',
      backupDate(row.created_at),
      row.name || '',
      row.phone || '',
      row.route_title || row.route || '',
      ASSESS_STATUS_LABELS[row.status] || '',
      row.score == null ? '' : row.score,
      row.need == null ? '' : row.need,
      row.docs_missing == null ? '' : row.docs_missing,
      BACKUP_FOLLOW[row.follow_state] || BACKUP_FOLLOW.new,
      row.message || ''
    ].map(backupCell).join(','));
  });

  lines.push('');
  lines.push(['ثبت کسب‌وکار'].map(backupCell).join(','));
  lines.push(['کد پیگیری', 'تاریخ', 'نام کسب‌وکار', 'دسته‌بندی', 'شهر', 'نشانی', 'تلفن', 'وب‌سایت', 'ایمیل', 'وضعیت پیگیری', 'پیام'].map(backupCell).join(','));
  needs.slice().reverse().forEach((row) => {
    lines.push([
      row.code || '',
      backupDate(row.created_at),
      row.business || '',
      row.category || '',
      row.city || '',
      row.address || '',
      row.phone || '',
      row.website || '',
      row.email || '',
      BACKUP_FOLLOW[row.follow_state] || BACKUP_FOLLOW.new,
      row.message || ''
    ].map(backupCell).join(','));
  });

  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="otrish-panel-backup-${stamp}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send('\ufeff' + lines.join('\r\n') + '\r\n');
}));

/* ---------- خروجی CSV برای IMPORTDATA گوگل‌شیت ---------- */
function otrishCsvCell(value) {
  const text = String(value == null ? '' : value).replace(/\r?\n|\r/g, ' / ');
  return /[",]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

app.get('/assessment/feed.csv', wrap(async (req, res) => {
  /* خروجی این فید نام و تلفن متقاضیان است. کلید از هدر یا query خوانده می‌شود
     و مقایسه ثابت‌زمان است. هدر no-referrer جلوی لو رفتن کلید در Referer را می‌گیرد. */
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  const key = String(process.env.OTRISH_FEED_KEY || '').trim();
  const given = String(req.headers['x-feed-key'] || req.query.key || '').trim();
  if (!key || !given || !safeEqual(sha256(given), sha256(key))) return json(res, 404, { error: 'not_found' });
  let rows = [];
  try {
    rows = await db.listRequests(2000);
  } catch (error) {
    console.warn('[assessment-feed] db failed:', error?.message || error);
  }
  const list = rows.slice().reverse();
  const headers = assessmentSheetRow({ profile: {} }).headers;
  const lines = [headers.map(otrishCsvCell).join(',')];
  for (const row of list) {
    const item = rowToJson(row);
    const profile = item.profile && typeof item.profile === 'object' ? item.profile : {};
    const data = {
      ...item,
      email: profile.email || '',
      birthYear: profile.birthYear || '',
      city: profile.city || '',
      timeline: profile.timeline || '',
      education: profile.education || '',
      german: profile.german || '',
      funds: profile.funds || ''
    };
    lines.push(assessmentSheetRow(data).values.map(otrishCsvCell).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.status(200).send(lines.join('\r\n'));
}));


app.use('/api', (req, res) => json(res, 404, { error: 'not_found' }));

/* ---------------- فایل‌های سایت ---------------- */

const assessmentStatic = express.static(PUBLIC_DIR, {
  extensions: ['html'],
  maxAge: '1h',
  setHeaders(res, filePath) {
    if (/admin\.html$/.test(filePath)) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
});

/* نسخهٔ سبک فرم ارزیابی برای نمایش داخل کارت مقاله (iframe).
   همان فرم و همان اسکریپت است، فقط سربرگ، پابرگ، صفحهٔ شروع و اسکریپت‌های
   آمار برداشته شده‌اند. فرم خودکار شروع می‌شود و ارتفاعش را به صفحهٔ مادر
   می‌فرستد تا کارت بدون نوار اسکرول داخلی باز شود. */
const ASSESSMENT_EMBED_HTML = (() => {
  try {
    let html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    html = html.replace(/<header class="bar">[\s\S]*?<\/header>/, '');
    html = html.replace(/<footer class="foot">[\s\S]*?<\/footer>/, '');
    html = html.replace(/<section id="otrish-related-all"[\s\S]*?<\/section>/, '');
    html = html.replace(/<script[^>]*googletagmanager[^>]*><\/script>/g, '');
    html = html.replace(/<script>\s*window\.dataLayer[\s\S]*?<\/script>/g, '');
    html = html.replace('</head>', '<style>#cover{display:none!important}body{background:#fff;min-height:0!important}'
      + 'main.wrap{max-width:none;padding:0 0 6px}'
      + '.wizard{border:0;box-shadow:none;margin:0;border-radius:0}'
      + '.wizard .wiz__top{border-radius:0}'
      + '.choices--goal{grid-template-columns:repeat(2,minmax(0,1fr))}'
      + '.panel{padding:16px 14px}'
      + '.panel__legend{font-size:16px;margin-bottom:4px}'
      + '.panel__hint{font-size:12px}'
      + '.choice{padding:10px 12px}'
      + '@media(max-width:560px){.choices--goal{grid-template-columns:1fr}.panel{padding:12px 10px}}'
      + '</style></head>');
    html = html.replace('</body>', '<script>(function(){'
      + 'function h(){try{var w=document.getElementById("wizard"),d=document.getElementById("done");'
      + 'var el=(w&&!w.hidden)?w:((d&&!d.hidden)?d:document.querySelector("main"));'
      + 'var r=el.getBoundingClientRect();'
      + 'parent.postMessage({type:"otrish-assess-height",h:Math.ceil(r.bottom+window.scrollY+10)},"*")}catch(e){}}'
      + 'if(window.ResizeObserver)new ResizeObserver(h).observe(document.body);'
      + 'window.addEventListener("load",h);setTimeout(h,250);setTimeout(h,1200);'
      + 'var b=document.getElementById("startBtn");if(b)setTimeout(function(){b.click();h();},40);'
      + '})();</script></body>');
    return html;
  } catch (error) {
    console.warn('[assessment-embed] build failed:', error.message);
    return '';
  }
})();

/* سایت اصلی روی دامنه اصلی؛ سامانه ارزیابی روی زیردامنه */
const MAIN_DIR = path.join(__dirname, DOMAIN_DIRS.otrish, 'main-site');
/* صفحهٔ مدیریت خبر یک‌بار خوانده می‌شود و از حافظه سرو می‌شود. */
const ADMIN_NEWS_PAGE = (() => {
  try { return fs.readFileSync(path.join(MAIN_DIR, 'admin-news.html'), 'utf8'); } catch (error) { return ''; }
})();
const MAIN_HOSTS = new Set([SITE_HOST, WWW_HOST]);

/*
 * فایل‌های Vite در ریشهٔ assets نام هش‌دار دارند و تغییرشان نام را عوض می‌کند؛
 * بنابراین می‌توان با خیال راحت یک‌ساله و immutable کش شد. تصاویر عمومی
 * (visas-austria، showcase-austria، aistudio و ...) نام ثابت دارند و ۳۰ روز
 * با stale-while-revalidate کش می‌شوند. HTML کوتاه و قابل‌اعتبارسنجی می‌ماند
 * تا بعد از هر انتشار، مرورگر فایل‌های هش‌دار جدید را دریافت کند.
 */
const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';
const CACHE_IMAGE = 'public, max-age=2592000, stale-while-revalidate=604800';
const CACHE_HTML = 'no-cache';

/* ---------- شناسهٔ انتشار: با هر انتشار عوض می‌شود ----------
 * release-all.mjs فایل release.json را کنار همین سرور می‌نویسد و ما همان را
 * در هدر X-Release-Id برمی‌گردانیم؛ پس با یک درخواست معلوم می‌شود کدام
 * نسخه روی سرور زنده است و پاسخ از کش قدیمی نیامده. */
const RELEASE = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'release.json'), 'utf8'));
  } catch (error) {
    return { id: 'dev', builtAt: '' };
  }
})();
const RELEASE_ID = String(process.env.RELEASE_ID || RELEASE.id || 'dev');

/* ---------------- HTML delivery cache: precompressed + cached ----------------
 * برای اینکه بعد از هر انتشار صفحه‌های HTML کش‌شده کهنه نمانند، TTL بلند
 * (۶۰۰ تا ۳۶۰۰ ثانیه) جایش را به «TTL کوتاه + اعتبارسنجی» داده است:
 *   max-age=60        → مرورگر حداکثر یک دقیقه نسخهٔ خودش را نگه می‌دارد
 *   must-revalidate   → بعد از آن با ETag می‌پرسد؛ اگر تغییر نکرده، فقط ۳۰۴
 *   s-maxage=600      → کش لبه تا ده دقیقه پاسخ را نگه می‌دارد و بعد از آن
 *                        با stale-while-revalidate تا یک روز نسخهٔ کهنه را
 *                        فوری می‌دهد و در پس‌زمینه تازه می‌کند
 * پس بعد از هر انتشار حداکثر ده دقیقه بعد همه‌جا نسخهٔ تازه دیده می‌شود،
 * ولی بازدیدکننده‌های بعدی همان صفحه پاسخ لبه را می‌گیرند، نه سرور را. */
const HTML_CACHE_CONTROL = 'public, max-age=60, must-revalidate, s-maxage=600, stale-while-revalidate=86400';
/* صفحهٔ /news پویا ساخته می‌شود و حجمش زیاد است؛ کش ۶۰ ثانیه‌ای مرورگر و
   کش بلندتر لبه، تا درخواست تکراری به ساخت دوبارهٔ صفحه نرسد. */
const NEWS_CACHE_CONTROL = 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400';

function makeHtmlEntry(html) {
  const buf = Buffer.from(html, 'utf8');
  return {
    html: buf,
    gzip: zlib.gzipSync(buf, { level: 9 }),
    etag: '"' + crypto.createHash('sha1').update(buf).digest('base64url').slice(0, 22) + '"'
  };
}

/* استایل‌های صفحه یک‌بار خوانده و مستقیم در HTML گذاشته می‌شوند؛ چون هر
   فایل CSS جدا یک درخواست است و تا اولین بایت هاست ~۱٫۵ ثانیه معطل می‌ماند،
   با درون‌خطی‌کردن، رنگ و اندازهٔ تیتر از همان لحظهٔ اول اعمال می‌شود و LCP
   صفحه‌های پیش‌رندرشده جلو می‌افتد. */
/* باندل اصلی برنامه در انتهای body است؛ اگر در head با modulepreload
   اعلام شود، زودتر دانلود و اجرا می‌شود و React (و LCP صفحه‌های
   پیش‌رندرشده) جلو می‌افتد. */
const ENTRY_BUNDLE = (() => {
  try {
    const template = fs.readFileSync(path.join(MAIN_DIR, 'index.html'), 'utf8');
    const match = /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(template)
      || /<script[^>]+src="([^"]+)"[^>]*type="module"/.exec(template);
    return match ? match[1] : '';
  } catch (error) {
    return '';
  }
})();

function applyBundlePreload(html) {
  if (!ENTRY_BUNDLE || html.includes('rel="modulepreload"')) return html;
  return html.replace('</head>', `  <link rel="modulepreload" href="${ENTRY_BUNDLE}" crossorigin>\n  </head>`);
}

/* بخش «جزئیات مقاله» در باندل اصلی نیست و جداگانه دانلود می‌شود. اگر نام آن
   را از قبل در head اعلام کنیم، هم‌زمان با باندل می‌آید و صفحهٔ مقاله به‌جای
   یک قاب اسکلت خالی، سریع‌تر محتوای خودش را نشان می‌دهد. */
const ARTICLE_CHUNK = (() => {
  try {
    if (!ENTRY_BUNDLE) return '';
    const file = path.join(MAIN_DIR, ENTRY_BUNDLE.replace(/^\//, ''));
    const src = fs.readFileSync(file, 'utf8');
    const match = /ArticleDetailPage-[A-Za-z0-9_-]+\.js/.exec(src);
    return match ? '/assets/' + match[0] : '';
  } catch (error) {
    return '';
  }
})();

function applyArticleChunkPreload(html) {
  if (!ARTICLE_CHUNK || html.includes(ARTICLE_CHUNK)) return html;
  return html.replace('</head>', `  <link rel="modulepreload" href="${ARTICLE_CHUNK}" crossorigin>\n  </head>`);
}

const INLINE_STYLES = (() => {
  try {
    const template = fs.readFileSync(path.join(MAIN_DIR, 'index.html'), 'utf8');
    const css = [];
    for (const match of template.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)) {
      const href = /href="([^"]+)"/.exec(match[0]);
      if (!href) return null;
      const rel = href[1].split('?')[0].replace(/^https?:\/\/otrish-iran\.ir/, '');
      /* استایل‌های بیرونی (فونت و…) دست‌نخورده می‌مانند. */
      if (!rel.startsWith('/assets/')) continue;
      css.push(fs.readFileSync(path.join(MAIN_DIR, rel), 'utf8'));
    }
    if (!css.length) return null;
    return css.join('\n');
  } catch (error) {
    console.warn('[inline-css] skipped:', error.message);
    return null;
  }
})();

/* بستهٔ CSS واحد صفحهٔ اصلی؛ نام فایلِ هش‌دار را اسکریپت
   scripts/build-home-css-bundle.mjs می‌سازد تا با هر تغییر CSS، کلید کش عوض شود. */
const HOME_CSS_BUNDLE = (() => {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'assets', 'home-css-bundle.json'), 'utf8'));
    return meta && meta.file ? '/assets/' + meta.file : null;
  } catch (error) {
    return null;
  }
})();

/* متن بستهٔ CSS صفحهٔ اصلی، برای درون‌خطی‌کردن در HTML.
   یک درخواست CSS جدا روی اینترنت کند دو رفت‌وبرگشت (~۲ ثانیه) به مسیر
   حیاتی اضافه می‌کند؛ با درون‌خطی‌کردن، رنگ و چیدمان از همان لحظهٔ HTML
   حاضر است و LCP و Speed Index جلو می‌افتد. */
const HOME_CSS_TEXT = (() => {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'assets', 'home-css-bundle.json'), 'utf8'));
    if (!meta || !meta.file) return null;
    return fs.readFileSync(path.join(MAIN_DIR, 'assets', meta.file), 'utf8');
  } catch (error) {
    console.warn('[inline-home-css] skipped:', error.message);
    return null;
  }
})();

/* همهٔ لینک‌های CSS داخلی را با یک تگ style جایگزین می‌کند. */
function inlineHomeCssBundle(html) {
  if (!HOME_CSS_TEXT) return html;
  let done = false;
  return html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    const href = /href="([^"]+)"/.exec(tag);
    const rel = href ? href[1].split('?')[0] : '';
    if (!rel.startsWith('/assets/')) return tag;
    if (done) return '';
    done = true;
    return `<style>${HOME_CSS_TEXT}</style>`;
  });
}

/* لینک‌های استایل صفحهٔ اصلی را با یک لینک به بستهٔ واحد جایگزین می‌کند. */
function useHomeCssBundle(html) {
  if (!HOME_CSS_BUNDLE) return html;
  let inserted = false;
  return html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    const href = /href="([^"]+)"/.exec(tag);
    const rel = href ? href[1].split('?')[0] : '';
    if (!rel.startsWith('/assets/')) return tag;
    if (inserted) return '';
    inserted = true;
    return `<link rel="stylesheet" href="${HOME_CSS_BUNDLE}">`;
  });
}

/* صفحه‌های ثابت (درباره‌ما، اتریش، راهنماها، پزشکان، ابزارها) هرکدام دو تا
   چهار فایل CSS جدا لینک می‌کنند. هر فایل یک درخواست مسدودکننده است و روی
   اینترنت کند تا یک ثانیه رنگ صفحه را عقب می‌اندازد؛ اینجا متن همان فایل‌های
   داخلی مستقیم در HTML گذاشته می‌شود. فایل‌ها یک‌بار خوانده و در حافظه
   می‌مانند تا هزینهٔ هر درخواست ناچیز باشد. */
const CSS_TEXT_CACHE = new Map();
function cssTextFor(rel) {
  if (CSS_TEXT_CACHE.has(rel)) return CSS_TEXT_CACHE.get(rel);
  let text = null;
  try {
    const clean = rel.split('#')[0].split('?')[0].replace(/^\//, '');
    text = fs.readFileSync(path.join(MAIN_DIR, clean), 'utf8');
  } catch (error) {
    text = null;
  }
  CSS_TEXT_CACHE.set(rel, text);
  return text;
}

function inlinePageCss(html) {
  if (typeof html !== 'string' || html.indexOf('rel="stylesheet"') === -1) return html;
  return html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    /* استایل چاپی که با onload فعال می‌شود نباید فوراً اعمال شود. */
    if (/media="print"/i.test(tag)) return tag;
    const href = /href="([^"]+)"/.exec(tag);
    if (!href) return tag;
    const rel = href[1].replace(/^https?:\/\/otrish-iran\.ir/, '');
    if (!rel.startsWith('/assets/')) return tag;
    const text = cssTextFor(rel);
    if (!text) return tag;
    return `<style>${text}</style>`;
  });
}

/* ---------- پوستهٔ یکپارچهٔ مقاله‌ای اتریش‌نشین (۲۰۲۶-۱۲-۱۸) ----------
   همهٔ صفحه‌های ثابت اتریش‌نشین هدر، نوار خبر، نوار مسیر، فوتر و پوستهٔ
   مقاله‌ای یکسان می‌گیرند تا مثل صفحهٔ مقاله دیده شوند. صفحه‌های اپ
   تک‌صفحه‌ای (index-*.js / otr-splash) دست‌نخورده می‌مانند. */
const UNIFIED_PARTIALS = (() => {
  try {
    const dir = path.join(MAIN_DIR, 'partials');
    return {
      header: fs.readFileSync(path.join(dir, 'unified-header.html'), 'utf8'),
      footer: fs.readFileSync(path.join(dir, 'unified-footer.html'), 'utf8'),
    };
  } catch (error) {
    console.warn('[unified] partials missing:', error.message);
    return { header: '', footer: '' };
  }
})();
const UNIFIED_SKIP_PREFIXES = ['/admin', '/track', '/workspace-admin', '/seo-analyzer', '/site-audit', '/assessment', '/api/', '/news-api', '/de'];
/* نوار خبر، نوار مسیر و فونت‌ها از پیش در HTML صفحه‌های ثابت می‌آیند تا
   بعد از رسم اول صفحه چیزی جابه‌جا نشود (همان کاری که برای /arrival و
   /after-arrival شد). */
const UNIFIED_FONT_BLOCK = "<style id=\"otr-fonts-block\">"
  + "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:400;font-display:block;src:url('/assets/fonts/iranyekan/iranyekan-400.woff2') format('woff2')}"
  + "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:500;font-display:block;src:url('/assets/fonts/iranyekan/iranyekan-400.woff2') format('woff2')}"
  + "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:700;font-display:block;src:url('/assets/fonts/iranyekan/iranyekan-700.woff2') format('woff2')}"
  + "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:800;font-display:block;src:url('/assets/fonts/iranyekan/iranyekan-800.woff2') format('woff2')}"
  + "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:900;font-display:block;src:url('/assets/fonts/iranyekan/iranyekan-800.woff2') format('woff2')}"
  + '</style>';
const UNIFIED_TICKER_CSS = '<style id="otr-ticker-style">'
  + '.otr-ticker{position:relative;z-index:60;display:flex;align-items:stretch;direction:rtl;'
  + 'background:linear-gradient(90deg,#0b2933 0%,#123742 55%,#0b2933 100%);color:#fff;'
  + 'border-bottom:1px solid rgba(255,255,255,.12);height:40px;overflow:hidden;'
  + 'font-family:"Vazirmatn","IRANSans",system-ui,sans-serif;}'
  + '.otr-ticker__label{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:0 14px 0 10px;background:#9e1b22;color:#fff;font-size:11.5px;font-weight:800;white-space:nowrap;}'
  + '.otr-ticker__label svg{width:15px;height:15px;}'
  + '.otr-ticker__label .dot{width:6px;height:6px;border-radius:50%;background:#ffd166;animation:otr-ticker-pulse 1.8s ease-in-out infinite;}'
  + '.otr-ticker__viewport{position:relative;flex:1 1 auto;overflow:hidden;direction:ltr;'
  + 'mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);'
  + '-webkit-mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);}'
  + '.otr-ticker__track{display:flex;align-items:center;height:100%;width:max-content;direction:rtl;'
  + 'animation:otr-ticker-move 75s linear infinite;will-change:transform;}'
  + '.otr-ticker:hover .otr-ticker__track,.otr-ticker:focus-within .otr-ticker__track{animation-play-state:paused;}'
  + '.otr-ticker__group{display:flex;align-items:center;height:100%;}'
  + '.otr-ticker__item{display:inline-flex;align-items:center;gap:6px;height:100%;color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;white-space:nowrap;padding:0 4px;transition:color .15s;}'
  + '.otr-ticker__item:hover{color:#ffd166;}'
  + '.otr-ticker__item svg.cat{width:13px;height:13px;color:#ffd166;flex:0 0 auto;}'
  + '.otr-ticker__cat{font-size:10.5px;font-weight:800;color:#ff9a9f;opacity:.95;}'
  + '.otr-ticker__sep{width:11px;height:11px;color:rgba(255,255,255,.4);flex:0 0 auto;margin:0 8px;}'
  + '.otr-ticker__all{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:0 12px;background:rgba(255,255,255,.08);color:#fff;font-size:11.5px;font-weight:800;text-decoration:none;white-space:nowrap;border-right:1px solid rgba(255,255,255,.14);}'
  + '.otr-ticker__all:hover{background:#9e1b22;}'
  + '.otr-ticker__all svg{width:13px;height:13px;}'
  + '@keyframes otr-ticker-move{from{transform:translateX(-50%)}to{transform:translateX(0)}}'
  + '@keyframes otr-ticker-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.75)}}'
  + '@media (max-width:640px){.otr-ticker{height:36px;}.otr-ticker__label{font-size:10.5px;padding:0 10px 0 8px;gap:4px;}'
  + '.otr-ticker__item{font-size:11.5px;}.otr-ticker__cat{display:none;}.otr-ticker__all{font-size:10.5px;padding:0 9px;}.otr-ticker__all span{display:none;}}'
  + '@media (prefers-reduced-motion:reduce){.otr-ticker__track{animation-duration:220s;}}'
  + '</style>';
const UNIFIED_TICKER_SHELL = '<div class="otr-ticker" role="region" aria-label="آخرین اخبار اتریش">'
  + '<a class="otr-ticker__label" href="/news" aria-label="صفحهٔ اخبار اتریش"><span class="dot" aria-hidden="true"></span>'
  + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h13v14H4z"/><path d="M17 9h3v8a2 2 0 0 1-2 2H6"/><path d="M7 9h7M7 12h7M7 15h4"/></svg>'
  + '<span>اخبار اتریش</span></a>'
  + '<div class="otr-ticker__viewport"><div class="otr-ticker__track">'
  + '<div class="otr-ticker__group"><a class="otr-ticker__item" href="/news"><span>آخرین اخبار اتریش</span></a></div>'
  + '<div class="otr-ticker__group" aria-hidden="true" inert><a class="otr-ticker__item" href="/news"><span>آخرین اخبار اتریش</span></a></div>'
  + '</div></div>'
  + '<a class="otr-ticker__all" href="/news" aria-label="همهٔ اخبار"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg><span>همهٔ اخبار</span></a>'
  + '</div>';
const UNIFIED_SECTIONS = [
  [/^\/service\//, 'خدمات و پرونده‌ها', '/service'],
  [/^\/service$/, 'خدمات و پرونده‌ها', '/service'],
  [/^\/guide/, 'راهنماها', '/guide'],
  [/^\/arrival/, 'پس از ورود به اتریش', '/arrival'],
  [/^\/after-arrival/, 'خدمات پس از ورود', '/after-arrival'],
  [/^\/needs/, 'نیازمندی‌ها', '/needs'],
  [/^\/austria/, 'اتریش', '/austria'],
  [/^\/immigration/, 'مسیرهای اقامت', '/immigration'],
  [/^\/news/, 'اخبار اتریش', '/news'],
  [/^\/podcasts/, 'پادکست‌ها', '/podcasts'],
  [/^\/downloads/, 'دانلودها', '/downloads'],
  [/^\/faq/, 'پرسش‌های متداول', '/faq'],
  [/^\/about/, 'دربارهٔ ما', '/about'],
  [/^\/cost-of-living/, 'هزینهٔ زندگی', '/cost-of-living'],
  [/^\/lawyer/, 'وکیل و مشاور', '/lawyer'],
  [/^\/doctors/, 'پزشکان', '/doctors'],
  [/^\/settlement/, 'استقرار در اتریش', '/settlement'],
  [/^\/turkey/, 'ترکیه', '/turkey']
];
function unifiedSectionCrumb(p) {
  for (const [re, label, href] of UNIFIED_SECTIONS) if (re.test(p)) return { label, href };
  return null;
}
function applyUnifiedDesign(html, pathname) {
  if (typeof html !== 'string' || !html || html.includes('otrish-unified-2026')) return html;
  if (!/<html[\s>]/i.test(html.slice(0, 3000))) return html;
  /* صفحه‌های اپ تک‌صفحه‌ای (خانه، آرشیو/مقاله و مسیرهای ری‌اکتی) */
  if (/assets\/index-(?:20261211hero|20261225homeimgs)\.js/.test(html) || html.includes('otr-splash') || /<div id="root">\s*<\/div>/.test(html)) return html;
  const p = String(pathname || '/');
  if (UNIFIED_SKIP_PREFIXES.some(pre => p === pre || p.startsWith(pre + '/') || p.startsWith(pre + '.'))) return html;
  if (!UNIFIED_PARTIALS.header || !UNIFIED_PARTIALS.footer) return html;
  let out = html;
  /* تگ متای خراب با «/>>» باعث می‌شد مرورگر head را زود ببندد و باقی head
     داخل body بیاید؛ این‌جا تمیز می‌شود. */
  out = out.replace(/ \/>>/g, ' />');

  /* کلاس پوسته روی body */
  out = out.replace(/<body([^>]*)>/i, (m, attrs) => {
    if (/\bclass=(["'])/i.test(attrs)) {
      return m.replace(/class=(["'])([^"']*)\1/i, (cm, q, v) => `class=${q}${v} otr-unified${q}`);
    }
    return `<body class="otr-unified"${attrs}>`;
  });

  /* هدر یکپارچه جای هدر قدیمی */
  if (/<header\b[^>]*>[\s\S]*?<\/header>/i.test(out)) {
    out = out.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i, () => UNIFIED_PARTIALS.header);
  } else {
    out = out.replace(/<body([^>]*)>/i, (m) => m + UNIFIED_PARTIALS.header);
  }

  /* فوتر یکپارچه جای آخرین فوتر قدیمی؛ اگر نبود، پیش از پایان body */
  const footerStart = out.lastIndexOf('<footer');
  if (footerStart !== -1) {
    const footerEnd = out.indexOf('</footer>', footerStart);
    if (footerEnd !== -1) {
      out = out.slice(0, footerStart) + UNIFIED_PARTIALS.footer + out.slice(footerEnd + '</footer>'.length);
    }
  } else {
    out = out.replace(/<\/body>/i, () => UNIFIED_PARTIALS.footer + '</body>');
  }

  /* فایل‌های لازم در head و پایان body */
  /* استایل‌ها مستقیم درون‌خطی می‌آیند تا نه درخواست مسدودکنندهٔ جداگانه بسازند
     و نه در گذر بعدی درون‌خطی‌سازی دو بار در HTML تکرار شوند. */
  const inlineCssTag = (rel) => {
    const text = cssTextFor(rel);
    return text ? `<style>${text}</style>` : `<link rel="stylesheet" href="${rel}">`;
  };
  let headAdd = '';
  /* وزن‌های ۷۰۰ و ۸۰۰ فونت هم پیش‌بارگذاری می‌شوند تا عنوان‌ها بدون فونت
     جایگزین رسم نشوند. */
  if (out.includes('iranyekan-400.woff2') && !out.includes('iranyekan-700.woff2')) {
    headAdd += '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/iranyekan/iranyekan-700.woff2">'
      + '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/iranyekan/iranyekan-800.woff2">';
  }
  if (!out.includes('otrish-fonts-2026.css') && !out.includes('iranyekan-400.woff2')) headAdd += inlineCssTag('/assets/otrish-fonts-2026.css?v=20261224yk');
  if (!out.includes('index-a219feeb.css') && !out.includes('tailwindcss v4')) headAdd += inlineCssTag('/assets/index-a219feeb.css?v=1faebbd8');
  if (!out.includes('otrish-mobile-menu.css') && !out.includes('otr-mmenu')) headAdd += inlineCssTag('/assets/otrish-mobile-menu.css?v=b75cb793');
  headAdd += inlineCssTag('/assets/otrish-unified-2026.css?v=20261218c');
  if (!out.includes('id="otr-fonts-block"') && out.includes('@font-face')) headAdd += UNIFIED_FONT_BLOCK;
  if (!out.includes('id="otr-ticker-style"')) headAdd += UNIFIED_TICKER_CSS;
  /* نوار خبر ثابت با ارتفاع مشخص، بالای صفحه؛ اسکریپت فقط آیتم‌ها را پر می‌کند. */
  if (!out.includes('class="otr-ticker"')) out = out.replace(/<body([^>]*)>/i, (m) => m + '\n' + UNIFIED_TICKER_SHELL);
  /* نوار مسیر و اشتراک‌گذاری از پیش زیر هدر؛ صفحه‌هایی که نوار مسیر چسبان
     خودشان را دارند (مثل /arrival) یا دکمهٔ اشتراک‌گذاری دارند دست نمی‌خورند. */
  if (!out.includes('otr-uni-bar')) {
    const mainStart = out.search(/<main\b/i);
    const mainHtml = mainStart === -1 ? '' : out.slice(mainStart);
    const hasLegacy = /<button\b[^>]*>[\s\S]{0,160}?(?:کپی پیوند|اشتراک‌گذاری)/.test(mainHtml)
      || /class="[^"]*sticky[^"]*top-[^"]*"[\s\S]{0,1600}?صفحه اصلی[\s\S]{0,400}?\//.test(mainHtml);
    const hi = out.indexOf(UNIFIED_PARTIALS.header);
    if (!hasLegacy && hi !== -1) {
      const sec = unifiedSectionCrumb(p);
      const bar = '<div class="otr-uni-bar" dir="rtl"><div class="otr-uni-bar__in"><div class="otr-uni-bar__crumbs"><a class="otr-uni-chip" href="/">صفحه اصلی</a>'
        + (sec ? `<a class="otr-uni-chip" href="${sec.href}">${sec.label}</a>` : '') + '</div><div class="otr-uni-bar__actions"><button type="button" class="otr-uni-chip otr-uni-share"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" x2="15.4" y1="13.5" y2="17.5"/><line x1="15.4" x2="8.6" y1="6.5" y2="10.5"/></svg><span>اشتراک‌گذاری</span></button></div></div></div>';
      const at = hi + UNIFIED_PARTIALS.header.length;
      /* مسیر قدیمی صفحه از همان ابتدا پنهان می‌شود تا وقتی اسکریپت آن را
         علامت می‌زند محتوا بالا نپرد. */
      const addOld = (tag) => (/otr-uni-oldcrumb/.test(tag) ? tag : (/class="/.test(tag) ? tag.replace(/class="([^"]*)"/, 'class="$1 otr-uni-oldcrumb"') : tag.replace(/^<([a-z]+)/i, '<$1 class="otr-uni-oldcrumb"')));
      const rest = out.slice(at)
        .replace(/<nav\b[^>]*aria-label="[^"]*مسیر[^"]*"[^>]*>/g, addOld)
        .replace(/<[a-z]+\b[^>]*class="[^"]*\bat-crumbs\b[^"]*"[^>]*>/g, addOld);
      out = out.slice(0, at) + '\n' + bar + rest;
    }
  }
  let tailAdd = '';
  if (!out.includes('otrish-news-ticker.js')) tailAdd += '<script defer src="/assets/otrish-news-ticker.js?v=ac193ae6"></script>';
  if (!out.includes('otrish-mobile-menu.js')) tailAdd += '<script src="/assets/otrish-mobile-menu.js?v=08619cf3" defer></script>';
  tailAdd += '<script src="/assets/otrish-unified-2026.js?v=20261218c"></script>';
  if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, () => headAdd + '</head>');
  if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, () => tailAdd + '</body>');
  return out;
}

function applyInlineStyles(html) {
  if (!INLINE_STYLES) return html;
  let replaced = false;
  const out = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    const href = /href="([^"]+)"/.exec(tag);
    const rel = href ? href[1].split('?')[0] : '';
    if (!rel.startsWith('/assets/')) return tag;
    if (replaced) return '';
    replaced = true;
    return `<style>${INLINE_STYLES}</style>`;
  });
  return out;
}

function sendHtmlEntry(req, res, entry, cacheControl = HTML_CACHE_CONTROL, extra = {}) {
  /* برچسب‌ها پیش از فشرده‌سازی وارد بدنه می‌شوند؛ بعد از فشرده‌سازی، بدنه
     دودویی است و دست‌کاری متن آن را خراب می‌کند. */
  if (!entry.tagsApplied) {
    entry.tagsApplied = true;
    try {
      let carded = applyOgCard(String(entry.html || ''), req.path);
      carded = applyUnifiedDesign(carded, req.path);
      const tagged = withStickyNav(withInstagramSlider(injectPageTags(carded, req.path), req.path));
      if (tagged && tagged !== entry.html) {
        entry.html = tagged;
        entry.brotli = null;
        entry.gzip = null;
        entry.etag = '"' + crypto.createHash('md5').update(tagged).digest('hex').slice(0, 16) + '"';
      }
    } catch (error) { /* برچسب نباید پاسخ را خراب کند */ }
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  /* این مسیر بدنهٔ آماده را مستقیم می‌فرستد و از res.send نمی‌گذرد؛ پس CSP
     همین HTML را جدا می‌گذاریم (یک‌بار برای هر نسخه حساب می‌شود). */
  if (!entry.csp) entry.csp = publicCsp(cspHashesFromHtml(entry.html));
  res.setHeader('Content-Security-Policy', entry.csp);
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('ETag', entry.etag);
  res.setHeader('Cache-Control', cacheControl);
  /* نسخهٔ زندهٔ سرور؛ با curl -I در یک نگاه معلوم می‌شود انتشار اعمال شده
     یا پاسخ از کش قدیمی آمده است. */
  res.setHeader('X-Release-Id', RELEASE_ID);
  /* به کش لایت‌اسپید جلوی هاست اعلام می‌کنیم که این HTML قابل کش است؛ وگرنه
     هر درخواست تا ۱٫۵ ثانیه پشت تأخیر هاست می‌ماند. */
  /* s-maxage برای کش لبهٔ چابکان: پاسخ‌ها برای همهٔ بازدیدکننده‌های ناشناس یکسان
     است، پس به کش مشترک اجازهٔ نگه‌داری می‌دهیم تا TTFB تکراری از ~۱٫۵
     ثانیه به چند میلی‌ثانیه برسد. max-age مرورگر از cacheControl می‌آید. */
  const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
  const edgeMatch = /s-maxage=(\d+)/.exec(cacheControl);
  if (maxAgeMatch) {
    /* TTL کش لبه از s-maxage می‌آید، نه از max-age مرورگر؛ وگرنه max-age=0
       کش لبه را هم صفر می‌کرد و تازه‌بودن به قیمت هر درخواست تمام می‌شد. */
    const ttl = edgeMatch ? edgeMatch[1] : maxAgeMatch[1];
    res.setHeader('Cache-Control', edgeMatch ? cacheControl : `${cacheControl}, s-maxage=${ttl}`);
    res.setHeader('X-LiteSpeed-Cache-Control', `public,max-age=${ttl}`);
  }
  for (const [key, value] of Object.entries(extra)) res.setHeader(key, value);
  if (req.headers['if-none-match'] === entry.etag) {
    res.status(304);
    return res.end();
  }
  const accept = String(req.headers['accept-encoding'] || '');
  const brOk = /\bbr\b/.test(accept);
  const gzipOk = /\bgzip\b/.test(accept);
  /* brotli اول؛ اگر مرورگر پشتیبانی کند حجم کمتری از gzip می‌فرستد. */
  let body = entry.html;
  let encoding = '';
  if (brOk) {
    if (!entry.brotli) entry.brotli = zlib.brotliCompressSync(entry.html, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
    body = entry.brotli;
    encoding = 'br';
  } else if (gzipOk) {
    if (!entry.gzip) entry.gzip = zlib.gzipSync(entry.html);
    body = entry.gzip;
    encoding = 'gzip';
  }
  if (encoding) res.setHeader('Content-Encoding', encoding);
  /* طول باید بایت باشد نه کاراکتر؛ وگرنه متن فارسی بریده می‌شود. */
  res.setHeader('Content-Length', Buffer.isBuffer(body) ? body.length : Buffer.byteLength(body, 'utf8'));
  res.status(200);
  if (req.method === 'HEAD') return res.end();
  return res.end(body);
}

/* ---------------- سامانهٔ خبری خودکار اتریش‌نشین ---------------- */
/* سامانهٔ خبری بیرونی. چند دامنه پشت سر هم امتحان می‌شود تا اگر یکی از دسترس
   خارج شد، خبرها همچنان روی سایت بیایند. برای تغییر، NEWS_API_ORIGIN را با
   دامنه‌های جداشده با ویرگول تنظیم کنید. */
const NEWS_API_ORIGINS = String(process.env.NEWS_API_ORIGIN || '')
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);
if (!NEWS_API_ORIGINS.length) {
  NEWS_API_ORIGINS.push(
    'https://k1910a27p6m1-d.space-z.ai',
    'https://preview-chat-265b58eb-823d-47ff-acb1-cc2e2d3b55fd.space-z.ai'
  );
}
/* دامنه‌ای که آخرین بار پاسخ داده؛ آدرس تصویرها با همین ساخته می‌شود. */
let newsApiOrigin = NEWS_API_ORIGINS[0];
const NEWS_API_KEY = process.env.NEWS_API_KEY || '28cdcac35353bc88d3b3d0593319dbae';
/* NEWS_SITE از site-config.mjs وارد شده است. */

/* Organization یکسان برند برای همهٔ داده‌های ساختاری تولیدشده در سرور. */
const BRAND_ORG = {
  '@type': 'Organization',
  '@id': 'https://otrish-iran.ir/#organization',
  name: 'اتریش‌نشین',
  alternateName: ['Otrish-neshin', 'otrish-iran.ir', 'اتریش‌نشین | otrish-iran.ir'],
  url: 'https://otrish-iran.ir/',
  logo: {
    '@type': 'ImageObject',
    url: 'https://otrish-iran.ir/assets/images/otrish_neshin_logo_128.webp',
    width: 128,
    height: 128
  },
  description: 'راهنمای مستقل زندگی و مهاجرت در اتریش + خدمات فارسی‌زبان برای فارسی‌زبانان.',
  inLanguage: 'fa-IR',
  image: 'https://otrish-iran.ir/assets/images/otrish_neshin_header_hd.webp',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Wien',
    addressCountry: 'AT'
  },
  areaServed: { '@type': 'Country', name: 'Austria' },
  email: 'otrish.neshin@gmail.com',
  telephone: '+436889763256',
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'otrish.neshin@gmail.com',
      telephone: '+436889763256',
      availableLanguage: ['fa', 'de', 'en'],
      areaServed: 'AT'
    },
    {
      '@type': 'ContactPoint',
      contactType: 'editorial',
      email: 'otrish.neshin@gmail.com',
      availableLanguage: ['fa']
    }
  ],
  sameAs: [
    'https://www.instagram.com/otrish__iran/',
    'https://t.me/Otrish_neshin',
    'https://t.me/OTRISH_IRAN',
    'https://www.youtube.com/@OtrishNeshin',
    'https://www.facebook.com/otrish.neshin',
    'https://soundcloud.com/otrish-neshin'
  ]
};
const NEWS_PAGE_FILE = path.join(MAIN_DIR, 'news.html');
const NEWS_ARTICLE_TTL = 5 * 60 * 1000;
const NEWS_ARTICLE_CACHE = new Map();
let newsBaseCache = { mtimeMs: 0, html: '' };

function newsEsc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function newsArticlePath(slug) {
  return '/news/' + encodeURIComponent(String(slug || ''));
}

/* سامانهٔ خبری تصویرهای خبر را روی دامنهٔ خودش سرو نمی‌کند (همهٔ مسیرهای
   /covers پاسخ ۴۰۴ و تصویرساز آن ۴۰۰ می‌دهد)، پس نوشانی که در og:image و
   داده‌ساختاری می‌نشست تصویر شکسته بود. برای هر خبر یک تصویر محلی ثابت
   انتخاب می‌شود تا تصویر شاخص همیشه در دسترس و هم‌دامنه باشد. */
const NEWS_COVER_RULES = [
  [/بهمن|برف|طوفان|یخبندان|هواشناسی|سرما|زمستان|سیل/, 'alps-snow'],
  [/اتوبوس|بازرسی|ایستگاه/, 'bus-inspection'],
  [/بیمارستان|اورژانس|آمبولانس/, 'hospital-emergency'],
  [/قتل|جنایت|چاقو|حمله|پلیس|بازداشت|دزدی|سرقت|آتش‌سوزی|انفجار|تصادف|سانحه|مجرم/, 'police-austria'],
  [/اجاره|مسکن|آپارتمان|خانه/, 'vienna-housing'],
  [/دانشجو|مدرسه|تحصیل|دانشگاه/, 'students-campus'],
  [/اقتصاد|تورم|یورو|بورس|بانک|قیمت|درآمد|مالیات|بودجه|یارانه|حقوق/, 'austria-finance'],
  [/پارلمان|دولت|انتخابات|سیاست|اتئلاف|ائتلاف|وزیر|حزب|قانون|ریاست/, 'austria-parliament'],
  [/دانشگاه|تحصیل|دانشجو|مدرسه|آموزش|بورس تحصیلی|استاد/, 'vienna-university'],
  [/بیمار|سلامت|درمان|بیمه|پزشک|کلینیک|دارو/, 'vienna-clinic'],
  [/اداره|MA35|مجوز|اقامت|ویزا|پاسپورت|تابعیت|مهاجرت|پناه|پلیس|سفارت/, 'vienna-office'],
  [/گراتس|سالزبورگ|لینتس|اینسبورک|ایالت|ولایت/, 'graz-skyline'],
  [/قطار|تراموا|حمل‌ونقل|ترافیک|فرودگاه|جاده|اتوبوس/, 'vienna-tram'],
  [/فرهنگ|جشنواره|موسیقی|هنر|نمایشگاه|کنسرت|تئاتر|موزه/, 'donauinsel-festival']
];
const NEWS_DEFAULT_COVER = '/assets/news/vienna-skyline.webp';
function newsCoverAsset(name) {
  return '/assets/news/' + name + '.webp';
}
function newsCoverPath(article) {
  const source = article || {};
  /* اگر خبر عکس اختصاصی خودش را دارد (عکس خبری واقعی یا تولیدشده)، همان نمایش داده می‌شود. */
  const own = String(source.cover || source.coverUrl || source.coverImage || '');
  if (/^(\/assets\/|https:\/\/otrish-iran\.ir\/)/.test(own)) return own;
  const tags = Array.isArray(source.tags) ? source.tags.join(' ') : String(source.tags || '');
  const haystack = [source.title, source.categoryLabel, source.excerpt, tags].filter(Boolean).join(' ');
  for (const [pattern, name] of NEWS_COVER_RULES) {
    if (pattern.test(haystack)) return newsCoverAsset(name);
  }
  const byCategory = NEWS_CATEGORY_COVERS[source.category];
  if (byCategory) return newsCoverAsset(byCategory);
  return NEWS_DEFAULT_COVER;
}

function newsCoverAbs(article) {
  return NEWS_SITE + newsCoverPath(article);
}

/* ---------- آرشیو محلی خبرهای سایت ----------
   خبرها یک‌بار از سامانهٔ خبری خوانده و در دیتابیس همین سایت ذخیره می‌شوند؛
   بعد از آن سایت از همین آرشیو سرو می‌شود تا ویرایش، پنهان‌سازی و حذف دستی
   مدیر روی خروجی اثر بگذارد و قطع شدن سامانهٔ بیرونی سایت را نخواباند. */
const NEWS_CONTENT_BACKFILLED = new Set();
let newsSyncRunning = false;

function newsSlugify(value) {
  const base = String(value || '')
    .replace(/\u200c/g, ' ')
    .replace(/[«»()\[\]{}:؛،؟!?.,'"“”–—/\\]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base.slice(0, 180) || 'news-' + Date.now();
}

/* ---------- پنهان‌کردن نسخه‌های تکراری خبر ----------
   یک رویداد ممکن است چند بار با تیترهای کمی‌متفاوت منتشر شود. فهرست
   نسخه‌های تکراری در news-duplicates.json است (هر کلید: نامک نسخهٔ اضافی،
   مقدار: نامک نسخه‌ای که نمایش داده می‌شود) تا هر رویداد فقط یک‌بار در
   فهرست خبر بیاید؛ خودِ خبرها و صفحه‌هایشان حذف نمی‌شوند. */
const NEWS_DUPLICATES_FILE = path.join(__dirname, 'news-duplicates.json');
let NEWS_HIDDEN_SLUGS = new Set();
let NEWS_DUPLICATES_MTIME = 0;

function newsHiddenSlugs() {
  try {
    const stat = fs.statSync(NEWS_DUPLICATES_FILE);
    if (stat.mtimeMs !== NEWS_DUPLICATES_MTIME) {
      const parsed = JSON.parse(fs.readFileSync(NEWS_DUPLICATES_FILE, 'utf8'));
      const hidden = Array.isArray(parsed) ? parsed : Object.keys(parsed || {});
      NEWS_HIDDEN_SLUGS = new Set(hidden.map((slug) => String(slug || '').trim()).filter(Boolean));
      NEWS_DUPLICATES_MTIME = stat.mtimeMs;
    }
  } catch (error) {
    /* اگر فایل نبود یا خراب بود، چیزی پنهان نمی‌شود و فهرست سالم می‌ماند */
  }
  return NEWS_HIDDEN_SLUGS;
}

/* عنوان برای مقایسه: اعداد فارسی/عربی به لاتین، نیم‌فاصله و علائم یکی
   می‌شوند تا دو تیتر فقط‌از‌نظر‌نویسه‌ای متفاوت، یکی شمرده شوند. */
function newsListTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\u200c\u200e\u200f\u0640]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* فهرست ورودی (تازه‌ترین اول) یک‌بار مرور می‌شود: نسخه‌های فهرست‌شده حذف
   و از تیترهای کاملاً یکسان فقط تازه‌ترین می‌مانَد. ترتیب حفظ می‌شود. */
function newsDropDuplicates(articles) {
  const hidden = newsHiddenSlugs();
  const seenTitles = new Set();
  const output = [];
  for (const article of Array.isArray(articles) ? articles : []) {
    if (!article || !article.slug) continue;
    if (hidden.has(String(article.slug))) continue;
    const key = newsListTitleKey(article.title);
    if (key) {
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
    }
    output.push(article);
  }
  return output;
}

/* متن خبر HTML است؛ مدیر وارد می‌کند اما تگ اسکریپت و رویدادهای درون‌خطی
   پیش از ذخیره حذف می‌شوند تا هیچ کد ناخواسته‌ای روی صفحه اجرا نشود. */
function newsSafeContent(value) {
  return String(value || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|object|embed|meta|base|link|form)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(meta|base|link)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '');
}

/* ===== منابع رسمی و دولتی اتریش برای خبرها ===== */
const NEWS_OFFICIAL_SOURCES = {
  oe: ['پورتال رسمی خدمات دولتی اتریش (oesterreich.gv.at)', 'https://www.oesterreich.gv.at/'],
  mig: ['پورتال رسمی مهاجرت اتریش (migration.gv.at)', 'https://www.migration.gv.at/'],
  bmi: ['وزارت کشور اتریش (BMI)', 'https://www.bmi.gv.at/'],
  ams: ['ادارهٔ بازار کار اتریش (AMS)', 'https://www.ams.at/'],
  wko: ['اتاق بازرگانی اتریش (WKO)', 'https://www.wko.at/'],
  bmf: ['وزارت دارایی اتریش (BMF)', 'https://www.bmf.gv.at/'],
  stat: ['آمار رسمی اتریش (Statistik Austria)', 'https://www.statistik.at/'],
  oegk: ['بیمهٔ درمانی اصلی اتریش (ÖGK)', 'https://www.oegk.at/'],
  ges: ['پورتال رسمی سلامت اتریش (gesundheit.gv.at)', 'https://www.gesundheit.gv.at/'],
  soz: ['وزارت امور اجتماعی، بهداشت و مراقبت اتریش', 'https://www.sozialministerium.at/'],
  study: ['پورتال رسمی تحصیل در اتریش (Study in Austria)', 'https://studyinaustria.at/'],
  oead: ['سازمان OeAD (آموزش و پژوهش بین‌المللی)', 'https://oead.at/'],
  bmbwf: ['وزارت آموزش، علوم و پژوهش اتریش (BMBWF)', 'https://www.bmbwf.gv.at/'],
  wien: ['پورتال رسمی شهر وین (wien.gv.at)', 'https://www.wien.gv.at/'],
  waff: ['صندوق حمایت از کار و آموزش وین (WAFF)', 'https://www.waff.at/'],
  ris: ['پایگاه رسمی قوانین اتریش (RIS)', 'https://www.ris.bka.gv.at/'],
  pari: ['پارلمان اتریش (Parlament Österreich)', 'https://www.parlament.gv.at/'],
  bka: ['دفتر صدراعظمی اتریش (Bundeskanzleramt)', 'https://www.bundeskanzleramt.gv.at/'],
  justiz: ['وزارت دادگستری اتریش (Justiz)', 'https://www.justiz.gv.at/'],
  pol: ['پلیس اتریش (Polizei)', 'https://www.polizei.gv.at/'],
  sv: ['تأمین اجتماعی اتریش (Sozialversicherung)', 'https://www.sozialversicherung.at/'],
  ak: ['اتاق کارگران اتریش (AK)', 'https://www.arbeiterkammer.at/'],
  oebb: ['راه‌آهن فدرال اتریش (ÖBB)', 'https://www.oebb.at/'],
  austro: ['سازمان هواپیمایی کشوری اتریش (Austro Control)', 'https://www.austrocontrol.at/'],
  wl: ['حمل‌ونقل عمومی وین (Wiener Linien)', 'https://www.wienerlinien.at/'],
  oenb: ['بانک ملی اتریش (OeNB)', 'https://www.oenb.at/'],
  econ: ['نهاد تنظیم‌گر انرژی اتریش (E-Control)', 'https://www.e-control.at/'],
  rtr: ['نهاد تنظیم‌گر مخابرات اتریش (RTR)', 'https://www.rtr.at/'],
  zamg: ['سازمان هواشناسی اتریش (GeoSphere Austria)', 'https://www.zamg.ac.at/'],
  eu: ['اتحادیهٔ اروپا (europa.eu)', 'https://european-union.europa.eu/'],
  euha: ['ادارهٔ مهاجرت و امور داخلی کمیسیون اروپا', 'https://home-affairs.ec.europa.eu/']
};
const NEWS_OFFICIAL_HOST_RE = /(\.gv\.at$|(^|\.)ams\.at$|oegk\.at$|gesundheitskasse\.at$|sozialversicherung\.at$|(^|\.)sv\.at$|statistik\.at$|oead\.at$|studyinaustria\.at$|integrationsfonds\.at$|(^|\.)oif\.at$|(^|\.)waff\.at$|(^|\.)wko\.at$|(^|\.)arbeiterkammer\.at$|(^|\.)ak\.at$|bundeskanzleramt\.gv\.at$|(\.|^)europa\.eu$)/i;
/* همهٔ دامنه‌های رسمی فهرست منابع، از جمله دامنه‌هایی مثل zamg.ac.at، austrocontrol.at،
   oebb.at و sozialministerium.at که پسوند gv.at ندارند. */
const NEWS_OFFICIAL_HOSTS = (() => {
  const hosts = new Set();
  for (const source of Object.values(NEWS_OFFICIAL_SOURCES)) {
    try {
      const host = new URL(source[1]).hostname.toLowerCase().replace(/^www\./, '');
      if (host) hosts.add(host);
    } catch (error) { /* نشانی نامعتبر نادیده گرفته می‌شود */ }
  }
  return hosts;
})();
function isOfficialAustriaUrl(url) {
  try {
    const host = new URL(String(url || '')).hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return false;
    if (NEWS_OFFICIAL_HOST_RE.test(host)) return true;
    for (const officialHost of NEWS_OFFICIAL_HOSTS) {
      if (host === officialHost || host.endsWith('.' + officialHost)) return true;
    }
    return false;
  } catch (error) { return false; }
}
function newsSourceRx(words) {
  const esc = (w) => String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(words.map((w) => {
    if ([...w].length <= 4 && /^[\u0600-\u06FF]+$/.test(w)) return '(?<![\u0621-\u064A])' + esc(w) + '(?![\u0621-\u064A])';
    if (/^[A-Za-z]+$/.test(w)) return '\\b' + esc(w) + '\\b';
    return esc(w);
  }).join('|'), 'i');
}
const NEWS_SOURCE_RULES = [
  [['هواشناسی', 'طوفان', 'سیل', 'بارش', 'برف', 'دما', 'یخبندان', 'گرمای شدید', 'Wetter', 'Unwetter', 'Hochwasser', 'بحران آب', 'سرما'], ['zamg', 'bka']],
  [['پلیس', 'دادگاه', 'جرم', 'بازداشت', 'زندان', 'قاچاق', 'کلاهبرداری', 'قتل', 'سرقت', 'تصادف', 'آتش‌نشانی', 'امدادگر', 'پرونده قضایی', 'Justiz', 'Polizei', 'Gericht', 'Kriminal', 'مجازات', 'زندانی', 'بازداشتگاه', 'هیتلر', 'مهاجم', 'حمله'], ['justiz', 'pol']],
  [['فرودگاه', 'پرواز', 'Flughafen', 'خطوط هوایی', 'ایرلاینز', 'هواپیمایی', 'Austro Control'], ['austro', 'oebb']],
  [['حمل‌ونقل', 'قطار', 'اتوبوس', 'مترو', 'تراموا', 'Klimaticket', 'ÖBB', 'Wiener Linien', 'ترافیک', 'جاده', 'Verkehr', 'ریلی', 'ایستگاه', 'بلیت'], ['oebb', 'wl']],
  [['برق', 'گاز طبیعی', 'انرژی', 'گرمایش', 'Strom', 'Energie', 'سوخت', 'خورشیدی', 'پمپ حرارتی', 'نفت'], ['econ', 'bka']],
  [['اینترنت', 'موبایل', 'تلفن همراه', 'مخابرات', 'SIM', 'eSIM', 'Mobilfunk', 'Roaming', 'پهنای باند'], ['rtr', 'oe']],
  [['تحصیل', 'دانشگاه', 'دانشجو', 'مدرسه', 'آموزش', 'بورس', 'مدرک', 'معدل', 'پذیرش', 'Studium', 'Universität', 'Schule', 'Bildung', 'Studierende', 'کودکستان', 'Hochschule', 'دانش‌آموز', 'پرستاری', 'معلم', 'آزمون زبان'], ['study', 'oead']],
  [['بیمه', 'درمان', 'پزشک', 'بیمارستان', 'سلامت', 'دارو', 'ÖGK', 'oegk', 'Gesundheit', 'Kranken', 'Arzt', 'Spital', 'SVS', 'توانبخشی', 'معلول', 'واکسن', 'بهداشت', 'روان‌درمان', 'AUVA', 'اورژانس', 'داروخانه'], ['oegk', 'ges']],
  [['اجاره', 'مسکن', 'آپارتمان', 'Miete', 'Wohnung', 'همخانه', 'املاک', 'مستاجر', 'مالک', 'خانه'], ['wien', 'justiz']],
  [['خانواده', 'کودک', 'فرزند', 'مهدکودک', 'زایمان', 'مرخصی', 'Kinder', 'Familie', 'Karenz', 'Familienbeihilfe', 'Familienbonus', 'Kindermehr', 'مزایا', 'پاداش فرزند', 'یارانه کودک'], ['oe', 'soz']],
  [['مالیات', 'Steuer', 'NoVA', 'Finanz', 'بودجه', 'یارانه', 'تورم', 'Inflation', 'بانک', 'Bank', 'وام', 'Kredit', 'بورس', 'اقتصاد', 'Wirtschaft', 'نرخ بهره', 'رشد اقتصادی', 'تولید ناخالص', 'صادرات', 'واردات', 'ورشکستگی', 'قیمت', 'گرانی'], ['bmf', 'stat']],
  [['آمار', 'Statistik', 'سرشماری', 'جمعیت', 'شاخص', 'بیکاری'], ['stat', 'ams']],
  [['پارلمان', 'دولت', 'انتخابات', 'صدراعظم', 'ریاست‌جمهور', 'وزیر', 'حزب', 'قانون', 'لایحه', 'Parlament', 'Regierung', 'Wahl', 'Kanzler', 'Bundesrat', 'Nationalrat', 'ائتلاف', 'رای‌گیری', 'کابینه', 'مذاکرات'], ['pari', 'bka']],
  [['اتحادیه اروپا', 'بروکسل', 'کمیسیون اروپا', 'شورای اروپا', 'EU', 'سیاست خارجی', 'دیپلمات', 'آمریکا', 'آلمان', 'روسیه', 'اوکراین', 'اسرائیل', 'غزه', 'تحریم', 'اروپا', 'بین‌الملل', 'سفیر', 'تروریستی', 'سپاه'], ['eu', 'euha']],
  [['اقامت', 'ویزا', 'مهاجرت', 'پناهند', 'پناهج', 'پناهگ', 'کارت آبی', 'کارت قرمز', 'RWR', 'MA35', 'Aufenthaltstitel', 'Visum', 'Asyl', 'شنگن', 'Schengen', 'تابعیت', 'پاسپورت', 'شهروندی', 'Staatsbürger', 'Einbürgerung', 'اتباع', 'دیپورت', 'مرز', 'اخراج'], ['mig', 'bmi']],
  [['شغل', 'استخدام', 'دستمزد', 'کارگر', 'کارمند', 'کارفرما', 'Arbeit', 'Gehalt', 'Lohn', 'AMS', 'Job', 'Beruf', 'Pendler', 'کارآموز', 'Lehrling', 'Ausbildung', 'WKO', 'بازار کار', 'ساعت کاری', 'کار'], ['ams', 'wko']],
  [['ایران', 'ایرانی', 'تهران'], ['bka', 'pari']],
  [['وین', 'Wien', 'WAFF'], ['wien', 'waff']]
].map(([words, keys]) => [newsSourceRx(words), keys]);
const NEWS_CATEGORY_SOURCES = {
  'مهاجرت و ویزا': ['mig', 'bmi', 'oe'],
  'اقتصاد': ['bmf', 'stat', 'oenb'],
  'حوادث اتریش': ['justiz', 'pol', 'bmi'],
  'ایران و اتریش': ['bka', 'pari', 'oe'],
  'خدمات اجتماعی': ['soz', 'oe'],
  'اجتماعی اتریش': ['soz', 'oe'],
  'تحصیل و دانشگاه': ['study', 'oead', 'bmbwf']
};
function newsHasOfficialLink(article) {
  const urls = [];
  if (article && article.sourceUrl) urls.push(article.sourceUrl);
  const fromContent = String((article && article.content) || '').match(/https?:\/\/[^\s"'<>)]+/g) || [];
  fromContent.forEach((u) => urls.push(u));
  return urls.some(isOfficialAustriaUrl);
}
function newsOfficialSourcesFor(article) {
  const cat = String((article && article.categoryLabel) || '').trim();
  const base = Object.prototype.hasOwnProperty.call(NEWS_CATEGORY_SOURCES, cat) ? NEWS_CATEGORY_SOURCES[cat] : null;
  const text = base
    ? [(article && article.title) || '', ...(((article && article.tags) || []))].join(' ')
    : [(article && article.title) || '', (article && article.excerpt) || ''].join(' ');
  const keys = [];
  const add = (ks) => ks.forEach((k) => { if (!keys.includes(k) && NEWS_OFFICIAL_SOURCES[k]) keys.push(k); });
  add(base || []);
  let matched = 0;
  for (const [rx, ks] of NEWS_SOURCE_RULES) {
    if (rx.test(text)) {
      add(ks);
      matched += 1;
      if (matched >= 2) break;
    }
  }
  if (keys.length < 2) add(['oe', 'bka']);
  return keys.slice(0, 5).map((k) => ({ name: NEWS_OFFICIAL_SOURCES[k][0], url: NEWS_OFFICIAL_SOURCES[k][1] }));
}
/* برای خبری که منبع اصلی‌اش رسانه است، یک منبع رسمی مرتبط برای لینک دوم
   کنار خط «منبع» انتخاب می‌شود. این محاسبه هنگام رندر انجام می‌شود، پس
   خبرهای تازه هم بدون کار دستی همین لینک را می‌گیرند. */
function newsRelatedOfficialSource(article) {
  if (!article || !article.sourceUrl || isOfficialAustriaUrl(article.sourceUrl)) return null;
  if (Array.isArray(article.officialSources) && article.officialSources.length) {
    return article.officialSources[0];
  }
  const fromContent = String(article.content || '').match(/https?:\/\/[^\s"'<>)]+/g) || [];
  const direct = fromContent.map((u) => u.replace(/[.,;]+$/, '')).find(isOfficialAustriaUrl);
  if (direct) {
    let host = '';
    try { host = new URL(direct).hostname.toLowerCase().replace(/^www\./, ''); } catch (error) {}
    const match = Object.entries(NEWS_OFFICIAL_SOURCES).find(([, v]) => {
      try { return new URL(v[1]).hostname.toLowerCase().replace(/^www\./, '') === host; } catch (error) { return false; }
    });
    return { name: match ? match[1][0] : 'منبع رسمی اتریش', url: direct };
  }
  const list = newsOfficialSourcesFor(article);
  return list.length ? list[0] : null;
}
function newsOfficialSourcesHtml(article) {
  const list = Array.isArray(article && article.officialSources) ? article.officialSources : [];
  if (!list.length) return '';
  return '<section class="news-official-sources" aria-label="منابع رسمی" style="margin:22px 0;padding:14px 16px;border:1px solid #eadfce;border-radius:14px;background:#fbf7ef">' +
    '<h2 style="margin:0 0 8px;font-size:16px">منابع رسمی</h2>' +
    '<p style="margin:0 0 8px;font-size:13px;line-height:2;color:#33484c">منابع رسمی و دولتی اتریش دربارهٔ این موضوع را ببینید:</p><ul style="margin:0;padding-right:18px;font-size:13px;line-height:2">' +
    list.map((s) => '<li><a href="' + newsEsc(s.url) + '" target="_blank" rel="noopener">' + newsEsc(s.name) + '</a></li>').join('') +
    '</ul></section>';
}

function newsRowToArticle(row) {
  if (!row) return null;
  const article = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || '',
    content: row.content || '',
    category: row.category || 'top',
    categoryLabel: row.category_label || 'اخبار اتریش',
    sourceName: row.source_name || '',
    sourceUrl: row.source_url || '',
    publishedAt: row.published_at || '',
    updatedAt: row.updated_at ? new Date(Number(row.updated_at)).toISOString() : '',
    views: Number(row.views || 0),
    status: row.status || 'published',
    origin: row.origin || 'auto'
  };
  article.tags = newsTags(row);
  article.officialSources = newsHasOfficialLink(article) ? [] : newsOfficialSourcesFor(article);
  article.relatedOfficialSource = newsRelatedOfficialSource(article);
  /* خبر با تاریخ آینده هنوز روی سایت نیست و «زمان‌بندی‌شده» شمرده می‌شود. */
  article.scheduled = article.status === 'published' && !!article.publishedAt
    && article.publishedAt > new Date().toISOString();
  /* تصویرهای سامانهٔ بیرونی روی دامنهٔ خودمان وجود ندارند؛ فقط مسیر محلی
     یا نشانی خود سایت پذیرفته می‌شود و در غیر این صورت تصویر موضوعی می‌نشیند. */
  const usableCover = /^(\/assets\/|https:\/\/otrish-iran\.ir\/)/.test(String(row.cover || '')) ? row.cover : '';
  const cover = usableCover || newsCoverPath(article);
  article.cover = usableCover;
  article.coverImage = cover;
  article.coverUrl = cover;
  return article;
}

async function localNewsList(params = {}) {
  /* سقف ۵۰۰ برای آرشیو داخلی: فهرست صفحه ۱۲ خبر می‌خواهد، اما بخش آرشیو
     باید همهٔ خبرهای منتشرشده را لینک کند. */
  const limit = Math.max(1, Math.min(500, Number(params.limit || 12)));
  const page = Math.max(1, Number(params.page || 1));
  const nowIso = new Date().toISOString();
  const opts = {
    status: 'published',
    publishedBefore: nowIso,
    category: cleanStr(params.category, 40),
    q: cleanStr(params.q, 120),
    sort: params.sort === 'views' ? 'views' : 'new',
    limit: 500,
    offset: 0
  };
  let rows = [];
  try {
    rows = await db.listNewsArticles(opts);
  } catch (error) {
    rows = [];
  }
  /* همهٔ خبرها خوانده می‌شوند تا نسخه‌های تکراری پیش از صفحه‌بندی حذف
     شوند؛ در نتیجه شمارش کل و صفحه‌ها با فهرست نمایش‌داده‌شده یکی است. */
  const articles = newsDropDuplicates(rows.map(newsRowToArticle));
  const total = articles.length;
  const start = (page - 1) * limit;
  return {
    success: true,
    total,
    page,
    limit,
    articles: articles.slice(start, start + limit)
  };
}

/* متن کامل خبر در پاسخ فهرست خالی است؛ برای خبرهای تازه یک‌بار از سامانه
   خوانده و در آرشیو ذخیره می‌شود تا صفحهٔ خبر خالی نماند. */
async function newsEnsureContent(article) {
  if (!article || !article.slug || article.content) return article;
  if (NEWS_CONTENT_BACKFILLED.has(article.slug)) return article;
  NEWS_CONTENT_BACKFILLED.add(article.slug);
  try {
    const data = await fetchNewsJson('/api/news/' + encodeURIComponent(article.slug));
    const fresh = data && data.article;
    if (!fresh || !fresh.content) return article;
    const row = await db.getNewsArticleBySlug(article.slug);
    if (!row) return article;
    const content = newsSafeContent(fresh.content);
    await db.updateNewsArticle(row.id, { content, updated_at: Date.now() });
    article.content = content;
    NEWS_ARTICLE_CACHE.delete(article.slug);
    newsListCache.at = 0;
  } catch (error) {
    /* اگر سامانه پاسخ نداد، همان خلاصه نمایش داده می‌شود */
  }
  return article;
}

async function localNewsArticle(slug) {
  const row = await db.getNewsArticleBySlug(slug);
  if (!row || row.status !== 'published') return null;
  if (row.published_at && row.published_at > new Date().toISOString()) return null;
  const article = newsRowToArticle(row);
  await newsEnsureContent(article);
  const relatedRows = await db.listRelatedNewsArticles(slug, row.category, 3).catch(() => []);
  return { article, related: newsDropDuplicates(relatedRows.map(newsRowToArticle)) };
}

/* هر خبر تازه‌ای که سامانهٔ خبری می‌سازد یڪ‌بار وارد آرشیو می‌شود؛ خبرهای
   موجود هرگز بازنویسی نمی‌شوند تا ویرایش دستی مدیر از بین نرود. */
async function syncNewsFromApi({ pages = 5, backfill = 80 } = {}) {
  if (newsSyncRunning) return { added: 0, scanned: 0, skipped: true };
  if (memoryBusy()) {
    console.warn('[news] sync skipped: memory high');
    return { added: 0, scanned: 0, skipped: true };
  }
  newsSyncRunning = true;
  let added = 0;
  let scanned = 0;
  const fresh = [];
  try {
    for (let page = 1; page <= pages; page += 1) {
      const data = await fetchNewsJson('/api/news?limit=50&page=' + page + '&sort=new');
      const articles = Array.isArray(data.articles) ? data.articles : [];
      for (const article of articles) {
        if (!article || !article.slug || !article.title) continue;
        scanned += 1;
        const now = Date.now();
        const result = await db.insertNewsArticle({
          slug: String(article.slug),
          title: String(article.title),
          excerpt: cleanStr(article.excerpt, 600),
          content: newsSafeContent(article.content),
          category: cleanStr(article.category, 40) || 'top',
          category_label: cleanStr(article.categoryLabel, 120),
          cover: cleanStr(article.coverImage || article.coverUrl, 400),
          source_name: cleanStr(article.sourceName, 200),
          source_url: cleanStr(article.sourceUrl, 600),
          published_at: cleanStr(article.publishedAt, 40),
          status: 'published',
          origin: 'auto',
          views: Number(article.views || 0),
          edited: 0,
          created_at: now,
          updated_at: now
        });
        if (result.changes) {
          added += 1;
          fresh.push(String(article.slug));
        }
      }
      if (articles.length < 50) break;
    }
  } finally {
    newsSyncRunning = false;
  }
  for (const slug of fresh.slice(0, backfill)) {
    try {
      const data = await fetchNewsJson('/api/news/' + encodeURIComponent(slug));
      const article = data && data.article;
      if (!article || !article.content) continue;
      const row = await db.getNewsArticleBySlug(slug);
      if (!row) continue;
      await db.updateNewsArticle(row.id, {
        content: newsSafeContent(article.content),
        excerpt: row.excerpt || cleanStr(article.excerpt, 600),
        updated_at: Date.now()
      });
    } catch (error) {
      /* متن کامل بعداً هنگام باز شدن صفحهٔ خبر گرفته می‌شود */
    }
  }
  if (added) newsListCache.at = 0;
  return { added, scanned };
}

/* ---------- مسیر پایدار خبر روی دامنهٔ خودمان ----------
   آدرس سامانهٔ خبری (*.space-z.ai) موقتی است و با بازنشانی عوض می‌شود. همهٔ
   مصرف‌کننده‌ها (مرورگر و خود سرور) از /news-api استفاده می‌کنند تا تغییر
   دامنهٔ سامانه هیچ‌وقت آدرس عمومی خبر را خراب نکند. */
const NEWS_PROXY_PREFIX = '/news-api';
const NEWS_PROXY_TTL = 60 * 1000;
const NEWS_PROXY_CACHE = new Map();

function newsNormalizeArticle(article) {
  if (!article || typeof article !== 'object') return article;
  const cover = newsCoverPath(article);
  const normalized = Object.assign({}, article, { coverUrl: cover, coverImage: cover });
  if (!Array.isArray(normalized.officialSources)) {
    normalized.officialSources = newsHasOfficialLink(normalized) ? [] : newsOfficialSourcesFor(normalized);
  }
  normalized.relatedOfficialSource = newsRelatedOfficialSource(normalized);
  return normalized;
}

function newsNormalizePayload(data) {
  if (!data || typeof data !== 'object') return data;
  const output = Object.assign({}, data);
  if (Array.isArray(data.articles)) {
    const articles = newsDropDuplicates(data.articles.map(newsNormalizeArticle));
    /* total سامانهٔ بیرونی نسخه‌های تکراری را هم شمرده است؛ به همان
       اندازه کم می‌شود تا صفحه‌های فهرست خالی درنیاید. */
    if (typeof data.total === 'number') {
      output.total = Math.max(articles.length, data.total - (data.articles.length - articles.length));
    }
    output.articles = articles;
  }
  if (data.article) output.article = newsNormalizeArticle(data.article);
  if (Array.isArray(data.related)) output.related = newsDropDuplicates(data.related.map(newsNormalizeArticle));
  return output;
}

/* لایهٔ پایدار عمومی: مرورگر و خود سرور از این آدرس می‌خوانند و پاسخ از
   آرشیو محلی ساخته می‌شود؛ فقط اگر آرشیو خالی بود یا خبر پیدا نشد، از
   سامانهٔ بیرونی خوانده می‌شود. */
/* پاسخ آمادهٔ خبر در حافظه: ساخت پاسخ از آرشیو محلی روی این کانتینر ۱۲ تا ۱۴
   ثانیه طول می‌کشد و همان تأخیر باعث می‌شد نوار خبر و بخش «اخبار اتریش» دیر
   وارد صفحه شوند (Speed Index موبایل ۱۰ ثانیه). پاسخ‌های آماده بی‌درنگ
   برمی‌گردند و در پس‌زمینه تازه می‌شوند. */
const NEWS_API_MEMO = new Map();
const NEWS_API_MEMO_TTL = 5 * 60 * 1000;

function newsApiMemoKey(req, apiPath, skipLite = false) {
  const pairs = [];
  for (const [key, value] of Object.entries(req.query || {})) {
    if (key === 'key' || key === 't') continue;
    if (skipLite && key === 'lite') continue;
    if (typeof value === 'string') pairs.push([key, value]);
  }
  pairs.sort((a, b) => (a[0] === b[0] ? 0 : a[0] < b[0] ? -1 : 1));
  const qs = new URLSearchParams(pairs).toString();
  return apiPath + (qs ? '?' + qs : '');
}

async function refreshNewsApiMemo(limit) {
  try {
    const data = await localNewsList({ limit: String(limit), sort: 'new' });
    if (!data) return;
    NEWS_API_MEMO.set('/api/news?limit=' + limit + '&sort=new', {
      body: JSON.stringify(data),
      at: Date.now()
    });
    if (NEWS_API_MEMO.size >= 24) NEWS_API_MEMO.delete(NEWS_API_MEMO.keys().next().value);
  } catch (error) {
    /* پیش‌گرمایش نباید راه‌اندازی سرور را متوقف کند */
  }
}

async function warmNewsApiMemo() {
  for (const limit of [12, 9, 6]) await refreshNewsApiMemo(limit);
}

/* نسخهٔ سبک فهرست خبر (lite=1) برای نوار خبر: فقط فیلدهای لازم نوار؛
   متن کامل، منابع رسمی و برچسب‌ها فرستاده نمی‌شوند تا پاسخ چند برابر کوچک‌تر شود. */
function newsLiteBody(body) {
  try {
    const data = JSON.parse(body);
    if (data && Array.isArray(data.articles)) {
      data.articles = data.articles.map(a => ({
        slug: a.slug,
        title: a.title,
        category: a.category,
        categoryLabel: a.categoryLabel,
        publishedAt: a.publishedAt
      }));
      return JSON.stringify(data);
    }
  } catch (error) { /* همان بدنه */ }
  return body;
}

async function sendNewsApiProxy(req, res, apiPath) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, follow');
  const slugMatch = apiPath.match(/^\/api\/news\/(.+)$/);
  const isLite = String((req.query && req.query.lite) || '') === '1';
  const memoKey = slugMatch ? '' : newsApiMemoKey(req, apiPath);
  let memo = memoKey ? NEWS_API_MEMO.get(memoKey) : null;
  let memoBaseKey = '';
  if (!memo && isLite && memoKey) {
    memoBaseKey = newsApiMemoKey(req, apiPath, true);
    memo = memoBaseKey ? NEWS_API_MEMO.get(memoBaseKey) : null;
  }
  if (memo) {
    /* پاسخ کهنه هم بی‌درنگ می‌رود و تازه‌سازی در پس‌زمینه انجام می‌شود؛
       وگرنه اولین درخواست بعد از پایان TTL تا ۱۲ ثانیه منتظر ساخت پاسخ می‌ماند. */
    if (Date.now() - memo.at >= NEWS_API_MEMO_TTL) {
      const staleKey = memoBaseKey || memoKey;
      const lim = (/[?&]limit=(\d+)/.exec(staleKey) || [])[1] || '9';
      refreshNewsApiMemo(lim).catch(() => {});
    }
    res.setHeader('Cache-Control', 'public, max-age=180, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).send(isLite ? newsLiteBody(memo.body) : memo.body);
  }
  try {
    if (slugMatch) {
      let slug = slugMatch[1];
      try { slug = decodeURIComponent(slug); } catch (error) { /* همان مقدار خام */ }
      const data = await localNewsArticle(slug);
      if (data) {
        res.setHeader('Cache-Control', 'public, max-age=60');
        return res.status(200).send(JSON.stringify(data));
      }
    } else if (await db.countNewsArticles({})) {
      const data = await localNewsList(req.query || {});
      const body = JSON.stringify(data);
      if (memoKey) {
        NEWS_API_MEMO.set(memoKey, { body, at: Date.now() });
        if (NEWS_API_MEMO.size >= 24) NEWS_API_MEMO.delete(NEWS_API_MEMO.keys().next().value);
      }
      res.setHeader('Cache-Control', 'public, max-age=180, s-maxage=300, stale-while-revalidate=86400');
      return res.status(200).send(isLite ? newsLiteBody(body) : body);
    }
  } catch (error) {
    /* اگر دیتابیس خطا داد و نسخهٔ آماده داریم، همان را می‌فرستیم تا نوار خبر
       دیر یا خالی نماند؛ پروکسی قدیمی فقط آخرین راه است. */
    if (memo) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      return res.status(200).send(isLite ? newsLiteBody(memo.body) : memo.body);
    }
  }
  return proxyNewsApi(req, res, apiPath);
}

async function proxyNewsApi(req, res, apiPath) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query || {})) {
    if (key === 'key' || key === 't') continue;
    if (typeof value === 'string') params.set(key, value);
  }
  const target = apiPath + (params.toString() ? '?' + params.toString() : '');
  const isLite = String((req.query && req.query.lite) || '') === '1';
  const memoKey = apiPath === '/api/news' ? newsApiMemoKey(req, apiPath) : '';
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, follow');
  const cached = NEWS_PROXY_CACHE.get(target);
  if (cached && Date.now() - cached.at < NEWS_PROXY_TTL) {
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.status(200).send(isLite ? newsLiteBody(cached.body) : cached.body);
  }
  try {
    const data = await fetchNewsJson(target);
    const normalized = newsNormalizePayload(data);
    if (normalized && normalized.article && !Array.isArray(normalized.article.officialSources)) {
      normalized.article.officialSources = newsHasOfficialLink(normalized.article) ? [] : newsOfficialSourcesFor(normalized.article);
    }
    const body = JSON.stringify(normalized);
    NEWS_PROXY_CACHE.set(target, { body, at: Date.now() });
    if (memoKey) {
      NEWS_API_MEMO.set(memoKey, { body, at: Date.now() });
      if (NEWS_API_MEMO.size >= 24) NEWS_API_MEMO.delete(NEWS_API_MEMO.keys().next().value);
    }
    if (NEWS_PROXY_CACHE.size >= 24) NEWS_PROXY_CACHE.delete(NEWS_PROXY_CACHE.keys().next().value);
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.status(200).send(isLite ? newsLiteBody(body) : body);
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send(JSON.stringify({ error: 'news_unavailable' }));
  }
}

/* تصویرهای درون متن خبر هم اگر به دامنهٔ خبری اشاره کنند به تصویر محلی
   همان خبر تبدیل می‌شوند تا هیچ تصویر شکسته‌ای در صفحه نماند. */
function newsRewriteContent(html, coverPath) {
  return String(html || '').replace(
    /(<img\b[^>]*\bsrc=")(https?:\/\/(?:k1910a27p6m1-d\.space-z\.ai|preview-chat-[a-z0-9-]+\.space-z\.ai|localhost:3000)[^"]*)(")/gi,
    (match, before, url, after) => before + coverPath + after
  );
}

function newsFaDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
  } catch (error) {
    return String(iso).slice(0, 10);
  }
}

function newsFaNum(value) {
  return String(value == null ? '' : value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
}

async function fetchNewsJson(pathname) {
  let lastError = null;
  for (const origin of NEWS_API_ORIGINS) {
    const url = origin + pathname + (pathname.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(NEWS_API_KEY);
    const controller = new AbortController();
    /* سامانهٔ بیرونی وقتی در دسترس نیست تا ۹ ثانیه معطل می‌کرد و هر درخواست
       خبر را هم کند می‌کرد؛ با ۴ ثانیه سریع‌تر به مسیر جایگزین می‌رسیم. */
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
      if (!response.ok) {
        const error = new Error('news_api_' + response.status);
        error.status = response.status;
        throw error;
      }
      newsApiOrigin = origin;
      return await response.json();
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('news_api_unavailable');
}

function readNewsBase() {
  try {
    const stat = fs.statSync(NEWS_PAGE_FILE);
    if (newsBaseCache.mtimeMs !== stat.mtimeMs || newsBaseCache.bundle !== HOME_CSS_BUNDLE) {
      newsBaseCache = {
        mtimeMs: stat.mtimeMs,
        bundle: HOME_CSS_BUNDLE,
        html: inlineHomeCssBundle(fs.readFileSync(NEWS_PAGE_FILE, 'utf8'))
      };
    }
    return newsBaseCache.html;
  } catch (error) {
    return '';
  }
}

function newsCardTagsHtml(article, limit = 2) {
  const tags = (Array.isArray(article && article.tags) ? article.tags : newsTags(article || {})).slice(0, limit);
  if (!tags.length) return '';
  return '<div class="card-tags">' + tags.map((tag) =>
    '<a class="card-tag" href="' + newsEsc(tagPathFor(tag)) + '">#' + newsEsc(tag) + '</a>'
  ).join('') + '</div>';
}
function newsCardHtml(article) {
  const cover = newsCoverPath(article);
  const image = cover
    ? '<img class="thumb" src="' + newsEsc(cover) + '" alt="' + newsEsc(article.title) + '"' + imageSizeAttr(cover) + ' loading="lazy" decoding="async">'
    : '<div class="thumb" aria-hidden="true"></div>';
  return '<div class="card">' +
    '<a class="card-main" href="' + newsEsc(newsArticlePath(article.slug)) + '">' + image +
    '<div class="body"><span class="cat">' + newsEsc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
    '<h2>' + newsEsc(article.title) + '</h2>' +
    '<p>' + newsEsc(article.excerpt || '') + '</p>' +
    '<span class="meta"><span>' + newsEsc(newsFaDate(article.publishedAt)) + '</span>' +
    (article.readingTime ? '<span>' + newsFaNum(article.readingTime) + ' دقیقه مطالعه</span>' : '') + '</span></div></a>' +
    newsCardTagsHtml(article) + '</div>';
}

/* راهنماهای مرتبط با هر دستهٔ خبری: هم برای خواننده مفید است و هم مسیر خزش
   تازه‌ای از صفحه‌های خبر به مقاله‌های تحلیلی می‌سازد. */
const NEWS_RELATED_GUIDES = {
  'iran-austria': [
    ['/austria', 'راهنمای جامع زندگی و مهاجرت به اتریش'],
    ['/guide/immigration', 'مسیرهای اقامت و قوانین مهاجرت اتریش'],
    ['/articles', 'آرشیو مقاله‌های تحلیلی اتریش']
  ],
  economy: [
    ['/guide/work', 'بازار کار، حقوق و مالیات در اتریش'],
    ['/guide/living', 'هزینهٔ زندگی و بودجهٔ ماهانه در اتریش'],
    ['/articles', 'آرشیو مقاله‌های تحلیلی اتریش']
  ],
  immigration: [
    ['/guide/immigration', 'مسیرهای اقامت و قوانین مهاجرت اتریش'],
    ['/arrival/', 'خدمات پس از ورود به اتریش'],
    ['/assessment/', 'ارزیابی رایگان شرایط مهاجرت']
  ],
  top: [
    ['/austria', 'راهنمای جامع زندگی و مهاجرت به اتریش'],
    ['/guide/residence', 'اقامت دائم و شهروندی اتریش'],
    ['/articles', 'آرشیو مقاله‌های تحلیلی اتریش']
  ]
};

function newsGuideLinksHtml(article) {
  const links = NEWS_RELATED_GUIDES[article.category] || NEWS_RELATED_GUIDES.top;
  return '<section class="related-guides" style="margin:26px 0 6px;padding:16px 18px;border:1px solid #e2ded4;border-radius:14px;background:#fbf8f2">' +
    '<h2 style="margin:0 0 10px;font-size:16px">راهنمای مرتبط با این خبر</h2>' +
    '<ul style="margin:0;padding:0 18px 0 0;line-height:2.1;font-size:14px">' +
    links.map((pair) => '<li><a href="' + pair[0] + '" style="color:#0e5568;font-weight:700">' + newsEsc(pair[1]) + '</a></li>').join('') +
    '</ul>' +
    '<p style="margin:10px 0 0;font-size:12.5px;color:#5d6b70">خبرها گردآوری و بازنویسی خودکارند؛ برای تصمیم‌های مهاجرتی همیشه متن رسمی مرجع را هم بررسی کنید.</p>' +
    '</section>';
}

/* برچسب‌های موضوعی خبرهای تحریریه (۷ تا ۱۰ مورد) از روی عنوان، خلاصه و متن */
const NEWS_TAG_RULES = [
  [/تورم|گرانی|قیمت|هزینه/, 'تورم و گرانی اتریش'],
  [/ویزا|اقامت|پاسپورت|تابعیت|پناهند/, 'اقامت و ویزا'],
  [/مهاجر|پناهجو|دیپورت|اخراج/, 'سیاست مهاجرت اتریش'],
  [/کار|اشتغال|بیکاری|حقوق|کارمند/, 'بازار کار اتریش'],
  [/مالیات|بودجه|اقتصاد|بانک|یورو/, 'اقتصاد اتریش'],
  [/بیمار|درمان|سلامت|پزشک|بیمه/, 'سلامت و بیمه'],
  [/مدرسه|دانشگاه|تحصیل|دانشجو|آموزش/, 'آموزش در اتریش'],
  [/کودک|خانواده|مهد|کیتا/, 'خانواده و کودک'],
  [/مسکن|اجاره|خانه|آپارتمان/, 'مسکن و اجاره'],
  [/حمل.?و.?نقل|قطار|مترو|اتوبوس|ترافیک/, 'حمل و نقل اتریش'],
  [/پلیس|جرم|دستگیر|دادگاه|جنایت|حمله|تجاوز/, 'حوادث و امنیت'],
  [/آتش|سوخت|آتش.?نشان/, 'حوادث و امنیت'],
  [/انرژی|برق|گاز|نیروگاه|اقلیم|محیط.?زیست/, 'انرژی و محیط زیست'],
  [/فرهنگ|جشنواره|کنسرت|موزه|هنر/, 'فرهنگ و رویدادها'],
  [/ورزش|فوتبال|اسکی|المپیک/, 'ورزش اتریش'],
  [/ایران|ایرانی|تهران|سفارت/, 'ایران و اتریش'],
  [/وین|wien/, 'وین'],
  [/گراتس|graz/, 'گراتس'],
  [/لینتس|linz/, 'لینتس'],
  [/سالزبورگ|salzburg/, 'سالزبورگ'],
  [/تیرول|tirol|اینسبروک/, 'تیرول و اینسبروک'],
  [/کرنتن|kärnten|کلاگنفورت/, 'کرنتن'],
  [/اشتایرمارک|steiermark/, 'اشتایرمارک'],
  [/اتریش علیا|اوبراوسترایش/, 'اتریش علیا'],
  [/اتریش سفلی|نیدراوسترایش/, 'اتریش سفلی'],
  [/فورارلبرگ|vorarlberg/, 'فورارلبرگ'],
  [/بورگنلاند|burgenland/, 'بورگنلاند']
];
function newsTags(article) {
  const plain = String(article.content || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
  const text = `${article.title || ''} ${article.excerpt || ''} ${plain.slice(0, 2500)}`.toLowerCase();
  const tags = [];
  const seen = new Set();
  const push = (t) => { const v = String(t || '').trim(); if (v && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); tags.push(v); } };
  for (const [re, tag] of NEWS_TAG_RULES) if (re.test(text)) push(tag);
  push(article.categoryLabel || 'اخبار اتریش');
  push('اخبار اتریش');
  for (const fallback of ['مهاجرت به اتریش', 'زندگی در اتریش', 'اخبار روز اتریش']) { if (tags.length >= 7) break; push(fallback); }
  return tags.slice(0, 10);
}
function newsTagsHtml(article) {
  const tags = newsTags(article);
  return '<section id="news-tags" style="margin:26px 0 6px;padding:18px 20px;border:1px solid #e2ded4;border-radius:14px;background:#fff">' +
    '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px">' +
    '<h2 style="margin:0;font-size:16px">برچسب‌ها و موضوعات این خبر</h2>' +
    '<span style="border-radius:99px;background:#f6e7c8;color:#8a4b12;padding:4px 11px;font-size:11px;font-weight:800">#اتریش‌نشین</span></div>' +
    '<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px">' +
    tags.map((t) => '<a href="' + escAttr(tagPathFor(t)) + '" style="border:1px solid #e2ded4;border-radius:99px;background:#fbf8f2;color:#0e5568;padding:6px 12px;font-size:12.5px;font-weight:700;text-decoration:none">#' + newsEsc(t) + '</a>').join('') +
    '</div></section>';
}

/* ---------------- صفحهٔ برچسب‌ها: /tag/<برچسب> ---------------- */
function tagKeyOf(value) {
  return String(value || '')
    .replace(/\u200c/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
function tagPathFor(tag) {
  return '/tag/' + encodeURIComponent(String(tag || '').trim());
}

/* نوار بالای سایت (تیتر خبری و منو) در همهٔ صفحه‌ها ثابت می‌ماند، به‌جز
   صفحهٔ اصلی. اسکریپت خودش صفحهٔ اصلی را تشخیص می‌دهد. */
function withStickyNav(html) {
  if (html.includes('otrish-sticky-nav-20261212.js') || html.includes('/assets/otrish-runtime')) return html;
  const src = '/assets/otrish-sticky-nav-20261212.js?v=20261212a';
  const head = html.indexOf('</head>');
  if (head !== -1) {
    return html.slice(0, head) + '<script src="' + src + '" defer></script>' + html.slice(head);
  }
  const idx = html.lastIndexOf('</body>');
  if (idx === -1) return html;
  return html.slice(0, idx) + '<script src="' + src + '" defer></script>' + html.slice(idx);
}

/* کادر اینستاگرام در همهٔ مقاله‌ها (/article/...)؛ متن کادر از تیتر همان مقاله ساخته
   می‌شود و در صفحه‌های دیگر چیزی اضافه نمی‌شود. */
function withInstagramSlider(html, pathname) {
  const clean = String(pathname || '').replace(/\/+$/, '');
  if (!/^\/article\/[^/]+$/.test(clean)) return html;
  if (html.includes('otrish-instagram-banner-20261212.js')) return html;
  const src = '/assets/otrish-instagram-banner-20261212.js?v=20261212e';
  /* در <head> می‌نشیند؛ صفحهٔ اپ بدنه را دوباره می‌سازد و اسکریپت انتهای
     body اجرا نمی‌شد. */
  const head = html.indexOf('</head>');
  if (head !== -1) {
    return html.slice(0, head) + '<script src="' + src + '" defer></script>' + html.slice(head);
  }
  const idx = html.lastIndexOf('</body>');
  if (idx === -1) return html;
  return html.slice(0, idx) + '<script src="' + src + '" defer></script>' + html.slice(idx);
}

/* کش کوتاه صفحه‌های برچسب (دو دقیقه) تا هر بازدید، ساخت دوباره نخواهد. */
const tagPageCache = new Map();

/* برچسب‌های خواسته‌شدهٔ کارفرما؛ برچسب انگلیسی به معادل فارسی جست‌وجو می‌شود. */
const TAG_CURATED = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'tag-curated.json'), 'utf8'));
  } catch (error) { return { groups: {}, aliases: {} }; }
})();
const TAG_ALIASES = TAG_CURATED.aliases || {};

/* فهرست کامل برچسب‌های واقعی سایت (با تعداد مقاله) برای صفحهٔ /tag. */
const TAG_INDEX_ROWS = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'tag-index.json'), 'utf8'));
    return (raw.tags || []).map((row) => ({ tag: String(row.tag || '').trim(), count: Number(row.count) || 0 })).filter((row) => row.tag);
  } catch (error) { return []; }
})();

/* اگر هیچ مقاله‌ای این برچسب را نداشت، مقاله‌های مرتبط با کلمات همان برچسب
   را نشان بده تا صفحهٔ /tag خالی و بی‌فایده نماند. */
function tagSearchArticles(rawTag, limit = 30) {
  const norm = (value) => String(value || '')
    .replace(/\u200c/g, ' ').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const phrase = norm(TAG_ALIASES[String(rawTag || '').trim()] || rawTag);
  if (!phrase) return [];
  const words = phrase.split(' ').filter((word) => word.length > 2);
  const rows = [];
  for (const article of Object.values(ARTICLE_SNAPSHOTS)) {
    const hay = norm([article.title, article.h1, article.description, (article.keywords || []).join(' '), article.body].join(' '));
    let score = 0;
    if (hay.includes(phrase)) score += 10;
    for (const word of words) if (hay.includes(word)) score += 2;
    if (score > 0) rows.push({ article, score });
  }
  return rows
    .sort((a, b) => b.score - a.score || String(b.article.published || '').localeCompare(String(a.article.published || '')))
    .slice(0, limit)
    .map((row) => row.article);
}
function tagMatchesAny(list, key) {
  return (Array.isArray(list) ? list : []).some((tag) => tagKeyOf(tag) === key);
}
function tagCardHtml(href, image, kind, title, text) {
  return '<a class="card" href="' + escAttr(href) + '">' +
    '<img class="thumb" src="' + escAttr(image) + '" alt="' + escAttr(title) + '"' + imageSizeAttr(image) + ' loading="lazy" decoding="async">' +
    '<div class="body"><span class="cat">' + escAttr(kind) + '</span><h2>' + escAttr(title) + '</h2>' +
    '<p>' + escAttr(String(text || '').replace(/<[^>]+>/g, ' ').slice(0, 150)) + '</p></div></a>';
}

async function renderTagPage(rawTag) {
  const key = tagKeyOf(rawTag);
  if (!key) return null;
  const base = readNewsBase();
  if (!base) return null;

  const articles = Object.values(ARTICLE_SNAPSHOTS)
    .filter((article) => tagMatchesAny(article.tags, key))
    .sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')))
    .slice(0, 60);
  /* خواندن خبر نباید صفحهٔ برچسب را دقیقه‌ها معلق نگه دارد؛ حداکثر ۳ ثانیه. */
  const newsRows = await Promise.race([
    db.listNewsArticles({ limit: 400, status: 'published' }).catch(() => []),
    new Promise((resolve) => setTimeout(() => resolve([]), 3000))
  ]);
  const news = (newsRows || [])
    .filter((row) => tagMatchesAny(newsTags(row), key))
    .sort((a, b) => Number(b.publishedAt || 0) - Number(a.publishedAt || 0))
    .slice(0, 40);

  let label = '';
  for (const article of articles) {
    const hit = (article.tags || []).find((tag) => tagKeyOf(tag) === key);
    if (hit) { label = hit; break; }
  }
  if (!label) {
    for (const row of news) {
      const hit = newsTags(row).find((tag) => tagKeyOf(tag) === key);
      if (hit) { label = hit; break; }
    }
  }
  if (!label) label = String(rawTag || '').trim();

  /* صفحهٔ برچسب نباید خالی بماند: اگر برچسب در هیچ مقاله‌ای نبود، نزدیک‌ترین
     مقاله‌ها؛ اگر هیچ کلمه‌ای هم پیدا نشد، تازه‌ترین مقاله‌ها. */
  let related = (articles.length + news.length) ? [] : tagSearchArticles(rawTag, 30);
  let relatedTitle = 'مطالب مرتبط';
  if (!articles.length && !news.length && !related.length) {
    related = Object.values(ARTICLE_SNAPSHOTS)
      .sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')))
      .slice(0, 12);
    relatedTitle = 'تازه‌ترین مقاله‌های اتریش‌نشین';
  }

  const total = articles.length + news.length + related.length;
  /* شمارش واقعی: مقاله‌ها و خبرهایی که همین برچسب را دارند. مطالب «مرتبط» که
     جای خالی را پر می‌کنند محتوای خودِ برچسب نیستند و نباید صفحه را ایندکس‌پذیر کنند. */
  const realTotal = articles.length + news.length;
  const path = tagPathFor(label);
  const title = 'برچسب «' + label + '»؛ مقاله‌ها و اخبار مرتبط | اتریش‌نشین';
  const description = 'همهٔ مقاله‌ها و خبرهای اتریش‌نشین با برچسب ' + label + ' — ' + total +
    ' مورد دربارهٔ اقامت، کار، تحصیل، مسکن، مالیات و زندگی در اتریش.';

  const articlesHtml = articles.length
    ? '<h2 style="margin:30px 0 14px;font-size:19px;color:#102a2e">مقاله‌ها <span style="font-size:13px;color:#7b8a8e">(' + articles.length + ')</span></h2>' +
      '<div class="grid">' + articles.map((article) => tagCardHtml(
        '/article/' + encodeURIComponent(article.slug || ''),
        article.image || '/assets/news/vienna-skyline.webp',
        'مقاله',
        article.title || '',
        article.description || ''
      )).join('') + '</div>'
    : '';
  const newsHtml = news.length
    ? '<h2 style="margin:34px 0 14px;font-size:19px;color:#102a2e">اخبار <span style="font-size:13px;color:#7b8a8e">(' + news.length + ')</span></h2>' +
      '<div class="grid">' + news.map((row) => tagCardHtml(
        '/news/' + encodeURIComponent(row.slug || ''),
        newsCoverPath(row),
        row.categoryLabel || 'اخبار اتریش',
        row.title || '',
        row.excerpt || ''
      )).join('') + '</div>'
    : '';
  const relatedHtml = related.length
    ? '<h2 style="margin:34px 0 14px;font-size:19px;color:#102a2e">' + relatedTitle + ' <span style="font-size:13px;color:#7b8a8e">(' + related.length + ')</span></h2>' +
      '<div class="grid">' + related.map((article) => tagCardHtml(
        '/article/' + encodeURIComponent(article.slug || ''),
        article.image || '/assets/news/vienna-skyline.webp',
        'مقاله',
        article.title || '',
        article.description || ''
      )).join('') + '</div>'
    : '';
  const emptyHtml = total
    ? ''
    : '<p style="margin:26px 0;padding:18px 20px;border:1px solid #e3ddd3;border-radius:14px;background:#fff;color:#5a6c70;font-size:13.5px">هنوز مطلبی با این برچسب ثبت نشده است. ' +
      '<a href="/articles" style="color:#9e1b22;font-weight:700">آرشیو مقاله‌ها</a> را ببینید.</p>';

  const main = '<main id="news-main"><div id="news-page">' +
    '<nav class="crumbs" aria-label="مسیر صفحه"><a href="/">صفحه اصلی</a><span>/</span><a href="/articles">مقالات</a><span>/</span><span>' + escAttr(label) + '</span></nav>' +
    '<section class="hero"><span class="badge">#' + escAttr(label) + '</span>' +
    '<h1>همهٔ مطالب با برچسب «' + escAttr(label) + '»</h1>' +
    '<p>مقاله‌ها و خبرهای مرتبط با این برچسب، یک‌جا و به ترتیب تازگی. برای دیدن همهٔ موضوع‌ها به <a href="/articles" style="color:#9e1b22;font-weight:700">آرشیو مقالات</a> یا <a href="/news" style="color:#9e1b22;font-weight:700">اخبار اتریش</a> برگردید.</p></section>' +
    articlesHtml + newsHtml + relatedHtml + emptyHtml +
    '</div></main>';

  let html = base;
  html = html.replace(/<main id="news-main">[\s\S]*?<\/main>/, () => main);
  html = html.replace(/<script src="\/assets\/otrish-news\.js[^"]*"[^>]*><\/script>\s*/, '');
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + escAttr(title) + '</title>');
  html = html.replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + escAttr(description) + '">');
  html = html.replace(/<meta name="robots" content="[^"]*">/, () => '<meta name="robots" content="' + (realTotal >= 3 ? 'index,follow,max-image-preview:large' : 'noindex,follow') + '">');
  html = html.replace(/<link rel="canonical" href="[^"]*">/, () => '<link rel="canonical" href="https://otrish-iran.ir' + escAttr(path) + '">');
  html = html.replace(/<meta property="og:title" content="[^"]*">/, () => '<meta property="og:title" content="' + escAttr(title) + '">');
  html = html.replace(/<meta property="og:description" content="[^"]*">/, () => '<meta property="og:description" content="' + escAttr(description) + '">');
  html = html.replace(/<meta property="og:url" content="[^"]*">/, () => '<meta property="og:url" content="https://otrish-iran.ir' + escAttr(path) + '">');
  return html;
}

/* ---------------- فهرست همهٔ برچسب‌ها: /tag ---------------- */
const TAG_GROUP_TITLES = {
  base: 'اتریش؛ کلیات و دانستنی‌ها',
  immigration: 'مهاجرت، اقامت و ویزا',
  life: 'زندگی و هزینه‌ها در اتریش',
  vienna: 'شهر وین',
  salzburg: 'شهر سالزبورگ',
  graz: 'شهر گراتس',
  innsbruck: 'اینسبروک و کوهستان',
  linz: 'شهر لینتس',
  tourism: 'گردشگری و سفر',
  work: 'کار و بازار کار',
  study: 'تحصیل و دانشگاه',
  culture: 'فرهنگ و مردم',
  news: 'اخبار',
  facts: 'حقایق و پرسش‌های پرتکرار'
};

let tagIndexPageCache = null;

function tagChipList(tags) {
  return '<ul style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px;padding:0;list-style:none">' +
    tags.map((tag) => '<li style="margin:0"><a style="display:inline-block;padding:7px 12px;border-radius:999px;background:#fff;border:1px solid #cfdfe3;color:#0e5568;font-size:13px;line-height:1.5;text-decoration:none" href="' +
      escAttr(tagPathFor(tag)) + '" rel="tag">' + escAttr(tag) + '</a></li>').join('') +
    '</ul>';
}

function renderTagIndexPage() {
  if (tagIndexPageCache && tagIndexPageCache.exp > Date.now()) return tagIndexPageCache.html;
  const base = readNewsBase();
  if (!base) return null;

  const groups = TAG_CURATED.groups || {};
  const curatedSeen = new Set();
  let sections = '';
  for (const [key, title] of Object.entries(TAG_GROUP_TITLES)) {
    const tags = (groups[key] || []).filter((tag) => {
      const norm = tagKeyOf(tag);
      if (curatedSeen.has(norm)) return false;
      curatedSeen.add(norm);
      return true;
    });
    if (!tags.length) continue;
    sections += '<h2 style="margin:30px 0 12px;font-size:18px;color:#102a2e">' + escAttr(title) + '</h2>' + tagChipList(tags);
  }

  const rest = TAG_INDEX_ROWS.filter((row) => !curatedSeen.has(tagKeyOf(row.tag))).map((row) => row.tag);
  const total = curatedSeen.size + rest.length;
  const restHtml = rest.length
    ? '<h2 style="margin:38px 0 12px;font-size:18px;color:#102a2e">همهٔ برچسب‌ها <span style="font-size:13px;color:#7b8a8e">(' + rest.length + ')</span></h2>' + tagChipList(rest)
    : '';

  const main = '<main id="news-main"><div id="news-page">' +
    '<nav class="crumbs" aria-label="مسیر صفحه"><a href="/">صفحه اصلی</a><span>/</span><a href="/articles">مقالات</a><span>/</span><span>برچسب‌ها</span></nav>' +
    '<section class="hero"><span class="badge">#برچسب‌ها</span>' +
    '<h1>همهٔ برچسب‌های اتریش‌نشین</h1>' +
    '<p>موضوع‌های سایت، دسته‌بندی‌شده. هر برچسب را بزنید تا مقاله‌ها و خبرهای همان موضوع را ببینید. ' +
    'در مجموع ' + total + ' برچسب.</p></section>' +
    sections + restHtml +
    '</div></main>';

  let html = base;
  html = html.replace(/<main id="news-main">[\s\S]*?<\/main>/, () => main);
  html = html.replace(/<script src="\/assets\/otrish-news\.js[^"]*"[^>]*><\/script>\s*/, '');
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => '<title>همهٔ برچسب‌ها و موضوع‌های اتریش‌نشین | اتریش‌نشین</title>');
  html = html.replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="فهرست همهٔ برچسب‌های سایت اتریش‌نشین: مهاجرت، اقامت، کار، تحصیل، مسکن، مالیات، شهرها و زندگی در اتریش.">');
  /* فهرست برچسب‌ها صفحهٔ ناوبری است، نه صفحهٔ جست‌وجو: ایندکس نشود ولی پیوندها دنبال شوند. */
  html = html.replace(/<meta name="robots" content="[^"]*">/, () => '<meta name="robots" content="noindex,follow,max-image-preview:large">');
  html = html.replace(/<link rel="canonical" href="[^"]*">/, () => '<link rel="canonical" href="https://otrish-iran.ir/tag">');
  html = html.replace(/<meta property="og:title" content="[^"]*">/, () => '<meta property="og:title" content="همهٔ برچسب‌های اتریش‌نشین">');
  html = html.replace(/<meta property="og:description" content="[^"]*">/, () => '<meta property="og:description" content="فهرست همهٔ برچسب‌های موضوعی اتریش‌نشین: مهاجرت، اقامت، کار، تحصیل، مسکن، مالیات و شهرهای اتریش. هر برچسب مقاله‌های همان موضوع را نشان می‌دهد.">');
  html = html.replace(/<meta property="og:url" content="[^"]*">/, () => '<meta property="og:url" content="https://otrish-iran.ir/tag">');

  tagIndexPageCache = { html, exp: Date.now() + 600000 };
  return html;
}

function newsArticleBodyHtml(article, related) {
  const cover = newsCoverPath(article);
  const content = newsRewriteContent(article.content, cover);
  const source = article.sourceUrl
    ? '<a href="' + newsEsc(article.sourceUrl) + '" target="_blank" rel="noopener nofollow">' + newsEsc(article.sourceName || 'منبع خبر') + '</a>'
    : newsEsc(article.sourceName || 'سامانه خبری اتریش‌نشین');
  const officialRelated = article.relatedOfficialSource || newsRelatedOfficialSource(article);
  const officialSecond = officialRelated && officialRelated.url
    ? ' · <a href="' + newsEsc(officialRelated.url) + '" target="_blank" rel="noopener">منبع رسمی مرتبط: ' + newsEsc(officialRelated.name || 'منبع رسمی اتریش') + '</a>'
    : '';
  return '<a class="back" href="/news">← بازگشت به همهٔ اخبار</a>' +
    '<article class="article-head"><span class="cat">' + newsEsc(article.categoryLabel || 'اخبار اتریش') + '</span>' +
    '<h1>' + newsEsc(article.title) + '</h1>' +
    '<span class="meta"><span>تاریخ انتشار: ' + newsEsc(newsFaDate(article.publishedAt)) + ' (' + newsEsc(String(article.publishedAt || '').slice(0, 10)) + ')</span>' +
    '<span>آخرین بررسی و به‌روزرسانی: ' + newsEsc(newsFaDate(article.updatedAt || article.publishedAt)) + '</span>' +
    (article.readingTime ? '<span>' + newsFaNum(article.readingTime) + ' دقیقه مطالعه</span>' : '') +
    (article.views ? '<span>' + newsFaNum(article.views) + ' بازدید</span>' : '') +
    '</span></article>' +
    (cover ? '<img class="article-cover" src="' + newsEsc(cover) + '" alt="' + newsEsc(article.title) + '"' + imageSizeAttr(cover) + ' loading="eager" decoding="async" fetchpriority="high">' : '') +
    (article.excerpt ? '<div class="news-summary" style="margin:0 0 18px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#f4fafb;font-size:14.5px;line-height:2;color:#1f3d46"><strong>خلاصهٔ خبر:</strong> ' + newsEsc(article.excerpt) + '</div>' : '') +
    '<div class="article-body">' + insertInArticleBody(content || '<p>' + newsEsc(article.excerpt || '') + '</p>', newsInlineRelatedHtml(article, related)) + '</div>' +
    '<p class="source">منبع: ' + source + officialSecond + ' — گردآوری و بازنویسی: سامانه خبری خودکار اتریش‌نشین</p>' +
    '<div class="otr-author-editorial-links otr-news-author" style="background:#fffdf9;border:1px solid #e3ddd3;border-radius:16px;padding:14px 18px;margin:18px 0 0">' +
    '<p style="margin:0;font-size:13px;line-height:2;color:#5b6b71"><strong style="color:#102a2e">نویسنده و روش کار:</strong> <a href="/author" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">صفحهٔ نویسنده و تحریریهٔ اتریش‌نشین</a> · <a href="/editorial" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">تحریریه و روش کار</a></p>' +
    '</div>' +
    newsOfficialSourcesHtml(article) +
    newsTagsHtml(article) +
    newsGuideLinksHtml(article) +
    (related && related.length
      ? '<section class="related"><h2>اخبار مرتبط</h2><div class="grid">' + related.map(newsCardHtml).join('') + '</div></section>'
      : '');
}

/* عنوان SERP خبرها باید ۵۰ تا ۶۰ کاراکتر باشد؛ H1 (تیتر کامل) دست‌نخورده می‌ماند. */
function newsSerpTitle(rawTitle) {
  const suffix = ' | اخبار اتریش';
  let base = String(rawTitle || '').replace(/\s+/g, ' ').trim() || 'اخبار اتریش';
  if ([...base].length + [...suffix].length > 60) {
    const room = 60 - [...suffix].length;
    base = [...base].slice(0, room).join('').replace(/\s+\S*$/, '').replace(/[،؛,:;.\-–—|]+$/, '').trim();
  }
  let out = base + suffix;
  if ([...out].length < 50) {
    const extras = [' | اخبار اتریش و مهاجرت', ' | اخبار و تحلیل اتریش', ' | اخبار اتریش امروز', ' | اتریش‌نشین', ' | اخبار اتریش، مهاجرت، کار و زندگی در اتریش‌نشین'];
    for (const extra of extras) {
      const candidate = base + extra;
      if ([...candidate].length >= 50 && [...candidate].length <= 60) { out = candidate; break; }
    }
  }
  if ([...out].length < 50) out = base + ' | اخبار اتریش، مهاجرت، کار و زندگی در اتریش‌نشین';
  return [...out].length > 60 ? [...out].slice(0, 60).join('').replace(/\s+\S*$/, '').trim() : out;
}

const newsTextOnly = (value) => String(value || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/* توضیح متای خبرها باید ۱۲۰ تا ۱۶۵ کاراکتر باشد؛ اگر خلاصه کوتاه بود، از متن
   خود خبر تکمیل می‌شود تا توضیح یکتا و معنادار بماند. */
function newsMetaDescription(article) {
  let desc = newsTextOnly(article.excerpt) || (newsTextOnly(article.title) + '.');
  if ([...desc].length < 120) {
    const sentences = newsTextOnly(article.content).split(/(?<=[.!؟])\s+/).filter(Boolean);
    for (const sentence of sentences) {
      if ([...desc].length >= 120) break;
      if (desc.includes(sentence)) continue;
      const candidate = (desc + ' ' + sentence).trim();
      if ([...candidate].length > 165) {
        const room = 164 - [...desc].length;
        if (room > 20) desc = (desc + ' ' + [...sentence].slice(0, room).join('').replace(/\s+\S*$/, '')).trim();
        break;
      }
      desc = candidate;
    }
  }
  if ([...desc].length < 120) {
    desc = (desc + ' جزئیات این خبر و پیامدهای آن برای مقیمان و متقاضیان اتریش را در ادامه بخوانید.').trim();
  }
  if ([...desc].length < 120) {
    desc = (desc + ' برای آگاهی از جزئیات و پیامدهای این رویداد، ادامهٔ گزارش را بخوانید.').trim();
  }
  if ([...desc].length > 165) {
    let cut = [...desc].slice(0, 164).join('').replace(/\s+\S*$/, '').replace(/[،؛,:;.\-–—]+$/, '').trim();
    if ([...cut].length < 120) cut = [...desc].slice(0, 165).join('');
    desc = cut + '…';
  }
  return desc;
}

function renderNewsArticlePage(article, related) {
  let html = readNewsBase();
  if (!html) return '';
  const title = article.title || 'خبر';
  const seoTitle = newsSerpTitle(title);
  const desc = newsMetaDescription(article);
  const canonical = NEWS_SITE + newsArticlePath(article.slug || '');
  const cover = newsCoverAbs(article);

  html = html.replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + newsEsc(seoTitle) + '</title>');
  const setContent = (pattern, value) => { html = html.replace(pattern, (m, a, b) => a + value + b); };
  setContent(/(<meta name="description" content=")[^"]*(")/i, newsEsc(desc));
  setContent(/(<link rel="canonical" href=")[^"]*(")/i, canonical);
  setContent(/(<meta property="og:type" content=")[^"]*(")/i, 'article');
  setContent(/(<meta property="og:title" content=")[^"]*(")/i, newsEsc(seoTitle));
  setContent(/(<meta property="og:description" content=")[^"]*(")/i, newsEsc(desc));
  setContent(/(<meta property="og:url" content=")[^"]*(")/i, canonical);
  if (cover) setContent(/(<meta property="og:image" content=")[^"]*(")/i, newsEsc(cover));

  const relatedOfficial = article.relatedOfficialSource || newsRelatedOfficialSource(article);
  const citedOfficial = [
    ...(Array.isArray(article.officialSources) && article.officialSources.length
      ? article.officialSources.map((s) => s.url)
      : (article.sourceUrl && isOfficialAustriaUrl(article.sourceUrl) ? [article.sourceUrl] : [])),
    ...(relatedOfficial && relatedOfficial.url ? [relatedOfficial.url] : [])
  ].filter((u, i, arr) => u && arr.indexOf(u) === i);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: desc,
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || article.publishedAt || undefined,
    articleSection: article.categoryLabel || 'اخبار اتریش',
    inLanguage: 'fa-IR',
    url: canonical,
    mainEntityOfPage: canonical,
    isAccessibleForFree: true,
    image: [cover],
    author: BRAND_ORG,
    publisher: BRAND_ORG,
    ...(citedOfficial.length ? { citation: citedOfficial } : {}),
    ...(article.sourceUrl ? { isBasedOn: article.sourceUrl } : {})
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: NEWS_SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'اخبار اتریش', item: NEWS_SITE + '/news' },
      { '@type': 'ListItem', position: 3, name: title }
    ]
  };

  /* مسیر راهنمای دیدنی صفحه: خانه › اخبار اتریش › تیتر خبر */
  const crumbsHtml = '<nav class="crumbs" aria-label="مسیر صفحه">' +
    '<a href="/">صفحه اصلی</a><span>/</span>' +
    '<a href="/news">اخبار اتریش</a><span>/</span>' +
    '<span>' + newsEsc(title) + '</span></nav>';
  html = html.replace(/<nav class="crumbs"[^>]*>[\s\S]*?<\/nav>/, () => crumbsHtml);

  const absCover = cover;
  /* اندازهٔ واقعی تصویرهای محلی اخبار تا اعلان‌های اشتراک‌گذاری درست باشد. */
  const coverDims = /vienna-skyline\.webp$/.test(cover) ? { width: 1376, height: 768 } : { width: 1200, height: 896 };
  html = html.replace(/[ \t]*<link[^>]+hreflang="[^"]*"[^>]*>\s*/gi, '');
  const headExtra =
    '<link rel="alternate" hreflang="fa" href="' + newsEsc(canonical) + '">' +
    '<link rel="alternate" hreflang="x-default" href="' + newsEsc(canonical) + '">' +
    '<meta name="twitter:title" content="' + newsEsc(seoTitle) + '">' +
    '<meta name="twitter:description" content="' + newsEsc(desc) + '">' +
    '<meta name="twitter:image" content="' + newsEsc(absCover) + '">' +
    '<meta property="og:image:width" content="' + coverDims.width + '">' +
    '<meta property="og:image:height" content="' + coverDims.height + '">' +
    (article.categoryLabel ? '<meta property="article:section" content="' + newsEsc(article.categoryLabel) + '">' : '') +
    (article.publishedAt ? '<meta property="article:published_time" content="' + newsEsc(article.publishedAt) + '">' : '') +
    (article.publishedAt ? '<meta property="article:modified_time" content="' + newsEsc(article.publishedAt) + '">' : '') +
    '<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/<\//g, '<\\/') + '</script>' +
    '<script type="application/ld+json">' + JSON.stringify(breadcrumbLd).replace(/<\//g, '<\\/') + '</script>';
  html = html.replace('</head>', () => headExtra + '</head>');

  /* در صفحهٔ خبر، بخش معرفی فهرست برداشته می‌شود تا فقط یک تیتر اصلی بماند. */
  html = html.replace(/<section class="hero">[\s\S]*?<\/section>/, '');
  /* متن معرفی فهرست خبر در صفحهٔ هر خبر تکرار می‌شد؛ از صفحهٔ خبر برداشته می‌شود. */
  html = html.replace(/<p class="news-seo-intro"[\s\S]*?<\/p>/, '');
  html = html.replace('<div id="news-list">', '<div id="news-list" hidden>');
  html = html.replace('<div id="news-article" hidden></div>',
    () => '<div id="news-article" data-prerendered="1">' + newsArticleBodyHtml(article, related) + '</div>');
  /* تصویرهایی که alt ندارند یا خالی دارند با تیتر خبر برچسب می‌گیرند (دسترس‌پذیری و سئو). */
  html = html.replace(/<img\b(?![^>]*\balt=)/g, '<img alt="' + newsEsc(title) + '"');
  html = html.replace(/<img\b([^>]*?)\balt=(["'])\s*\2/g, '<img$1alt=$2' + newsEsc(title) + '$2');
  return html;
}

function newsErrorPage(title, message, status) {
  return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + newsEsc(title) + ' | اخبار اتریش</title>' +
    '<meta name="robots" content="noindex,follow">' +
    '<link rel="canonical" href="' + NEWS_SITE + '/news">' +
    '<style>body{margin:0;font-family:Vazirmatn,Tahoma,system-ui,sans-serif;background:#f7f4ee;color:#0b2933;' +
    'display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}' +
    'a{color:#9e1b22;font-weight:700}</style></head><body><div><h1 style="font-size:22px">' +
    newsEsc(title) + '</h1><p style="color:#5d6b70">' + newsEsc(message) + '</p>' +
    '<p><a href="/news">همهٔ اخبار اتریش</a> · <a href="/">صفحه اصلی</a></p></div></body></html>';
}

const NEWS_LIST_TTL = 10 * 60 * 1000;
let newsListCache = { entry: null, at: 0 };

/* فهرست خبرها روی سرور ساخته می‌شود تا گوگل بدون اجرای جاوااسکریپت هم
   لینک ۱۲ خبر اول را در HTML اولیه ببیند. */
/* ساخت صفحهٔ اخبار از سامانهٔ خبری گاهی ۲۰ ثانیه طول می‌کشد. نسخهٔ کش‌شده
   همیشه فوراً سرو می‌شود و نسخهٔ تازه در پس‌زمینه ساخته می‌شود تا کاربر و
   خزنده پشت کوئری کند نمانند. */
let newsListBuilding = null;

async function buildNewsListPage() {
  const base = readNewsBase();
  if (!base) return null;
  let html = base;
  try {
    /* یک کوئری برای هر دو کار: ۱۲ کارت تازه و آرشیو؛ قبلاً دو کوئری جدا
       زده می‌شد. سقف از ۵۰۰ به ۶۰ آمد تا ساخت صفحه سبک بماند. */
    const data = await localNewsList({ limit: 60, page: 1, sort: 'new' });
    const allNewsData = (data.articles || []).filter((a) => a && a.slug && a.title);
    const articles = allNewsData.slice(0, 12);
    try {
      const allNews = allNewsData;
      if (allNews.length > 12) {
        const archiveHtml = '<section id="news-archive" aria-labelledby="news-archive-title" style="max-width:1180px;margin:28px auto 8px;padding:0 16px">' +
          '<h2 id="news-archive-title" style="font-size:17px;margin:0 0 10px;color:#102a2e">آرشیو کامل اخبار اتریش</h2>' +
          '<ul style="list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:2px 20px">' +
          allNews.map((a) => '<li><a href="' + newsEsc(newsArticlePath(a.slug)) + '" style="display:block;padding:6px 0;font-size:12.5px;line-height:1.9;color:#0e5568;text-decoration:none;border-bottom:1px dashed #e7e7e7">' +
            newsEsc(a.title) + ' <span style="color:#8a9a9f;font-size:10.5px;white-space:nowrap">' + newsEsc(newsFaDate(a.publishedAt) || '') + '</span></a></li>').join('') +
          '</ul></section>';
        html = html.replace('</main>', archiveHtml + '</main>');
      }
    } catch (error) {
      /* اگر آرشیو خوانده نشد، صفحهٔ فهرست بدون آن سرو می‌شود */
    }
    if (articles.length) {
      const freshCards = articles.map(newsCardHtml).join('');
      const gridRe = /(<div class="grid" id="news-grid"[^>]*>)[\s\S]*?(<\/div>\s*<div class="more">)/;
      if (gridRe.test(html)) {
        html = html.replace(gridRe, (match, open, close) => open + freshCards + close);
      } else {
        html = html.replace(
          /<div class="skeleton"><\/div>\s*<div class="skeleton"><\/div>\s*<div class="skeleton"><\/div>/,
          () => freshCards
        );
      }
      const itemList = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'اخبار اتریش',
        itemListElement: articles.map((article, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: NEWS_SITE + newsArticlePath(article.slug),
          name: article.title
        }))
      };
      html = html.replace('</head>', () => {
        const listBreadcrumb = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: NEWS_SITE + '/' },
            { '@type': 'ListItem', position: 2, name: 'اخبار اتریش', item: NEWS_SITE + '/news' }
          ]
        };
        return '<script type="application/ld+json">' + JSON.stringify(itemList).replace(/<\//g, '<\\/') + '</script>' +
          '<script type="application/ld+json">' + JSON.stringify(listBreadcrumb).replace(/<\//g, '<\\/') + '</script></head>';
      });
    }
  } catch (error) {
    /* اگر سامانهٔ خبری پاسخ نداد، صفحهٔ پایه با بارگذاری مرورگری سرو می‌شود. */
    html = base;
  }
  const entry = makeHtmlEntry(html);
  newsListCache = { entry, at: Date.now() };
  return entry;
}

function startNewsListBuild() {
  if (newsListBuilding) return newsListBuilding;
  newsListBuilding = buildNewsListPage()
    .catch((error) => {
      console.warn('[news] list build failed:', error && error.message);
      return newsListCache.entry;
    })
    .finally(() => { newsListBuilding = null; });
  return newsListBuilding;
}

async function renderNewsListPage() {
  const stale = !newsListCache.entry || Date.now() - newsListCache.at > NEWS_LIST_TTL;
  if (!newsListCache.entry) return startNewsListBuild();
  if (stale) startNewsListBuild();
  return newsListCache.entry;
}

let mainSitemapCache = { xml: '', at: 0 };

/* نقشهٔ اصلی سایت + همهٔ صفحه‌های خبری: خبرهای تازه به نقشهٔ اصلی هم اضافه
   می‌شوند تا مستقل از نقشهٔ خبری، زودتر کشف و خزش شوند. */
let mainSitemapBuilding = null;

/* ساخت نقشه در پس‌زمینه: درخواست گوگل روی ساخت کند معطل نمی‌ماند.
   پس از هر انتشار، اولین درخواستِ نقشه پیش‌تر تا ۶۰ ثانیه بی‌پاسخ می‌ماند. */
async function buildMainSitemapXml() {
  let base = '';
  try {
    base = fs.readFileSync(path.join(MAIN_DIR, 'sitemap.xml'), 'utf8');
    /* نشانی‌های درصدی‌نشده (حروف فارسی خام) پیش از سرو، درصدی‌کد می‌شوند */
    base = base.replace(/<loc>([^<]+)<\/loc>/g, (match, loc) => /[^\x00-\x7F]/.test(loc) ? '<loc>' + encodeURI(loc) + '</loc>' : match);
  } catch (error) {
    base = '';
  }
  if (base) {
    /* آدرس‌های بازنشستهٔ /paths/… به /service ۳۰۱ می‌شوند و نباید در نقشه باشند. */
    base = base.replace(/[ \t]*<url>\s*<loc>[^<]*\/paths\/[^<]*<\/loc>[\s\S]*?<\/url>\s*/g, '');
    /* مقاله‌هایی که canonical‌شان به صفحهٔ دیگری وصل شده، از نقشه هم بیرون می‌مانند؛
       وگرنه گوگل دو نشانی متفاوت با یک محتوا می‌بیند. */
    const retiredPaths = new Set(Object.keys(ARTICLE_CANONICAL_OVERRIDES).map((slug) => '/article/' + encodeURIComponent(slug)));
    base = base.replace(/[ \t]*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>\s*/g, (block, loc) => {
      try { return retiredPaths.has(new URL(loc).pathname) ? '' : block; } catch (error) { return block; }
    });
    const existing = new Set(Array.from(base.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]));
    let newsXml = '';
    try {
      for (let page = 1; page <= 5; page += 1) {
        const data = await localNewsList({ limit: 50, page, sort: 'new' });
        const articles = Array.isArray(data.articles) ? data.articles : [];
        for (const article of articles) {
          if (!article || !article.slug) continue;
          const loc = NEWS_SITE + newsArticlePath(article.slug);
          if (existing.has(loc)) continue;
          existing.add(loc);
          newsXml += '  <url><loc>' + loc + '</loc>' + newsSitemapLastmod(article.publishedAt) +
            '<changefreq>weekly</changefreq></url>\n';
        }
        if (articles.length < 50) break;
      }
    } catch (error) {
      /* اگر سامانهٔ خبری پاسخ نداد، همان نقشهٔ پایه سرو می‌شود */
    }
    /* صفحه‌های برچسب با noindex بیرون از ایندکس‌اند و نباید در نقشهٔ سایت
       بیایند؛ فقط مقاله‌ها و صفحه‌های اصلی در نقشه می‌مانند. */
    const extraXml = newsXml;
    mainSitemapCache = {
      xml: extraXml ? base.replace('</urlset>', extraXml + '</urlset>') : base,
      at: Date.now()
    };
  }
  return mainSitemapCache.xml || '';
}

function startMainSitemapBuild() {
  if (mainSitemapBuilding) return mainSitemapBuilding;
  mainSitemapBuilding = buildMainSitemapXml()
    .catch((error) => {
      console.warn('[sitemap] build failed:', error && error.message);
      return mainSitemapCache.xml || '';
    })
    .finally(() => { mainSitemapBuilding = null; });
  return mainSitemapBuilding;
}

async function sendMainSitemap(req, res) {
  const maxAge = 6 * 60 * 60 * 1000;
  if (!mainSitemapCache.xml) {
    await startMainSitemapBuild();
  } else if (Date.now() - mainSitemapCache.at > maxAge) {
    startMainSitemapBuild();
  }
  if (!mainSitemapCache.xml) {
    res.status(503).type('text/plain; charset=utf-8').send('sitemap temporarily unavailable');
    return;
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.status(200);
  if (req.method === 'HEAD') return res.end();
  return res.send(mainSitemapCache.xml);
}

let newsSitemapCache = { xml: '', at: 0 };

function newsSitemapLastmod(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return '<lastmod>' + date.toISOString() + '</lastmod>';
}

async function sendNewsSitemap(req, res) {
  const maxAge = 10 * 60 * 1000;
  if (!newsSitemapCache.xml || Date.now() - newsSitemapCache.at > maxAge) {
    try {
      const data = await localNewsList({ limit: 50, page: 1, sort: 'new' });
      const articles = Array.isArray(data.articles) ? data.articles : [];
      /* نقشهٔ خبری گوگل فقط خبرهای ۴۸ ساعت گذشته را می‌پذیرد. */
      const cutoff = Date.now() - 48 * 60 * 60 * 1000;
      const fresh = articles.filter((article) => {
        if (!article || !article.slug || !article.publishedAt) return false;
        const at = new Date(article.publishedAt).getTime();
        return Number.isFinite(at) && at >= cutoff;
      });
      const urls = fresh
        .map((article) => '  <url><loc>' + NEWS_SITE + newsArticlePath(article.slug) + '</loc>' +
          '<news:news><news:publication><news:name>اتریش‌نشین</news:name><news:language>fa</news:language></news:publication>' +
          '<news:publication_date>' + new Date(article.publishedAt).toISOString() + '</news:publication_date>' +
          '<news:title>' + newsEsc(article.title || '') + '</news:title></news:news>' +
          newsSitemapLastmod(article.publishedAt) +
          '<image:image><image:loc>' + NEWS_SITE + newsCoverPath(article) + '</image:loc>' +
          '<image:title>' + newsEsc(article.title || '') + '</image:title></image:image></url>').join('\n');
      newsSitemapCache = {
        xml: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + urls + (urls ? '\n' : '') + '</urlset>\n',
        at: Date.now()
      };
    } catch (error) {
      if (!newsSitemapCache.xml) {
        res.status(503).type('text/plain; charset=utf-8').send('sitemap temporarily unavailable');
        return;
      }
    }
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.status(200);
  if (req.method === 'HEAD') return res.end();
  return res.send(newsSitemapCache.xml);
}

/* ---------------- فید RSS پادکست ----------------
   دادهٔ قسمت‌ها در data/podcasts.json است (همان قسمت‌های صفحهٔ /podcasts).
   فقط قسمت‌هایی که audioUrl دارند در فید می‌آیند؛ بدون فایل صوتی، enclosure
   ساخته می‌شود و اپ پادکست آن قسمت را نامعتبر می‌داند. */
const PODCAST_FEED_XML = (() => {
  let episodes = [];
  try {
    episodes = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'podcasts.json'), 'utf8'));
  } catch (error) {
    return '';
  }
  const playable = (Array.isArray(episodes) ? episodes : []).filter((episode) => episode && episode.audioUrl && episode.title);
  if (!playable.length) return '';
  const logo = 'https://otrish-iran.ir/assets/images/otrish_neshin_logo.webp';
  const fmt = (seconds) => {
    const total = Number(seconds) || 0;
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = Math.floor(total % 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  };
  const items = playable.map((episode) => [
    '<item>',
    '<title>' + newsEsc(episode.title) + '</title>',
    '<link>https://otrish-iran.ir' + newsEsc(episode.page || ('/podcasts/' + episode.id)) + '</link>',
    '<guid isPermaLink="false">' + newsEsc(episode.soundcloudUrl || episode.audioUrl) + '</guid>',
    '<description>' + newsEsc(episode.summary || episode.title) + '</description>',
    '<itunes:summary>' + newsEsc(episode.summary || episode.title) + '</itunes:summary>',
    '<itunes:episode>' + Number(episode.n || 0) + '</itunes:episode>',
    '<itunes:season>1</itunes:season>',
    '<enclosure url="' + newsEsc(episode.audioUrl) + '" type="audio/mpeg" length="0" />',
    '<itunes:duration>' + fmt(episode.durationSeconds) + '</itunes:duration>',
    '</item>'
  ].join('')).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/">\n' +
    '<channel>\n' +
    '<title>پادکست اتریش‌نشین؛ اقامت، کار، مالیات و زندگی در اتریش</title>\n' +
    '<link>https://otrish-iran.ir/podcasts</link>\n' +
    '<atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="https://otrish-iran.ir/podcast.xml" rel="self" type="application/rss+xml" />\n' +
    '<language>fa</language>\n' +
    '<description>قسمت‌های صوتی اتریش‌نشین دربارهٔ اقامت، کار، مالیات و زندگی در اتریش.</description>\n' +
    '<itunes:author>اتریش‌نشین</itunes:author>\n' +
    '<itunes:summary>قسمت‌های صوتی اتریش‌نشین دربارهٔ اقامت، کار، مالیات و زندگی در اتریش.</itunes:summary>\n' +
    '<itunes:owner><itunes:name>اتریش‌نشین</itunes:name><itunes:email>Otrish.neshin@gmail.com</itunes:email></itunes:owner>\n' +
    '<itunes:image href="' + logo + '" />\n' +
    '<itunes:explicit>false</itunes:explicit>\n' +
    '<itunes:category text="Education"><itunes:category text="Courses" /></itunes:category>\n' +
    items + '\n</channel>\n</rss>\n';
})();

async function sendNewsArticle(req, res, slug) {
  if (!slug) return res.redirect(301, '/news');
  const cached = NEWS_ARTICLE_CACHE.get(slug);
  if (cached && Date.now() - cached.at < NEWS_ARTICLE_TTL) {
    return sendHtmlEntry(req, res, cached.entry, HTML_CACHE_CONTROL);
  }
  try {
    let data = await localNewsArticle(slug);
    if (!data) {
      /* خبر تازه‌تر از آخرین همگامسازی است؛ مستقیم از سامانه خوانده و ذخیره می‌شود. */
      try {
        const remote = await fetchNewsJson('/api/news/' + encodeURIComponent(slug));
        const remoteArticle = remote && remote.article;
        if (remoteArticle && remoteArticle.slug && remoteArticle.title) {
          const now = Date.now();
          await db.insertNewsArticle({
            slug: String(remoteArticle.slug),
            title: String(remoteArticle.title),
            excerpt: cleanStr(remoteArticle.excerpt, 600),
            content: newsSafeContent(remoteArticle.content),
            category: cleanStr(remoteArticle.category, 40) || 'top',
            category_label: cleanStr(remoteArticle.categoryLabel, 120),
            cover: cleanStr(remoteArticle.coverImage || remoteArticle.coverUrl, 400),
            source_name: cleanStr(remoteArticle.sourceName, 200),
            source_url: cleanStr(remoteArticle.sourceUrl, 600),
            published_at: cleanStr(remoteArticle.publishedAt, 40),
            status: 'published',
            origin: 'auto',
            views: Number(remoteArticle.views || 0),
            edited: 0,
            created_at: now,
            updated_at: now
          });
          data = await localNewsArticle(slug);
        }
      } catch (error) {
        /* بدون آرشیو هم همان سامانه پاسخ می‌دهد */
      }
    }
    if (!data) {
      /* نشانی‌های قدیمی خبر (بدون پسوند یکتا) به نسخهٔ فعلی همان خبر هدایت می‌شوند. */
      try {
        const baseOf = (value) => String(value || '').replace(/-[a-z0-9]{5,8}$/i, '').trim();
        const rows = await db.listNewsArticles({ limit: 500, status: 'published' });
        const wanted = baseOf(slug);
        const hit = (rows || []).find((row) => row && row.slug && baseOf(row.slug) === wanted);
        if (hit && hit.slug !== slug) return res.redirect(301, newsArticlePath(hit.slug));
      } catch (error) { /* ادامهٔ مسیر ۴۰۴ */ }
    }
    const article = data && data.article;
    if (article) db.bumpNewsArticleViews(slug).catch(() => {});
    if (!article || !article.title) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      return res.status(404).send(newsErrorPage('این خبر پیدا نشد', 'شاید نشانی اشتباه باشد یا خبر برداشته شده باشد.', 404));
    }
    const related = Array.isArray(data.related) ? data.related : [];
    const html = renderNewsArticlePage(article, related);
    if (!html) throw new Error('news_template_missing');
    const entry = makeHtmlEntry(html);
    NEWS_ARTICLE_CACHE.set(slug, { entry, at: Date.now() });
    if (NEWS_ARTICLE_CACHE.size >= 60) {
      const oldest = NEWS_ARTICLE_CACHE.keys().next().value;
      NEWS_ARTICLE_CACHE.delete(oldest);
    }
    return sendHtmlEntry(req, res, entry, HTML_CACHE_CONTROL);
  } catch (error) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (error && error.status === 404) {
      return res.status(404).send(newsErrorPage('این خبر پیدا نشد', 'شاید نشانی اشتباه باشد یا خبر برداشته شده باشد.', 404));
    }
    return res.status(503).send(newsErrorPage('اخبار موقتاً در دسترس نیست', 'لطفاً چند لحظه بعد دوباره تلاش کنید.', 503));
  }
}

/* صفحه‌های راهنما، مسیر اقامت، کشور اتریش و خدمات پس از ورود یک‌بار خوانده و
   gzip می‌شوند؛ جای بلوک «مقالات مرتبط» در فایل با نشانهٔ <!--otr-rel-slot-->
   مشخص است و همین‌جا با لینک‌های تازه پر می‌شود (اسکریپت
   scripts/mark-hub-related-slot.py نشانه را می‌گذارد). */
const HUB_PAGE_FILES = new Map([
  ['/guide', 'guide/index.html'],
  ['/guide/', 'guide/index.html'],
  ['/guide/immigration', 'guide/immigration.html'],
  ['/guide/work', 'guide/work.html'],
  ['/guide/study', 'guide/study.html'],
  ['/guide/living', 'guide/living.html'],
  ['/guide/residence', 'guide/residence.html'],
  ['/after-arrival', 'after-arrival.html'],
  ['/austria', 'austria.html'],
  ['/austria/wien', 'austria/wien.html'],
  ['/austria/niederosterreich', 'austria/niederosterreich.html'],
  ['/austria/oberosterreich', 'austria/oberosterreich.html'],
  ['/austria/salzburg', 'austria/salzburg.html'],
  ['/austria/tirol', 'austria/tirol.html'],
  ['/austria/steiermark', 'austria/steiermark.html'],
  ['/austria/kaernten', 'austria/kaernten.html'],
  ['/austria/vorarlberg', 'austria/vorarlberg.html'],
  ['/austria/burgenland', 'austria/burgenland.html'],
  ['/lawyer', 'lawyer/index.html'],
  ['/doctors', 'doctors/index.html'],
  ['/settlement', 'settlement/index.html'],
  ['/turkey', 'turkey/index.html'],
  ['/arrival', 'arrival/index.html'],
  ['/arrival/', 'arrival/index.html'],
  ['/arrival/aufenthaltstitel', 'arrival/aufenthaltstitel.html'],
  ['/arrival/bankkonto', 'arrival/bankkonto.html'],
  ['/arrival/deutschkurse', 'arrival/deutschkurse.html'],
  ['/arrival/krankenversicherung-ogk', 'arrival/krankenversicherung-ogk.html'],
  ['/arrival/meldezettel', 'arrival/meldezettel.html'],
  ['/arrival/mietvertrag', 'arrival/mietvertrag.html'],
  ['/arrival/rwr-plus-familiennachzug', 'arrival/rwr-plus-familiennachzug.html'],
  ['/arrival/schule-kindergarten', 'arrival/schule-kindergarten.html'],
  ['/service/کارت-rwr-اتریش', 'service-pages/rwr-karte.html'],
  ['/service/کارت-آبی-اتریش', 'service-pages/blue-card.html'],
  ['/service/ویزای-جستجوی-کار-اتریش', 'service-pages/jobseeker-visum.html'],
  ['/service/کاریابی-فارغ-التحصیلان-اتریش', 'service-pages/abschluss-jobsearch.html'],
  ['/service/اقامت-تمکن-مالی-اتریش', 'service-pages/financial-independence.html'],
  ['/service/اقامت-تحصیلی-اتریش', 'service-pages/study-residence.html'],
  ['/service/مهاجرت-پرستاران-اتریش', 'service-pages/nursing-health.html'],
  ['/service/ثبت-شرکت-و-استارت-آپ-اتریش', 'service-pages/startup-gmbh.html'],
  ['/service/اقامت-هنرمندان-اتریش', 'service-pages/artists-residence.html'],
  ['/service/الحاق-خانواده-اتریش', 'service-pages/family-reunification.html'],
  ['/service/اقامت-دائم-اتریش', 'service-pages/daueraufenthalt-eu.html'],
  ['/service/تابعیت-و-پاسپورت-اتریش', 'service-pages/citizenship.html'],
  ['/service/نوبت-و-پرونده-ma35', 'service-pages/ma35-appointment.html'],
  ['/service/بیمه-درمان-اتریش', 'service-pages/health-insurance.html'],
  ['/service/مسکن-و-اجاره-نامه-اتریش', 'service-pages/housing-rent.html'],
  ['/service/حقوق-مالیات-و-آموزش-waff', 'service-pages/salary-tax-waff.html'],
  ['/service/ویزای-شنگن-اتریش', 'service-pages/schengen-visa.html'],
  ['/service/زندگی-و-جامعه-ایرانیان-اتریش', 'service-pages/iranian-community.html'],
  ['/service', 'service/index.html'],
  /* نشانی قدیمی صفحهٔ رهگیری سفارش‌ها ۴۰۴ می‌داد؛ این دو خط آن را به فایل درست وصل می‌کند. */
  ['/assessment/track.html', 'track.html'],
  ['/assessment/track', 'track.html'],
]);
/* نشانی‌های قدیمی خدمت‌ها (/service/srv-… و /paths/…) به نشانی فارسی
   همان صفحه ۳۰۱ می‌شوند تا هیچ لینک قدیمی نشکند و محتوای تکراری نماند. */
const SERVICE_LEGACY_REDIRECTS = {
  '/service/srv-artist': '/service/اقامت-هنرمندان-اتریش',
  '/service/srv-bluecard': '/service/کارت-آبی-اتریش',
  '/service/srv-citizenship': '/service/تابعیت-و-پاسپورت-اتریش',
  '/service/srv-family': '/service/الحاق-خانواده-اتریش',
  '/service/srv-financial': '/service/اقامت-تمکن-مالی-اتریش',
  '/service/srv-graduate': '/service/کاریابی-فارغ-التحصیلان-اتریش',
  '/service/srv-jobseeker': '/service/ویزای-جستجوی-کار-اتریش',
  '/service/srv-medical': '/service/مهاجرت-پرستاران-اتریش',
  '/service/srv-permanent': '/service/اقامت-دائم-اتریش',
  '/service/srv-rwr': '/service/کارت-rwr-اتریش',
  '/service/srv-settlement-housing': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/srv-settlement-insurance': '/service/بیمه-درمان-اتریش',
  '/service/srv-settlement-ma35': '/service/نوبت-و-پرونده-ma35',
  '/service/srv-settlement-tax-edu': '/service/حقوق-مالیات-و-آموزش-waff',
  '/service/srv-startup': '/service/ثبت-شرکت-و-استارت-آپ-اتریش',
  '/service/srv-student': '/service/اقامت-تحصیلی-اتریش',
  '/service/schengen-visa': '/service/ویزای-شنگن-اتریش',
  '/service/schengen-visa.html': '/service/ویزای-شنگن-اتریش',
  '/service/visa-schengen': '/service/ویزای-شنگن-اتریش',
  '/service/visa-schengen.html': '/service/ویزای-شنگن-اتریش',
  '/service/iranian-community': '/service/زندگی-و-جامعه-ایرانیان-اتریش',
  '/service/iranian-community.html': '/service/زندگی-و-جامعه-ایرانیان-اتریش',
  '/service/iranian-community-austria': '/service/زندگی-و-جامعه-ایرانیان-اتریش',
  '/service/iranian-community-austria.html': '/service/زندگی-و-جامعه-ایرانیان-اتریش',
  '/service/housing': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/housing.html': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/housing-rent': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/housing-rent.html': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/rent-housing': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/rent-housing.html': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/service/artist-residence': '/service/اقامت-هنرمندان-اتریش',
  '/service/artist-residence.html': '/service/اقامت-هنرمندان-اتریش',
  '/service/artists-residence': '/service/اقامت-هنرمندان-اتریش',
  '/service/artists-residence.html': '/service/اقامت-هنرمندان-اتریش',
  '/paths/abschluss-jobsearch': '/service/کاریابی-فارغ-التحصیلان-اتریش',
  '/paths/artists-residence': '/service/اقامت-هنرمندان-اتریش',
  '/paths/blue-card': '/service/کارت-آبی-اتریش',
  '/paths/citizenship': '/service/تابعیت-و-پاسپورت-اتریش',
  '/paths/daueraufenthalt-eu': '/service/اقامت-دائم-اتریش',
  '/paths/family-reunification': '/service/الحاق-خانواده-اتریش',
  '/paths/financial-independence': '/service/اقامت-تمکن-مالی-اتریش',
  '/paths/health-insurance': '/service/بیمه-درمان-اتریش',
  '/paths/housing-rent': '/service/مسکن-و-اجاره-نامه-اتریش',
  '/paths/jobseeker-visum': '/service/ویزای-جستجوی-کار-اتریش',
  '/paths/ma35-appointment': '/service/نوبت-و-پرونده-ma35',
  '/paths/nursing-health': '/service/مهاجرت-پرستاران-اتریش',
  '/paths/rwr-karte': '/service/کارت-rwr-اتریش',
  '/paths/salary-tax-waff': '/service/حقوق-مالیات-و-آموزش-waff',
  '/paths/startup-gmbh': '/service/ثبت-شرکت-و-استارت-آپ-اتریش',
  '/paths/study-residence': '/service/اقامت-تحصیلی-اتریش',
};
function hubDecodePath(value) {
  try { return decodeURI(value); } catch (error) { return value; }
}
/* این صفحه‌ها دو نشانی دارند (با و بدون اسلش)؛ در لینک‌ها یک نشانی می‌آید. */
const HUB_CANONICAL_PATH = { '/guide/': '/guide', '/arrival/': '/arrival' };
const HUB_GROUPS = {
  guide: [
    '/guide', '/guide/immigration', '/guide/work',
    '/guide/living', '/guide/residence', '/austria',
    '/austria/wien', '/austria/niederosterreich', '/austria/oberosterreich', '/austria/salzburg',
    '/austria/tirol', '/austria/steiermark', '/austria/kaernten', '/austria/vorarlberg', '/austria/burgenland'
  ],
  arrival: [
    '/after-arrival', '/arrival', '/arrival/aufenthaltstitel', '/arrival/bankkonto',
    '/arrival/deutschkurse', '/arrival/krankenversicherung-ogk',
    '/arrival/meldezettel', '/arrival/mietvertrag',
    '/arrival/rwr-plus-familiennachzug', '/arrival/schule-kindergarten',
    '/settlement', '/turkey'
  ],
  service: [
    '/service/کارت-rwr-اتریش',
    '/service/کارت-آبی-اتریش',
    '/service/ویزای-جستجوی-کار-اتریش',
    '/service/کاریابی-فارغ-التحصیلان-اتریش',
    '/service/اقامت-تمکن-مالی-اتریش',
    '/service/اقامت-تحصیلی-اتریش',
    '/service/مهاجرت-پرستاران-اتریش',
    '/service/ثبت-شرکت-و-استارت-آپ-اتریش',
    '/service/اقامت-هنرمندان-اتریش',
    '/service/الحاق-خانواده-اتریش',
    '/service/اقامت-دائم-اتریش',
    '/service/تابعیت-و-پاسپورت-اتریش',
    '/service/نوبت-و-پرونده-ma35',
    '/service/بیمه-درمان-اتریش',
    '/service/مسکن-و-اجاره-نامه-اتریش',
    '/service/حقوق-مالیات-و-آموزش-waff',
    '/service/ویزای-شنگن-اتریش',
    '/service/زندگی-و-جامعه-ایرانیان-اتریش',
  ]
};
const HUB_GROUP_OF_PAGE = (() => {
  const map = {};
  for (const [group, pages] of Object.entries(HUB_GROUPS)) {
    for (const pagePath of pages) map[pagePath] = group;
  }
  return map;
})();
const HUB_HTML_CACHE = new Map();
const HUB_RAW_CACHE = new Map();
function hubRawHtml(relPath) {
  if (!HUB_RAW_CACHE.has(relPath)) {
    try {
      HUB_RAW_CACHE.set(relPath, fs.readFileSync(path.join(MAIN_DIR, relPath), 'utf8'));
    } catch (error) {
      console.warn('[hub-cache] read failed:', relPath, error.message);
      HUB_RAW_CACHE.set(relPath, '');
    }
  }
  return HUB_RAW_CACHE.get(relPath);
}
function hubHtmlEntry(pagePath) {
  const relPath = HUB_PAGE_FILES.get(pagePath);
  if (!relPath) return null;
  if (!HUB_HTML_CACHE.has(relPath)) {
    try {
      HUB_HTML_CACHE.set(relPath, makeHtmlEntry(inlinePageCss(withHubRelated(hubRawHtml(relPath), pagePath))));
    } catch (error) {
      console.warn('[hub-cache] build failed:', relPath, error.message);
      HUB_HTML_CACHE.set(relPath, null);
    }
  }
  return HUB_HTML_CACHE.get(relPath);
}

function setMainStaticHeaders(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const relative = path.relative(MAIN_DIR, filePath);
  const isHashedAsset = path.dirname(relative) === 'assets';

  if (isHashedAsset) {
    res.setHeader('Cache-Control', CACHE_IMMUTABLE);
    return;
  }
  if (/^\.(webp|png|jpe?g|gif|svg|avif|ico)$/.test(ext)) {
    res.setHeader('Cache-Control', CACHE_IMAGE);
    return;
  }
  if (relative === 'workspace-admin.html') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return;
  }
  if (ext === '.html') {
    res.setHeader('Cache-Control', CACHE_HTML);
    return;
  }
  if (ext === '.json') {
    /* دادهٔ فهرست‌ها و تحلیل‌گر هم با انتشار تازه شود؛ نه ۵ دقیقه کهنه بماند. */
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate, s-maxage=60');
    return;
  }
  if (/^\.(woff2?|ttf|otf)$/.test(ext)) {
    /* فونت‌های محلی نام ثابت دارند و محتوایشان کم عوض می‌شود؛ یک سال immutable
       کش می‌شوند تا هر بازدید دوباره فونت را از سرور نگیرد. اگر فایل فونت
       عوض شد، نام یا ?v= آن را تغییر دهید. */
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return;
  }
  if (/^\.(js|css)$/.test(ext)) {
    /* فایل‌های نسخه‌دار جعبه‌ابزار (registry-2026....js / tools-2026....js|css)
       نامشان با هر تغییر عوض می‌شود؛ پس یک سال immutable کش می‌شوند تا
       بازدید بعدی دوباره درخواست و اعتبارسنجی نکند. */
    const toolsVersioned = /^tools\//.test(relative.split(path.sep).join('/'))
      && /[-.][A-Za-z0-9_]{8,}\.(?:js|css)$/i.test(path.basename(relative));
    if (toolsVersioned) {
      res.setHeader('Cache-Control', CACHE_IMMUTABLE);
      return;
    }
    /* فقط فایل‌های بدون هش (مثل sw.js) به این شاخه می‌رسند؛ یک روز کش‌شدنشان
       باعث می‌شد بعد از انتشار نسخهٔ کهنه تا فردا سرو شود. */
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=300');
}

/* پارامترهای بی‌اثر را پیش از مسیرهای ثابت پاک کن: /tools، /immigration-* و
   صفحه‌های ثابت زودتر از میان‌افزار اصلی پاسخ می‌دهند. فقط پارامترهای
   آمارگیری، شناسهٔ کلیک و «segment» قدیمی؛ صفحهٔ اصلی و /assessment مستثنا هستند. */
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (!MAIN_HOSTS.has(resolveEffectiveHost(req))) return next();
  if (req.path === '/' || req.path.startsWith('/assessment')) return next();
  const cleanUrl = new URL(req.originalUrl, 'https://otrish-iran.ir');
  const cleanKeys = Array.from(cleanUrl.searchParams.keys());
  if (cleanKeys.length && cleanKeys.every((key) => /^(utm_[a-z0-9_]+|fbclid|gclid|yclid|msclkid|ttclid|ref|source|SD|segment)$/i.test(key))) {
    return res.redirect(301, cleanUrl.pathname);
  }
  return next();
});

/* جعبه‌ابزار اتریش: /tools برای فهرست و /tools/<slug> برای هر ابزار.
   express.static نشانی بدون اسلش را ۳۰۱ می‌کرد؛ نشانی رسمی و canonical باید
   ۲۰۰ بدهد. */
const TOOLS_DIR = path.join(MAIN_DIR, 'tools');
/* نقشهٔ نشانی لاتین → فارسی ابزارها؛ نمونه: brutto-netto → حقوق-ناخالص-به-خالص */
const TOOLS_ROUTES = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(TOOLS_DIR, 'routes.json'), 'utf8')); } catch (error) { return {}; }
})();
/* اکسپرس «/tools/» را روی مسیر «/tools» هم اجرا می‌کند؛ بدون این بررسی،
   صفحهٔ ابزارها به خودش ۳۰۱ می‌داد. */
app.get('/tools/', (req, res, next) => {
  if (req.path !== '/tools/') return next();
  return res.redirect(301, '/tools');
});
app.get('/tools', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.sendFile(path.join(TOOLS_DIR, 'index.html'));
});
app.get('/tools/:slug', (req, res, next) => {
  const slug = String(req.params.slug || '').replace(/\.html$/, '');
  if (!/^[\p{L}\p{N}\-_]+$/u.test(slug)) return next();
  if (TOOLS_ROUTES[slug]) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.redirect(301, '/tools/' + encodeURI(TOOLS_ROUTES[slug]));
  }
  const file = path.join(TOOLS_DIR, slug + '.html');
  if (!fs.existsSync(file)) return res.redirect(302, '/tools');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.sendFile(file);
});

/* ---------- صفحه‌های استاتیک «مهاجرت» ----------
 * یک بستهٔ CSS به‌جای ۴ تا ۱۱ درخواست استایل، اسکیمای WebPage/Breadcrumb/ItemList
 * و پاسخ کش‌شدهٔ سمت سرور؛ همین ترکیب زمان پاسخ /immigration را هم کم می‌کند. */
const IMMIGRATION_PAGE_FILES = {
  '/immigration': 'immigration.html',
  '/immigration-tools': 'immigration-tools.html',
  '/immigration-cities': 'immigration-cities.html',
  '/immigration-compare': 'immigration-compare.html'
};
const IMMIGRATION_SCHEMA_NAMES = {
  '/immigration': 'خدمات مهاجرت و مسیرهای قانونی اقامت اتریش',
  '/immigration-tools': 'میز ابزار محاسباتی اتریش',
  '/immigration-cities': 'شهرهای اتریش و مراکز فارسی‌زبان',
  '/immigration-compare': 'مقایسهٔ قوانین اقامت و کار اتریش'
};
const immigrationPageCache = new Map();
const stripTags = (value) => String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function buildImmigrationPage(route) {
  let html;
  try { html = fs.readFileSync(path.join(MAIN_DIR, IMMIGRATION_PAGE_FILES[route]), 'utf8'); } catch (error) { return null; }
  html = inlineHomeCssBundle(html);
  const origin = 'https://otrish-iran.ir';
  const pageUrl = origin + route;
  const title = stripTags((/<title[^>]*>([\s\S]*?)<\/title>/.exec(html) || [, ''])[1]);
  const desc = (/<meta[^>]+name="description"[^>]+content="([^"]*)"/.exec(html) || [, ''])[1];
  const h1 = stripTags((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html) || [, ''])[1]);
  const seen = new Set([route]);
  const items = [];
  for (const match of html.matchAll(/<a[^>]+href="([^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = match[1];
    if (!href.startsWith('/') || href.startsWith('/assets/')) continue;
    if (href === '/' || seen.has(href)) continue;
    const name = stripTags(match[2]);
    if (name.length < 3 || name.length > 90) continue;
    seen.add(href);
    items.push({ '@type': 'ListItem', position: items.length + 1, url: origin + href, name });
    if (items.length >= 12) break;
  }
  const graph = [
    {
      '@type': 'WebPage',
      '@id': pageUrl + '#webpage',
      url: pageUrl,
      name: title,
      description: desc,
      headline: h1,
      inLanguage: 'fa-IR',
      isPartOf: { '@type': 'WebSite', '@id': origin + '/#website' }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: origin + '/' },
        { '@type': 'ListItem', position: 2, name: IMMIGRATION_SCHEMA_NAMES[route] || h1, item: pageUrl }
      ]
    }
  ];
  if (items.length >= 3) {
    graph.push({ '@type': 'ItemList', name: IMMIGRATION_SCHEMA_NAMES[route] || h1, itemListElement: items });
  }
  const ld = '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/<\//g, '<\\/') + '</script>';
  html = html
    .replace(/[ \t]*<link[^>]+hreflang="[^"]*"[^>]*>\s*/gi, '')
    .replace(/<\/head>/i, () => `<link rel="alternate" hreflang="fa" href="${pageUrl}">\n<link rel="alternate" hreflang="x-default" href="${pageUrl}">\n</head>`);
  if (!html.includes('"@type":"WebPage"')) html = html.replace('</head>', ld + '</head>');
  return html;
}
app.get(Object.keys(IMMIGRATION_PAGE_FILES), (req, res, next) => {
  const route = req.path.replace(/\/+$/, '');
  if (!IMMIGRATION_PAGE_FILES[route]) return next();
  /* اکسپرس به‌طور پیش‌فرض «/immigration-tools/» را هم به همین مسیر می‌دهد؛
     نسخهٔ رسمی بدون اسلش است. */
  if (req.path !== route) return res.redirect(301, route);
  const cached = immigrationPageCache.get(route);
  let html = cached && cached.bundle === HOME_CSS_BUNDLE ? cached.html : null;
  if (!html) {
    html = buildImmigrationPage(route);
    if (!html) return next();
    immigrationPageCache.set(route, { html, bundle: HOME_CSS_BUNDLE });
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.send(html);
});
/* اسلش انتهایی روی صفحه‌های ثابت: یک آدرس، یک نسخه. */
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.length <= 1 || !req.path.endsWith('/')) return next();
  const trimmed = req.path.replace(/\/+$/, '');
  if (IMMIGRATION_PAGE_FILES[trimmed] || fs.existsSync(path.join(MAIN_DIR, trimmed + '.html'))) {
    return res.redirect(301, trimmed);
  }
  return next();
});

/* نشانی‌های قدیمی نویسنده به صفحهٔ نویسنده می‌روند. */
app.get(['/authors', '/writers'], (req, res) => res.redirect(301, '/author'));
/* صفحهٔ نویسنده وقتی نویسندهٔ واقعی ثبت شده باشد، اسکیمای Person با نام و سابقه را هم دارد. */
app.get('/author', (req, res, next) => {
  if (!AUTHOR_PERSON_RAW) return next();
  try {
    let html = fs.readFileSync(path.join(MAIN_DIR, 'author.html'), 'utf8');
    const personLd = JSON.stringify({ '@context': 'https://schema.org', ...ARTICLE_AUTHOR }).replace(/<\//g, '<\\/');
    html = html.replace('</head>', '<script type="application/ld+json">' + personLd + '</script>\n</head>');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (error) { return next(); }
});

app.use(precompressed({ root: MAIN_DIR }));

/* صفحه‌های ثابت از express.static می‌آیند و از مسیر res.send نمی‌گذرند؛ این
   لایه بدنهٔ HTML آن‌ها را می‌گیرد، استایل‌های داخلی را درون‌خطی می‌کند و بعد
   می‌فرستد. فقط پاسخ‌های HTML پردازش می‌شوند تا فایل‌های تصویر و اسکریپت
   دست‌نخورده و بی‌هزینه بمانند. */
app.use((req, res, next) => {
  const mayBeHtml = (req.method === 'GET' || req.method === 'HEAD')
    && !req.path.startsWith('/assets/')
    && (req.path === '/' || /\/(?:\.html)?$/.test(req.path) || !path.extname(req.path));
  if (!mayBeHtml) return next();
  const end = res.end.bind(res);
  const chunks = [];
  let done = false;
  res.write = (chunk, encoding) => {
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || 'utf8'));
    return true;
  };
  res.end = (chunk, encoding) => {
    if (done) return end(chunk, encoding);
    done = true;
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || 'utf8'));
    let body = Buffer.concat(chunks);
    try {
      const type = String(res.getHeader('Content-Type') || '');
      /* بدنهٔ از پیش فشرده (br/gzip) متن نیست؛ دست‌کاری آن فایل را خراب می‌کند. */
      const encoded = String(res.getHeader('Content-Encoding') || '');
      if (/text\/html/i.test(type) && !encoded) {
        let text = body.toString('utf8');
        if (text.includes('rel="stylesheet"')) {
          const inlined = inlinePageCss(text);
          if (inlined !== text) {
            text = inlined;
            res.removeHeader('Content-Length');
          }
        }
        /* پوستهٔ یکپارچهٔ مقاله‌ای برای صفحه‌های ثابت (پس از درون‌خطی‌سازی استایل) */
        if (/(^|\.)otrish-iran\.ir$/i.test(resolveEffectiveHost(req))) {
          const unified = applyUnifiedDesign(text, req.path);
          if (unified !== text) {
            text = unified;
            res.removeHeader('Content-Length');
          }
        }
        /* بیست برچسب موضوعی با پیوند به صفحهٔ واقعی همان برچسب (فقط پاسخ ۲۰۰). */
        const tagged = res.statusCode === 200
          ? injectPageTags(text, req.path, articleTagsForPath(req.path))
          : text;
        if (tagged !== text) {
          text = tagged;
          res.removeHeader('Content-Length');
        }
        body = Buffer.from(text, 'utf8');
      }
    } catch (error) { /* هر خطایی نباید پاسخ را خراب کند */ }
    return end(body);
  };
  next();
});

/* فایل‌های داخلی نباید از مسیر عمومی سرو شوند: نقشهٔ پیش‌رندر ۹ مگابایتی
   (محتوای تکراری) و دفتر خطاهای ۴۰۴ (مسیر و مرورگر بازدیدکننده). */
app.use((req, res, next) => {
  const p = String(req.path || '');
  if (p === '/articles-prerender.json' || p === '/data/404-log.ndjson' || p === '/data/404.ndjson'
      || /\.(db|sqlite|sql|log|ndjson|bak|old)$/i.test(p)) {
    return res.status(404).type('text/plain; charset=utf-8').send('Not found');
  }
  next();
});

const mainStatic = express.static(MAIN_DIR, {
  extensions: ['html'],
  maxAge: 0,
  setHeaders: setMainStaticHeaders
});

/* ---------------- پیش‌رندر مقالات برای خزنده‌ها و هوش مصنوعی ---------------- */
/* SITE_ORIGIN از site-config.mjs وارد شده است؛ میزبان رسمی بدون www. */
/* نویسندهٔ ثابت همهٔ مقالات: یک سازمان با نام و @id یکسان و نشانی صفحهٔ نویسنده. */
const EDITORIAL_AUTHOR = {
  '@type': 'Organization',
  '@id': SITE_ORIGIN + '/author#author',
  name: 'تحریریهٔ اتریش‌نشین',
  url: SITE_ORIGIN + '/author'
};
/* نویسندهٔ واقعی (Person) از فایل داده خوانده می‌شود. تا وقتی نام واقعی ثبت نشده،
   همان تحریریه (Organization) نویسندهٔ مقالات است. */
const AUTHOR_PERSON_RAW = (() => {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'author-person.json'), 'utf8'));
    return data && String(data.name || '').trim() ? data : null;
  } catch (e) { return null; }
})();
const ARTICLE_AUTHOR = AUTHOR_PERSON_RAW ? {
  '@type': 'Person',
  '@id': SITE_ORIGIN + '/author#person',
  name: String(AUTHOR_PERSON_RAW.name).trim(),
  url: SITE_ORIGIN + '/author',
  ...(AUTHOR_PERSON_RAW.jobTitle ? { jobTitle: AUTHOR_PERSON_RAW.jobTitle } : {}),
  ...(AUTHOR_PERSON_RAW.description ? { description: AUTHOR_PERSON_RAW.description } : {}),
  ...(Array.isArray(AUTHOR_PERSON_RAW.knowsAbout) && AUTHOR_PERSON_RAW.knowsAbout.length ? { knowsAbout: AUTHOR_PERSON_RAW.knowsAbout } : {}),
  ...(Array.isArray(AUTHOR_PERSON_RAW.sameAs) && AUTHOR_PERSON_RAW.sameAs.length ? { sameAs: AUTHOR_PERSON_RAW.sameAs } : {})
} : EDITORIAL_AUTHOR;


const INDEX_TEMPLATE = (() => {
  try { return fs.readFileSync(path.join(MAIN_DIR, 'index.html'), 'utf8'); } catch (e) { return ''; }
})();

/* دکمهٔ شناور ارزیابی روی همهٔ صفحات سایت (خارج از #root تا hydration آن را حذف نکند) */
const ASSESSMENT_PILL = `<style>@media(max-width:640px){#otrish-assess-pill{font-size:12px!important;padding:10px 14px!important;inset-inline-start:10px!important;bottom:calc(10px + env(safe-area-inset-bottom))!important}}</style><a id="otrish-assess-pill" href="/assessment/" aria-label="ارزیابی رایگان مهاجرت به اتریش" style="position:fixed;z-index:45;inset-inline-start:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:999px;background:#9e1b22;color:#fff;font-family:Vazirmatn,system-ui,sans-serif;font-size:13px;font-weight:700;text-decoration:none;box-shadow:0 14px 34px -12px rgba(0,0,0,.45);direction:rtl">⚡ ارزیابی رایگان مهاجرت</a><script>(function(){document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var a=t.closest('a[href]');if(a){var u=new URL(a.href,location.href);var p=u.pathname;if(u.origin===location.origin&&(p==='/assessment'||p==='/assessment/'||p==='/assessment/index.html')){e.preventDefault();e.stopPropagation();location.href='/assessment/';}return;}var b=t.closest('button');if(!b||b.closest('form'))return;var label=b.innerText||b.getAttribute('aria-label')||'';if(label.indexOf('ارزیابی')!==-1){e.preventDefault();e.stopPropagation();location.href='/assessment/';}},true);})();</script>`;
const withAssessmentPill = (html) => html.includes('otrish-assess-pill') ? html : html.replace('</body>', `${ASSESSMENT_PILL}</body>`);

/* دکمهٔ شناور «جعبه‌ابزار اتریش» فقط روی صفحهٔ اصلی؛ لینک داخل HTML اولیه است
   تا خزشگر بدون اجرای جاوااسکریپت هم آن را ببیند. */
const TOOLS_PILL = `<a id="otrish-tools-pill" href="/tools" aria-label="جعبه‌ابزار اتریش" style="position:fixed;z-index:45;inset-inline-end:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:999px;background:#0b2933;color:#ffd88a;font-family:Vazirmatn,system-ui,sans-serif;font-size:13px;font-weight:700;text-decoration:none;box-shadow:0 14px 34px -12px rgba(0,0,0,.45);direction:rtl">🧰 جعبه‌ابزار اتریش</a><style>@media(max-width:640px){#otrish-tools-pill{font-size:12px!important;padding:10px 14px!important;inset-inline-end:10px!important;bottom:calc(64px + env(safe-area-inset-bottom))!important}}</style>`;
const withToolsPill = (html) => html.includes('otrish-tools-pill') ? html : html.replace('</body>', `${TOOLS_PILL}</body>`);

/* صفحهٔ اصلی یک‌بار ساخته و از حافظه سرو می‌شود؛ برخلاف قبل، هر درخواست قالب را
   دوباره نمی‌سازد و پاسخ با کش عمومی همراه است تا مرورگر و لبهٔ هاست آن را
   نگه دارند (کندی هاست بیشتر از هر چیزی روی تکرار بازدید اثر می‌گذاشت). */
let HOME_HTML_ENTRY = null;
/* ---------- «قدم بعدی» بالای مقاله‌ها ----------
 * دو مقاله‌ای که از شبکه‌های اجتماعی بیشترین ورودی را دارند، engagement
 * بسیار کمی دارند (~۱۰٪). یک جعبهٔ CTA + سه مقالهٔ مرتبط بلافاصله بعد از
 * تصویر قهرمان می‌آید تا بازدیدکنندهٔ تلگرام/ردیت بماند و به مسیر بعدی برود. */
function articleNextStepHtml(slug) {
  const list = ARTICLE_INDEX.articles || [];
  if (!list.length) return '';
  let hash = 0;
  for (const ch of String(slug || '')) hash = (hash * 31 + (ch.codePointAt(0) || 0)) >>> 0;
  const picks = [];
  /* برای هاب «تحصیل در اتریش» فقط مقاله‌های خوشهٔ تحصیل پیشنهاد شود. */
  if (slugKey(slug) === slugKey('تحصیل_در_اتریش_۲۰۲۶') || slugKey(slug) === slugKey('شرایط_پذیرش_دانشگاه‌های_اتریش_برای_ایرانیان_۲۰۲۶')) {
    const curated = slugKey(slug) === slugKey('شرایط_پذیرش_دانشگاه‌های_اتریش_برای_ایرانیان_۲۰۲۶') ? [
      'پذیرش_دانشگاه_در_اتریش_برای_متقاضیان_بین‌المللی',
      'شرایط_تحصیل_در_دانشگاه‌های_اتریش_بدون_مدرک',
      'ویزای_دانشجویی_اتریش_۲۰۲۷_شش_گام_از_پذیرش_تا_سفارت'
    ] : [
      'هزینه_تحصیل_در_اتریش_۲۰۲۶',
      'ویزای_دانشجویی_اتریش_۲۰۲۷_شش_گام_از_پذیرش_تا_سفارت',
      'شرایط_تحصیل_در_دانشگاه\u200cهای_اتریش_بدون_مدرک',
      'پذیرش_دانشگاه_در_اتریش_برای_متقاضیان_بین\u200cالمللی',
      'کار_دانشجویی_در_اتریش_۲۰۲۷_AMS_و_سقف_بیست_ساعت',
      'تحصیل_در_اتریش_با_مدرک_زبان_انگلیسی',
      'تبدیل_اقامت_دانشجویی_اتریش_به_کارت_قرمز-سفید-قرمز',
      'شهریهٔ_دانشگاههای_دولتی_اتریش_در_۲۰۲۶_۲۷'
    ];
    for (const wanted of curated) {
      if (picks.length >= 3) break;
      const found = list.find((article) => article && slugKey(article.slug) === slugKey(wanted));
      if (found && slugKey(found.slug) !== slugKey(slug)) picks.push(found);
    }
  }
  for (let step = 1; picks.length < 3 && step <= list.length; step++) {
    const candidate = list[(hash + step * 17) % list.length];
    if (!candidate || candidate.slug === slug) continue;
    if (picks.some((picked) => picked.slug === candidate.slug)) continue;
    picks.push(candidate);
  }
  const related = picks.map((article) => (
    `<li style="margin:0 0 8px"><a href="/article/${encodeURIComponent(article.slug)}" style="color:#0b5c72;text-decoration:none;font-weight:700">${escAttr(article.title || article.slug || '')}</a></li>`
  )).join('');
  return `<aside aria-label="قدم بعدی شما" style="margin:0 0 24px;border:1px dashed #efd6a4;background:#fffaf0;border-radius:16px;padding:16px 18px;direction:rtl">
    <p style="margin:0 0 10px;font-weight:800;color:#0b2933">قدم بعدی شما</p>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.9;color:#3d5962">شرایط خودتان را در ۲ دقیقه بسنجید و بعد مقاله‌های مرتبط را بخوانید.</p>
    <p style="margin:0 0 12px"><a href="/assessment/" style="display:inline-block;background:#f5a623;color:#08222b;font-weight:800;text-decoration:none;padding:10px 18px;border-radius:10px">ارزیابی رایگان اقامت ←</a></p>
    <ul style="margin:0;padding:0;list-style:none">${related}</ul>
  </aside>`;
}

/* بخش «مقاله‌های پرطرفدار دیاکو» که پیش‌تر زیر فوتر تزریق می‌شد حذف شده
   است. تابع خالی می‌ماند تا فراخوانی‌های موجود نشکنند. */
function diaWithHomeLinks(html) {
  return html;
}

/* بخش «نقشه تعاملی ویزاها و مقاصد رسمی» از صفحهٔ اصلی حذف شده است. فقط روی
   مسیر / پنهان و از DOM برداشته می‌شود؛ صفحهٔ /نقشه-تعاملی دست‌نخورده است. */
/* بخش «دفاتر بین‌المللی دیاکو» در صفحهٔ اصلی اسلایدر می‌شود: یک کارت در هر
   نما، دکمهٔ قبل/بعد، نقطه‌ها و حرکت خودکار آرام. ساختار React دست‌نخورده
   می‌ماند؛ فقط کلاس و کنترل‌ها به همان شبکه اضافه می‌شوند. */
function diaOfficeSlider(html, pathname) {
  const p = String(pathname || '/').split(/[?#]/)[0];
  if (p !== '/' && p !== '') return html;
  if (!html || html.includes('otr-offices-slider')) return html;
  const css = `<style id="otr-offices-slider">
#about .otr-offices-wrap{position:relative}
#about .otr-offices-track{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;padding:4px 2px 14px;scrollbar-width:none}
#about .otr-offices-track::-webkit-scrollbar{display:none}
#about .otr-offices-track>figure{flex:0 0 100%;max-width:520px;margin:0;scroll-snap-align:center}
#about .otr-offices-track>figure>div{aspect-ratio:16/9}
#about .otr-offices-track>figure img{height:100%;width:100%;object-fit:cover;display:block}
#about .otr-offices-nav{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:6px}
#about .otr-offices-btn{width:40px;height:40px;border-radius:999px;border:1px solid #dbe3e8;background:#fff;color:#0b2933;font-size:22px;line-height:1;display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 16px -10px rgba(8,40,51,.5);transition:background .2s,color .2s}
#about .otr-offices-btn:hover{background:#0b2933;color:#fff}
#about .otr-offices-dots{display:flex;align-items:center;gap:8px}
#about .otr-offices-dot{width:9px;height:9px;border-radius:999px;border:0;background:#cbd5dc;cursor:pointer;padding:0;transition:width .2s,background .2s}
#about .otr-offices-dot.is-on{width:26px;background:#c98a12}
@media(max-width:767px){#services div.mt-12:has(input),#services div.mt-6.rounded-2xl.backdrop-blur-md{display:none!important}}@media(max-width:640px){#about .otr-offices-track>figure{flex-basis:100%}}
@media(max-width:767px){#services .otr-m-hide{display:none!important}}
</style>`;
  const js = `<script id="otr-offices-slider-js">(function(){
  var TITLE='دفاتر بین‌المللی دیاکو';
  function build(){
    if(document.querySelector('#about .otr-offices-track')) return;
    var host=document.getElementById('about'); if(!host) return;
    var h=[].slice.call(host.querySelectorAll('h3')).filter(function(x){return x.textContent.trim().indexOf(TITLE)===0;})[0];
    if(!h) return;
    var card=h.closest('div.rounded-3xl'); if(!card) return;
    var grid=null, figs=card.querySelectorAll('figure');
    for(var fi=0;fi<figs.length;fi++){ var par=figs[fi].parentElement; if(par && par.querySelectorAll(':scope > figure').length>1){ grid=par; break; } }
    if(!grid || grid.getAttribute('data-otr-slider')) return;
    grid.setAttribute('data-otr-slider','1');
    grid.classList.add('otr-offices-track');
    var wrap=document.createElement('div'); wrap.className='otr-offices-wrap';
    grid.parentNode.insertBefore(wrap,grid); wrap.appendChild(grid);
    var nav=document.createElement('div'); nav.className='otr-offices-nav';
    nav.innerHTML='<button type="button" class="otr-offices-btn" data-dir="-1" aria-label="دفتر قبلی">‹</button><div class="otr-offices-dots"></div><button type="button" class="otr-offices-btn" data-dir="1" aria-label="دفتر بعدی">›</button>';
    wrap.appendChild(nav);
    var items=[].slice.call(grid.children), dots=nav.querySelector('.otr-offices-dots'), idx=0, timer=null;
    items.forEach(function(_,k){var b=document.createElement('button');b.type='button';b.className='otr-offices-dot';b.setAttribute('aria-label','دفتر '+(k+1));b.addEventListener('click',function(){go(k);});dots.appendChild(b);});
    function paint(){ [].forEach.call(dots.children,function(d,ix){d.classList.toggle('is-on',ix===idx);}); }
    function go(k){ idx=Math.max(0,Math.min(items.length-1,k)); var it=items[idx], gr=grid.getBoundingClientRect(), ir=it.getBoundingClientRect(); var delta=(ir.left-gr.left)-(grid.clientWidth-ir.width)/2; try{ grid.scrollBy({left:delta,behavior:'smooth'}); }catch(e){ grid.scrollLeft+=delta; } paint(); }
    function stop(){ if(timer){clearInterval(timer);timer=null;} }
    function start(){ stop(); if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; timer=setInterval(function(){ go(idx>=items.length-1?0:idx+1); },7000); }
    nav.addEventListener('click',function(e){var b=e.target.closest('[data-dir]'); if(!b) return; go(idx+Number(b.getAttribute('data-dir'))); start();});
    grid.addEventListener('scroll',function(){ var tr=grid.getBoundingClientRect(), c=tr.left+tr.width/2, best=0, dist=1e9; items.forEach(function(it,ix){ var r=it.getBoundingClientRect(), d=Math.abs((r.left+r.width/2)-c); if(d<dist){dist=d;best=ix;} }); if(best!==idx){idx=best;paint();} },{passive:true});
    wrap.addEventListener('mouseenter',stop); wrap.addEventListener('mouseleave',start); wrap.addEventListener('focusin',stop);
    grid.scrollLeft=0; paint(); trimMobile();
    function vis(){ var r=wrap.getBoundingClientRect(); return r.bottom>0 && r.top<window.innerHeight; }
    try{ new IntersectionObserver(function(es){ es.forEach(function(e){ e.isIntersecting?start():stop(); }); },{threshold:0.15}).observe(wrap); }catch(e){ start(); }
    wrap.addEventListener('touchstart',stop,{passive:true});
  }
  /* در موبایل ردیف دسته‌بندی‌ها و نوار مرتب‌سازی پنهان می‌شود؛ فقط کارت‌های
     خدمات و فلش‌های خودشان می‌مانند. */
  function trimMobile(){
    var sec=document.getElementById('services'); if(!sec) return;
    if(!window.__otrTrimChip){
      var chip=[].slice.call(sec.querySelectorAll('button')).filter(function(b){return b.textContent.trim().indexOf('همه ')===0 && b.textContent.indexOf('خدمات تخصصی')>-1;})[0];
      if(chip){ var row=chip.parentElement && chip.parentElement.parentElement; if(row){ row.classList.add('otr-m-hide'); window.__otrTrimChip=1; } }
    }
    if(!window.__otrTrimBar){
      var bar=[].slice.call(sec.querySelectorAll('.container > div')).filter(function(d){return String(d.className).indexOf('mt-6')>-1 && d.textContent.indexOf('سورت بر اساس')>-1;})[0];
      if(bar){ bar.classList.add('otr-m-hide'); window.__otrTrimBar=1; }
    }
  }
  /* در موبایل کارت‌های خدمات هر ۶ ثانیه خودکار جلو می‌روند؛ با لمس یا
     دیدن دوبارهٔ بخش ادامه می‌دهند. در دسکتاپ کاری نمی‌کنند. */
  function autoServices(){
    if(window.__otrAutoSvc) return;
    var sec=document.getElementById('services'); if(!sec) return;
    var dots=[].slice.call(sec.querySelectorAll('button[aria-label^="اسلاید "]'));
    if(dots.length<2) return;
    window.__otrAutoSvc=1;
    var timer=null, mq=window.matchMedia('(max-width:767px)');
    function idx(){ for(var i=0;i<dots.length;i++){ if(dots[i].className.indexOf('bg-white/20')===-1) return i; } return 0; }
    var last=-1, lastAt=Date.now();
    function tick(){ if(!mq.matches) return; var i=idx(), now=Date.now(); if(i!==last){ last=i; lastAt=now; return; } if(now-lastAt<8000) return; dots[(i+1)%dots.length].click(); last=-1; lastAt=now; }
    function start(){ if(timer||!mq.matches) return; if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; timer=setInterval(tick,6000); }
    function stop(){ if(timer){clearInterval(timer);timer=null;} }
    try{ new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting) start(); else stop(); }); },{threshold:0.2}).observe(sec); }catch(e){ start(); }
    sec.addEventListener('touchstart',function(){ stop(); setTimeout(start,14000); },{passive:true});
    sec.addEventListener('mouseenter',stop); sec.addEventListener('mouseleave',start);
    if(mq.addEventListener) mq.addEventListener('change',function(){ mq.matches?start():stop(); });
  }
  var idle=window.requestIdleCallback?function(fn){return window.requestIdleCallback(fn,{timeout:1500});}:function(fn){return setTimeout(fn,400);};
  function run(){ idle(function(){ build(); trimMobile(); autoServices(); }); }
  function boot(){ run(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
  var mo=null, queued=false;
  function schedule(){ if(queued) return; queued=true; setTimeout(function(){ queued=false; run(); }, 400); }
  try{ mo=new MutationObserver(schedule); mo.observe(document.documentElement,{childList:true,subtree:true}); }catch(e){}
})();<\/script>`;
  return html.replace('</head>', css + js + '</head>');
}

/* شاخص‌های کلیدی عملکرد در موبایل به اسلایدری افقی و خودکار تبدیل می‌شود. */
function diaMetricsSlider(html, pathname) {
  if (!html || html.includes('otr-metrics-slider')) return html;
  const css = `<style id="otr-metrics-slider">
@media(max-width:767px){
#metrics .mt-12.grid{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;padding:4px 2px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#metrics .mt-12.grid::-webkit-scrollbar{display:none}
#metrics .mt-12.grid>div{flex:0 0 86%;max-width:360px;scroll-snap-align:center}
}
</style>`;
  const js = `<script id="otr-metrics-slider-js">(function(){
  function mq(){ return window.matchMedia('(max-width:767px)').matches; }
  function go(track, items, k){ var i=Math.max(0,Math.min(items.length-1,k)), tr=track.getBoundingClientRect(), ir=items[i].getBoundingClientRect(); var d=(ir.left-tr.left)-(track.clientWidth-ir.width)/2; try{ track.scrollBy({left:d,behavior:'smooth'}); }catch(e){ track.scrollLeft+=d; } }
  function build(){
    var sec=document.getElementById('metrics'); if(!sec || sec.querySelector('[data-otr-metrics]')) return;
    var track=[].slice.call(sec.querySelectorAll('div')).filter(function(d){ return String(d.className).indexOf('mt-12')>-1 && String(d.className).indexOf('grid')>-1 && d.children.length>2; })[0];
    if(!track) return;
    track.setAttribute('data-otr-metrics','1');
    var items=[].slice.call(track.children), timer=null;
    function current(){ var tr=track.getBoundingClientRect(), c=tr.left+tr.width/2, best=0, dist=1e9;
      items.forEach(function(it,ix){ var r=it.getBoundingClientRect(), d=Math.abs((r.left+r.width/2)-c); if(d<dist){dist=d;best=ix;} }); return best; }
    function stop(){ if(timer){ clearInterval(timer); timer=null; } }
    function start(){ if(timer || !mq()) return; if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      timer=setInterval(function(){ var c=current(); go(track, items, c>=items.length-1?0:c+1); },5000); }
    track.addEventListener('touchstart',stop,{passive:true});
    track.addEventListener('touchend',function(){ setTimeout(start,9000); },{passive:true});
    track.addEventListener('mouseenter',stop); track.addEventListener('mouseleave',start);
    try{ new IntersectionObserver(function(es){ es.forEach(function(e){ e.isIntersecting?start():stop(); }); },{threshold:0.2}).observe(track); }catch(e){ start(); }
    window.addEventListener('resize',function(){ if(!mq()) stop(); });
  }
  function boot(){ build(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
  var queued=false;
  function schedule(){ if(queued) return; queued=true; setTimeout(function(){ queued=false; build(); }, 400); }
  try{ new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true}); }catch(e){}
})();</script>`;
  return html.replace('</head>', css + js + '</head>');
}

/* در موبایل، سرتیترهای آرشیو وبلاگ پنهان و اسلایدر مقالات خودکار می‌شود. */
/* در موبایل سرتیترهای آرشیو وبلاگ پنهان می‌شوند. اسلایدر مقالات خودِ سایت
   خودکار است، پس حرکت اضافی اضافه نمی‌کنیم. */
function diaBlogMobile(html, pathname) {
  if (!html || html.includes('otr-blog-mobile')) return html;
  const css = `<style id="otr-blog-mobile">
@media(max-width:767px){
#blog .container>div:first-child>div:last-child,
#blog .container>div:nth-child(2),
#blog .container>div:nth-child(3){display:none!important}
}
</style>`;
  return html.replace('</head>', css + '</head>');
}

/* حباب‌های تزئینی هیروی صفحهٔ اصلی (هاله‌های محو) با نسبت ۲۵٪ و ۳۳٪ ارتفاع
   بخش جا می‌گیرند. تا ری‌اکت کامل بالا نیامده، ارتفاع این بخش دو بار عوض
   می‌شود و همان دو هاله در دید کاربر می‌پرند؛ اندازه‌گیری، همین دو عنصر را
   تنها منبع جابه‌جایی چیدمان (CLS = ۰٫۱۲۷) نشان داد. حالا در موبایل جای آن‌ها
   با پیکسل ثابت می‌شود تا تغییر ارتفاع بخش، آن‌ها را جابه‌جا نکند. دسکتاپ
   دست‌نخورده است. */
function diaHomeCls(html, pathname) {
  const p = String(pathname || '/').split(/[?#]/)[0];
  if (p !== '/' && p !== '') return html;
  if (!html || html.includes('otr-dia-cls')) return html;
  const style = `<style id="otr-dia-cls">
@media(max-width:767px){
.diaco-marble-canvas>div[class*="bg-white/70"][class*="blur-"]{top:296px!important}
.diaco-marble-canvas>div[class*="bg-slate-300/30"][class*="blur-"]{top:395px!important}
}
/* حباب‌های تزئینی محو (blur) در هیروی صفحهٔ اصلی دیر جای‌گیری می‌کنند و
   بیشترین سهم پرش چیدمان صفحهٔ اصلی از حرکت همین عنصر مطلق بود. */
main#main-content > div.relative > div.absolute[class*="blur-"]{display:none!important}
@media(min-width:768px){
.diaco-marble-canvas>div[class*="bg-white/70"][class*="blur-"]{top:364px!important}
.diaco-marble-canvas>div[class*="bg-slate-300/30"][class*="blur-"]{top:485px!important}
/* در دسکتاپ اسکرول‌بار کلاسیک با اضافه‌شدن محتوای ری‌اکت ظاهر می‌شود و عرض
   صفحه را ۱۵ پیکسل کم می‌کند؛ همهٔ محتوا افقی جابه‌جا می‌شود (۰.۰۰۹ از CLS).
   با رزروکردن جای اسکرول‌بار از اول، این جابه‌جایی رخ نمی‌دهد. */
html{scrollbar-gutter:stable}
}
/* لودر تمام‌صفحه (z-index 10000) تا نصب ری‌اکت روی پوستهٔ سرور می‌ماند و کاربر
   فقط چرخ‌گر می‌بیند. پوستهٔ سرور خودش محتوا و تصویر هیرو دارد، پس لودر کنار
   می‌رود (موبایل و دسکتاپ) و همان محتوا از ثانیهٔ اول دیده می‌شود. */
#boot-loader{display:none!important}
}
</style>`;
  return html.replace('</head>', style + '</head>');
}

/* CSS کوچک صفحهٔ اصلی (موبایل، ریل کنار و مدیا) مستقیم داخل HTML می‌رود تا
   به‌جای سه درخواست مسدودکنندهٔ رندر، در همان پاسخ اول بیاید. فایل‌ها همان
   فایل‌های نسخه‌دار قبلی هستند و فقط برای مسیر خانه درون‌ریزی می‌شوند. */
function diaInlineHomeCss(html, pathname) {
  const p = String(pathname || '/').split(/[?#]/)[0];
  if (p !== '/' && p !== '') return html;
  if (!html || html.includes('otr-dia-inline-css')) return html;
  const files = [
    ['mobile.css', /<link\b[^>]*href="\/mobile\.css(?:\?[^"]*)?"[^>]*>\s*/i],
    ['blog-assets/dia-rail.css', /<link\b[^>]*href="\/blog-assets\/dia-rail\.css(?:\?[^"]*)?"[^>]*>\s*/i],
    ['blog-assets/dia-pathway-media.css', /<link\b[^>]*href="\/blog-assets\/dia-pathway-media\.css(?:\?[^"]*)?"[^>]*>\s*/i]
  ];
  if (!diaInlineHomeCss.cache) diaInlineHomeCss.cache = new Map();
  let styles = '';
  for (const [rel, re] of files) {
    if (!re.test(html)) continue;
    let css = diaInlineHomeCss.cache.get(rel);
    if (css === undefined) {
      try { css = fs.readFileSync(path.join(DIA_DIR, rel), 'utf8'); } catch (error) { css = ''; }
      diaInlineHomeCss.cache.set(rel, css);
    }
    if (!css) continue;
    html = html.replace(re, '');
    styles += `<style data-dia-inline="${rel}">${css}</style>`;
  }
  if (!styles) return html;
  return html.replace('</head>', `<!--otr-dia-inline-css-->${styles}</head>`);
}

function diaHideHomeMap(html, pathname) {
  const p = String(pathname || '/').split(/[?#]/)[0];
  if (p !== '/' && p !== '') return html;
  if (!html || html.includes('otr-dia-hide-map')) return html;
  const style = '<style id="otr-dia-hide-map">#interactive-map{display:none!important}</style>';
  const script = '<script id="otr-dia-hide-map-js">(function(){function k(){var e=document.getElementById("interactive-map");if(e&&e.parentNode)e.parentNode.removeChild(e);}if(document.readyState!=="loading")k();document.addEventListener("DOMContentLoaded",k);try{new MutationObserver(k).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}setTimeout(k,1200);setTimeout(k,2500);})();<\/script>';
  return html.replace('</head>', style + script + '</head>');
}

/* بخش متنی سرور-رندرشدهٔ صفحهٔ اصلی؛ بیرون از #root می‌ماند تا بعد از نصب ری‌اکت
   هم حذف نشود. متن و لینک‌های توصیفی آن همان چیزی است که کرالر بدون
   جاوااسکریپت می‌بیند و به لینک‌سازی داخلی صفحهٔ اصلی کمک می‌کند. */
const HOME_FAQ = [
  {
    q: 'اتریش‌نشین چیست و چه خدماتی ارائه می‌دهد؟',
    a: 'اتریش‌نشین یک رسانه و راهنمای مستقل فارسی‌زبان دربارهٔ زندگی، کار، تحصیل و اقامت در اتریش است. در این سایت راهنماهای جامع، ۳۵۹ مقالهٔ تخصصی، ۳۸ ابزار محاسباتی، خدمات پس از ورود و اخبار اتریش را می‌بینید. محتوا بر پایهٔ منابع رسمی اتریش تهیه می‌شود و اتریش‌نشین مشاورهٔ حقوقی یا وکالت مهاجرتی ارائه نمی‌دهد.',
    links: [['/about', 'دربارهٔ اتریش‌نشین'], ['/editorial', 'تحریریه و روش کار'], ['/articles', 'آرشیو مقالات']]
  },
  {
    q: 'برای مهاجرت کاری یا تحصیلی به اتریش از کجا شروع کنم؟',
    a: 'اول مسیر مناسب را بر اساس مدرک، سابقهٔ کار، زبان و بودجه انتخاب کنید. راهنمای کار، راهنمای مهاجرت و ابزار انتخاب مسیر، تصویر کلی مسیرهای قانونی مثل کارت RWR، کارت آبی، ویزای جستجوی کار و اقامت تحصیلی را نشان می‌دهند. شرایط رسمی را همیشه در migration.gv.at و oesterreich.gv.at بررسی کنید.',
    links: [['/guide/work', 'راهنمای کار در اتریش'], ['/guide/immigration', 'راهنمای مهاجرت به اتریش'], ['/tools', '۳۸ ابزار محاسباتی']]
  },
  {
    q: 'تمکن مالی و هزینهٔ زندگی در اتریش چقدر است؟',
    a: 'مبلغ تمکن مالی و هزینهٔ زندگی هر سال تغییر می‌کند و به درآمد، اجاره، بیمه، شهر و تعداد اعضای خانواده بستگی دارد. برای برآورد اولیه از ماشین‌حساب‌های تمکن مالی، هزینهٔ زندگی و حقوق خالص به ناخالص استفاده کنید و برای تصمیم نهایی به منابع رسمی مراجعه کنید.',
    links: [['/tools', 'ابزارهای محاسباتی'], ['/service', 'صفحه‌های خدمات'], ['/cost-of-living', 'هزینهٔ زندگی در اتریش']]
  },
  {
    q: 'آیا اتریش‌نشین مشاورهٔ حقوقی یا وکالت انجام می‌دهد؟',
    a: 'نه. اتریش‌نشین یک رسانهٔ اطلاع‌رسانی و راهنمای مستقل است و جایگزین وکیل یا مشاور حقوقی نیست. ارزیابی پرونده در سامانهٔ ارزیابی رایگان فقط برای شناخت اولیهٔ مسیرهاست و تصمیم نهایی با مراجع رسمی اتریش است.',
    links: [['/faq', 'پرسش‌های متداول'], ['/assessment', 'ارزیابی رایگان'], ['/lawyer', 'وکیل و مشاورهٔ حقوقی']]
  },
  {
    q: 'اطلاعات اتریش‌نشین چقدر به‌روز و قابل استناد است و خطا را چطور گزارش کنم؟',
    a: 'هر مقاله صفحهٔ روش کار، تاریخ بازبینی و منابع رسمی دارد و نویسندهٔ همهٔ مقالات «تحریریهٔ اتریش‌نشین» است. با این حال قوانین و مبلغ‌ها تغییر می‌کنند؛ پیش از اقدام، منابع رسمی را بررسی کنید. اگر خطایی دیدید از صفحهٔ تماس گزارش دهید تا اصلاح شود.',
    links: [['/editorial', 'تحریریه و روش کار'], ['/contact', 'تماس با ما']]
  }
];
const HOME_FAQ_HTML = HOME_FAQ.map((item) => {
  const links = (item.links || []).map(([href, label]) => `<a href="${href}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${label}</a>`).join(' · ');
  return `      <div class="oh-faq__item" style="border:1px solid #e6edf0;border-radius:12px;padding:12px 14px;margin:0 0 8px;background:#fff">\n        <h3 style="margin:0 0 6px;font-size:15px;line-height:1.9;color:#0b2933">${item.q}</h3>\n        <p style="margin:0;font-size:13.5px;line-height:2;color:#3d5962">${item.a}${links ? ' ' + links : ''}</p>\n      </div>`;
}).join('\n');
const HOME_FAQ_LD = '<script type="application/ld+json">' + JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  '@id': 'https://otrish-iran.ir/#faq',
  mainEntity: HOME_FAQ.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a + (item.links && item.links.length ? ' ' + item.links.map((l) => l[1]).join('، ') : '') }
  }))
}).replace(/<\//g, '<\\/') + '</script>';
const HOME_GUIDE = `
  <section class="oh-guide" id="oh-guide" aria-labelledby="oh-guide-title">
    <div class="oh-guide__in">
      <div class="oh-guide__head">
        <h2 id="oh-guide-title">پاسخ کوتاه: اتریش‌نشین چیست؟</h2>
        <p><strong>اتریش‌نشین</strong> یک رسانهٔ مستقل و راهنمای فارسی‌زبان برای زندگی، کار، تحصیل و اقامت در اتریش است. این سایت مسیرهای قانونی اقامت، هزینه‌ها، مدارک و زندگی روزمره در اتریش را با تکیه بر منابع رسمی مثل migration.gv.at، oesterreich.gv.at، AMS و ÖGK توضیح می‌دهد و ۳۵۹ مقاله، ۳۸ ابزار محاسباتی و راهنماهای گام‌به‌گام دارد. اتریش‌نشین مشاورهٔ حقوقی یا وکالت مهاجرتی ارائه نمی‌دهد.</p>
        <p>برای شروع، یکی از مسیرهای زیر را انتخاب کنید یا پرسش‌های متداول پایین را ببینید.</p>
        <p style="margin:8px 0 0;font-size:13px;line-height:2;color:#3d5962">این راهنما را <a href="/author" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">تحریریهٔ اتریش‌نشین</a> تهیه می‌کند؛ <a href="/editorial" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">تحریریه و روش کار</a> را ببینید.</p>
      </div>
      <ul class="oh-guide__chips">
        <li><a href="/immigration">مسیرهای اقامت ۲۰۲۶</a></li>
        <li><a href="/tools">۳۸ ماشین‌حساب رایگان</a></li>
        <li><a href="/assessment">ارزیابی رایگان اقامت</a></li>
        <li><a href="/arrival">ورود و ویزا</a></li>
        <li><a href="/after-arrival">روزهای اول بعد از ورود</a></li>
        <li><a href="/settlement">۸ اقدام ضروری پس از ورود</a></li>
        <li><a href="/turkey">راه اتریش از طریق ترکیه</a></li>
        <li><a href="/austria">راهنمای زندگی در اتریش</a></li>
        <li><a href="/cost-of-living">هزینهٔ زندگی</a></li>
        <li><a href="/guide">راهنمای جامع</a></li>
        <li><a href="/faq">پرسش‌های متداول</a></li>
        <li><a href="/articles">مجلهٔ مقالات</a></li>
        <li><a href="/service">خدمات و پرونده‌ها</a></li>
        <li><a href="/needs">نیازمندی‌های فارسی‌زبانان در اتریش</a></li>
        <li><a href="/lawyer">وکیل و مشاورهٔ حقوقی</a></li>
        <li><a href="/doctors">مهاجرت پزشکان به اتریش</a></li>
        <li><a href="/news">اخبار اتریش</a></li>
      </ul>
      <div id="home-paths-2026" aria-label="مسیرهای اصلی اتریش‌نشین" style="flex:1 1 100%;box-sizing:border-box;margin:14px 0 4px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#fff">
        <h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">مسیرهای اصلی: کار، تحصیل، الحاق خانواده، پزشکان و وکالت</h2>
        <ul style="margin:0;padding-right:18px;font-size:13.5px;line-height:2;color:#1f3d46">
          <li><a href="/guide/work" style="color:#0e5568;font-weight:700">کار در اتریش و کارت قرمز-سفید-قرمز (RWR)</a> — مسیرهای کاری، آستانهٔ امتیاز و مدارک.</li>
          <li><a href="/article/%D8%AA%D8%AD%D8%B5%DB%8C%D9%84_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4_%DB%B2%DB%B0%DB%B2%DB%B6" style="color:#0e5568;font-weight:700">تحصیل در اتریش ۲۰۲۶</a> — پذیرش، شهریه، زبان و ویزای دانشجویی.</li>
          <li><a href="/arrival/rwr-plus-familiennachzug" style="color:#0e5568;font-weight:700">الحاق خانواده با RWR Plus</a> — شرط درآمد، مدارک و زمان‌بندی.</li>
          <li><a href="/doctors" style="color:#0e5568;font-weight:700">مهاجرت پزشکان و دندانپزشکان به اتریش</a> — تأیید مدرک، زبان و مجوز کار.</li>
          <li><a href="/lawyer" style="color:#0e5568;font-weight:700">وکیل ایرانی در اتریش</a> — وکلای فارسی‌زبان و هزینهٔ مشاوره.</li>
          <li><a href="/immigration-calendar" style="color:#0e5568;font-weight:700">تقویم تعطیلات رسمی اتریش ۲۰۲۶</a> — تاریخ شمسی و میلادی تعطیلات.</li>
          <li><a href="/service/%DA%A9%D8%A7%D8%B1%D8%AA-rwr-%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">کارت RWR اتریش</a> · <a href="/service/%DA%A9%D8%A7%D8%B1%D8%AA-%D8%A2%D8%A8%DB%8C-%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">کارت آبی (بلوکارت) اتریش</a> · <a href="/service/%D8%A7%D9%82%D8%A7%D9%85%D8%AA-%D8%AA%D9%85%DA%A9%D9%86-%D9%85%D8%A7%D9%84%DB%8C-%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">اقامت تمکن مالی اتریش</a></li>
        </ul>
      </div>
      <div id="home-local-2026" aria-label="خدمات محلی فارسی‌زبانان در اتریش" style="flex:1 1 100%;box-sizing:border-box;margin:0 0 4px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#fff">
        <h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">فهرست خدمات محلی فارسی‌زبانان در وین و اتریش</h2>
        <ul style="margin:0;padding-right:18px;font-size:13.5px;line-height:2;color:#1f3d46">
          <li><a href="/needs/vokala-irani-otrich/" style="color:#0e5568;font-weight:700">وکیل ایرانی در اتریش</a> — راهنمای انتخاب وکیل فارسی‌زبان، بررسی مجوز در کانون وکلا و ثبت پروفایل وکیل.</li>
          <li><a href="/needs/persische-aerzte-wien/" style="color:#0e5568;font-weight:700">پزشکان ایرانی و فارسی‌زبان در وین</a> — فهرست پزشکان با تخصص، منطقه، نشانی و شمارهٔ تماس.</li>
          <li><a href="/needs/persische-supermaerkte-wien/" style="color:#0e5568;font-weight:700">سوپرمارکت‌های ایرانی در وین</a> — سوپرمارکت‌ها، نانوایی‌ها و قنادی‌های فارسی‌زبان به تفکیک منطقه.</li>
          <li><a href="/needs" style="color:#0e5568;font-weight:700">نیازمندی‌های فارسی‌زبانان در اتریش (۵۰۷ کسب‌وکار)</a> — پزشک، مترجم، حسابدار، بیمه، رستوران و بیشتر.</li>
        </ul>
      </div>
      <div id="home-community-services-2026" aria-label="جامعه ایرانیان و خدمات فارسی‌زبان در اتریش" style="flex:1 1 100%;box-sizing:border-box;margin:0 0 4px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#fff">
        <h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">جامعه ایرانیان اتریش و خدمات فارسی‌زبان</h2>
        <ul style="margin:0;padding-right:18px;font-size:13.5px;line-height:2;color:#1f3d46">
          <li><a href="/article/%D8%A7%DB%8C%D8%B1%D8%A7%D9%86%DB%8C%D8%A7%D9%86_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">جامعه ایرانیان اتریش</a> — جمعیت، پراکندگی و شهرهای اصلی ایرانیان در اتریش.</li>
          <li><a href="/needs" style="color:#0e5568;font-weight:700">نیازمندی‌ها و کسب‌وکارها</a> — دایرکتوری ۵۰۷ کسب‌وکار و خدمت فارسی‌زبان در اتریش.</li>
          <li><a href="/lawyer" style="color:#0e5568;font-weight:700">راهنمای انتخاب وکیل ایرانی در اتریش</a> — چه زمانی وکیل لازم دارید، هزینه‌ها و روش بررسی مجوز وکیل.</li>
          <li><a href="/feature/persian-dir" style="color:#0e5568;font-weight:700">پزشکان و خدمات تخصصی</a> — پزشکان، مترجمان، رستوران‌ها و سایر خدمات فارسی‌زبان با فیلتر شهر و دسته.</li>
          <li><a href="/service-finder" style="color:#0e5568;font-weight:700">خدمات بر اساس شهر</a> — نقشهٔ پزشکان، مترجمان، فروشگاه‌ها، رستوران‌ها و خدمات فارسی‌زبان در شهرهای اتریش.</li>
        </ul>
      </div>
      <div id="home-life-iranians-2026" aria-label="زندگی ایرانیان در اتریش" style="flex:1 1 100%;box-sizing:border-box;margin:0 0 4px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#fff">
        <h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">زندگی ایرانیان در اتریش؛ از خدمات روزمره تا تجربه زندگی</h2>
        <p style="margin:0 0 8px;font-size:13.5px;line-height:2;color:#3d5962">زندگی در اتریش برای ایرانیان فقط به مهاجرت و دریافت اقامت محدود نمی‌شود. پیدا کردن پزشک فارسی‌زبان، آشنایی با جامعه ایرانی، شناخت فرهنگ اتریشی و استفاده از تجربه سایر هم‌وطنان می‌تواند مسیر زندگی در این کشور را آسان‌تر کند. در اتریش‌نشین می‌توانید از راهنماهای کاربردی زیر استفاده کنید:</p>
        <ul style="margin:0;padding-right:18px;font-size:13.5px;line-height:2;color:#1f3d46">
          <li>برای آشنایی با جامعه و پراکندگی ایرانیان، <a href="/article/%D8%A7%DB%8C%D8%B1%D8%A7%D9%86%DB%8C%D8%A7%D9%86_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">ایرانیان مقیم اتریش</a> را ببینید.</li>
          <li>برای پیدا کردن پزشک، دندان‌پزشک و وکیل فارسی‌زبان، <a href="/article/%D9%BE%DB%8C%D8%AF%D8%A7_%DA%A9%D8%B1%D8%AF%D9%86_%D9%BE%D8%B2%D8%B4%DA%A9_%D8%AF%D9%86%D8%AF%D8%A7%D9%86%D9%BE%D8%B2%D8%B4%DA%A9_%D9%88_%D9%88%DA%A9%DB%8C%D9%84_%D9%81%D8%A7%D8%B1%D8%B3%DB%8C%E2%80%8C%D8%B2%D8%A8%D8%A7%D9%86_%D8%AF%D8%B1_%D9%88%DB%8C%D9%86" style="color:#0e5568;font-weight:700">راهنمای پزشک، دندان‌پزشک و وکیل فارسی‌زبان در وین و اتریش</a> را ببینید.</li>
          <li>برای آشنایی با چالش‌ها و واقعیت‌های زندگی مهاجران، <a href="/article/%D8%AA%D8%AC%D8%B1%D8%A8%D9%87_%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">تجربه زندگی در اتریش در ماه اول و سال اول</a> را مطالعه کنید.</li>
          <li>برای شناخت بهتر جامعه میزبان، <a href="/article/%D8%B1%D9%81%D8%AA%D8%A7%D8%B1_%D9%85%D8%B1%D8%AF%D9%85_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4_%D8%A8%D8%A7_%D8%A7%DB%8C%D8%B1%D8%A7%D9%86%DB%8C%D8%A7%D9%86" style="color:#0e5568;font-weight:700">رفتار مردم اتریش با ایرانیان و تفاوت‌های فرهنگی</a> را بخوانید.</li>
        </ul>
        <p style="margin:8px 0 0;font-size:12.5px;line-height:2;color:#3d5962">اتریش‌نشین همراه شماست تا زندگی در اتریش را آگاهانه‌تر و آسان‌تر تجربه کنید.</p>
      </div>
      <div id="home-key-tools" aria-label="ابزارهای کلیدی اتریش‌نشین" style="flex:1 1 100%;box-sizing:border-box;margin:14px 0 10px;padding:14px 16px;border:1px solid #d9e6e9;border-radius:14px;background:#f4fafb">
        <h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">سه ابزار پرکاربرد اتریش‌نشین</h2>
        <ul style="margin:0;padding-right:18px;font-size:13.5px;line-height:2;color:#1f3d46">
          <li><a href="/tools/%D8%AD%D9%82%D9%88%D9%82-%D9%86%D8%A7%D8%AE%D8%A7%D9%84%D8%B5-%D8%A8%D9%87-%D8%AE%D8%A7%D9%84%D8%B5" style="color:#0e5568;font-weight:700">محاسبه‌گر Brutto-Netto (حقوق ناخالص به خالص ۲۰۲۶)</a> — بیمهٔ اجتماعی، مالیات و Familienbonus را در چند ثانیه کم می‌کند.</li>
          <li><a href="/tools/%D9%87%D8%B2%DB%8C%D9%86%D9%87-%D8%B2%D9%86%D8%AF%DA%AF%DB%8C-%D8%AF%D8%B1-%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e5568;font-weight:700">ماشین‌حساب هزینهٔ زندگی در اتریش</a> — اجاره، خوراک، حمل‌ونقل و انرژی را بین وین و ایالت‌ها مقایسه می‌کند.</li>
          <li><a href="/tools/%D8%A7%D9%85%D8%AA%DB%8C%D8%A7%D8%B2-%DA%A9%D8%A7%D8%B1%D8%AA-rwr" style="color:#0e5568;font-weight:700">محاسبه‌گر امتیاز کارت قرمز-سفید-قرمز (RWR)</a> — شانس رسیدن به حدنصاب ۵۵ امتیازی مسیر کار را نشان می‌دهد.</li>
        </ul>
        <p style="margin:8px 0 0;font-size:12px;line-height:1.9;color:#5a6c70">همهٔ ۳۸ ابزار رایگان‌اند؛ روش محاسبه، منبع داده و تاریخ به‌روزرسانی بالای هر ابزار نوشته شده است. آخرین بازبینی این بخش: ۱۹ دسامبر ۲۰۲۶ (2026-12-19). منابع رسمی: <a href="https://www.oesterreich.gv.at/" target="_blank" rel="noopener">oesterreich.gv.at</a> · <a href="https://www.wien.gv.at/" target="_blank" rel="noopener">wien.gv.at</a> · <a href="https://www.ams.at/" target="_blank" rel="noopener">ams.at</a> · <a href="https://www.gesundheitskasse.at/" target="_blank" rel="noopener">ÖGK</a> · <a href="https://www.finanzonline.gv.at/" target="_blank" rel="noopener">FinanzOnline</a></p>
      </div>
      <p class="oh-guide__note" style="margin-top:2px;font-size:11.5px;line-height:2">تازه‌های مجله: <a href="/article/%D8%A7%D8%B9%D8%AA%D8%A8%D8%A7%D8%B1_%D9%85%D8%A7%D9%84%DB%8C%D8%A7%D8%AA%DB%8C_%D9%88%D8%A7%D9%84%D8%AF_%D8%AA%D9%86%D9%87%D8%A7_%D9%88_%D8%AA%DA%A9%D8%AF%D8%B1%D8%A2%D9%85%D8%AF" style="color:#0e4d5f;text-decoration:none;font-weight:600">اعتبار مالیاتی والد تنها</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%B4%D9%85%D8%A7%D8%B1%D9%87%D9%87%D8%A7%DB%8C_%D8%A7%D8%B6%D8%B7%D8%B1%D8%A7%D8%B1%DB%8C_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e4d5f;text-decoration:none;font-weight:600">شماره‌های اضطراری اتریش</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87_%D8%AC%D8%A7%D9%85%D8%B9_%D8%B1%D9%88%DB%8C%D8%AF%D8%A7%D8%AF%D9%87%D8%A7_%D8%AC%D8%B4%D9%86%D9%88%D8%A7%D8%B1%D9%87_%D9%87%D8%A7%DB%8C_%D8%A8%D9%87%D8%A7%D8%B1%D9%87_%D9%88" style="color:#0e4d5f;text-decoration:none;font-weight:600">رویدادهای بهاره و جشنواره‌ها</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%A7%D9%86%D8%AC%D9%85%D9%86_%D9%81%D8%B1%D9%87%D9%86%DA%AF%DB%8C_%D8%A7%DB%8C%D8%B1%D8%A7%D9%86%DB%8C%D8%A7%D9%86_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e4d5f;text-decoration:none;font-weight:600">انجمن فرهنگی ایرانیان</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%A7%D8%B7%D9%84%D8%A7%D8%B9%DB%8C%D9%87_%D8%A8%D8%AE%D8%B4_%DA%A9%D9%86%D8%B3%D9%88%D9%84%DB%8C_%D8%B3%D9%81%D8%A7%D8%B1%D8%AA_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4_%D8%AF%D8%B1_%D8%AA%D9%87%D8%B1%D8%A7%D9%86" style="color:#0e4d5f;text-decoration:none;font-weight:600">اطلاعیه کنسولی سفارت</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%A7%D8%B1%D8%AA%D8%A8%D8%A7%D8%B7%D8%A7%D8%AA_%D8%A8%DB%8C%D9%86%D9%81%D8%B1%D8%AF%DB%8C_%D9%88_%D8%AF%D9%88%D8%B3%D8%AA%DB%8C%D8%A7%D8%A8%DB%8C_%D8%AF%D8%B1_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e4d5f;text-decoration:none;font-weight:600">دوستیابی و ارتباطات</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C_%D8%B1%D8%B2%D9%88%D9%85%D9%87_%D9%88_%D8%A7%D9%86%DA%AF%DB%8C%D8%B2%D9%87%D9%86%D8%A7%D9%85%D9%87_%D8%A7%D8%B3%D8%AA%D8%A7%D9%86%D8%AF%D8%A7%D8%B1%D8%AF_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e4d5f;text-decoration:none;font-weight:600">رزومه و انگیزه‌نامه</a> <span aria-hidden="true" style="color:#c2d0d4">·</span> <a href="/article/%D8%A2%D8%B4%D9%86%D8%A7%DB%8C%DB%8C_%D8%A8%D8%A7_%D8%B3%DB%8C%D8%B3%D8%AA%D9%85_%D8%A8%D8%A7%D8%B2%D9%86%D8%B4%D8%B3%D8%AA%DA%AF%DB%8C_%D8%A7%D8%AA%D8%B1%DB%8C%D8%B4" style="color:#0e4d5f;text-decoration:none;font-weight:600">سیستم بازنشستگی اتریش</a></p>
      <div class="oh-faq" id="home-faq" aria-label="پرسش‌های متداول دربارهٔ اتریش‌نشین">
        <h2 style="margin:18px 0 10px;font-size:18px;color:#102a2e">پرسش‌های متداول دربارهٔ اتریش‌نشین و مهاجرت به اتریش</h2>
${HOME_FAQ_HTML}
      </div>
      <p class="oh-guide__note">سؤالی دارید؟ <a href="/faq">پرسش‌های پرتکرار</a> یا <a href="/contact">تماس با ما</a>. این سایت جایگزین <a href="/lawyer">وکیل و مشاور حقوقی</a> نیست.</p>
    </div>
  </section>
`;

function homeHtmlEntry() {
  if (HOME_HTML_ENTRY) return HOME_HTML_ENTRY;
  if (!INDEX_TEMPLATE) return null;
  /* ?v=650: نسخهٔ سبک تصویر قهرمان. فایل‌های assets یک‌ساله و immutable
     کش می‌شوند؛ با عوض‌کردن محتوای همان نام، مرورگر نسخهٔ قدیمی را یک سال
     نگه می‌داشت. پارامتر نسخه کلید کش را عوض می‌کند تا تصویر سبک فوری بیاید. */
  const preload = [
    '<link rel="preload" as="image" href="/assets/home-hero-2026-otrish-iran.webp" imagesrcset="/assets/home-hero-2026-otrish-iran-960.webp 960w, /assets/home-hero-2026-otrish-iran.webp 1280w" imagesizes="(min-width: 1280px) 1280px, 100vw" media="(min-width: 768px)" fetchpriority="high">',
    '<link rel="preload" as="image" href="/assets/home-hero-2026-otrish-iran-mobile-640.webp" imagesrcset="/assets/home-hero-2026-otrish-iran-mobile-480.webp 480w, /assets/home-hero-2026-otrish-iran-mobile-640.webp 640w" imagesizes="100vw" media="(max-width: 767px)" fetchpriority="high">'
  ].join('\n    ');
  /* پوستهٔ استاتیک صفحهٔ اصلی: هیرو، تیتر و متن‌های بخش اول بدون جاوااسکریپت
     رندر می‌شوند تا FCP و LCP منتظر باندل ۵۱۵ کیلوبایتی نمانند. همهٔ استایل‌ها
     inline و مستقل از CSS بیرونی‌اند. ری‌اکت بعداً همین محتوا را جایگزین می‌کند. */
  const startLinks = [
    ['مسیرهای اقامت', '/immigration'],
    ['راهنمای زندگی در اتریش', '/austria'],
    ['روزهای اول بعد از ورود', '/after-arrival'],
    ['۸ اقدام ضروری پس از ورود', '/settlement'],
    ['هزینه زندگی', '/cost-of-living'],
    ['پرسش‌های متداول', '/faq'],
    ['اخبار', '/news']
  ].map(([title, href]) => `<a href="${href}" style="color:#0e4d5f;text-decoration:none;font-weight:700;font-size:13px;white-space:nowrap">${title}</a>`)
    .join('<span aria-hidden="true" style="color:#9db4bd;margin:0 6px">·</span>');

  /* پوستهٔ استاتیک بیرون از #root و absolute است، پس حذفش هنگام mount شدن React
     هیچ جهش چیدمانی (CLS) نمی‌سازد. چیدمانش عمداً با هیروی واقعی مو‌به‌مو یکی است
     (کارت تصویر، نوار معرفی، سپس تیتر) تا لحظهٔ جایگزینی هم هیچ پرش دیداری نداشته باشد. */
  const homePlaceholder = `
  <style>
    #otr-prehero{position:absolute;top:0;left:0;right:0;z-index:40;background:#fff;overflow:hidden;
      box-sizing:border-box;direction:rtl;font-family:Vazirmatn,system-ui,-apple-system,'Segoe UI',sans-serif;
      margin:0 auto;max-width:1280px;padding:93px 16px 16px}
    #otr-prehero .otr-card{border:1px solid #e2e8f0;border-radius:24px;overflow:hidden;background:#f8fafc}
    #otr-prehero .otr-card img{width:100%;height:auto;display:block;aspect-ratio:16/9;object-fit:cover}
    #otr-prehero .otr-card p{margin:0;padding:10px 14px;font-size:12px;color:#4a6570}
    #otr-prehero .otr-head{padding:172px 0 0}
    #otr-prehero .otr-eyebrow{margin:0 0 8px;font-size:12px;color:#0e4d5f}
    #otr-prehero h1{margin:0 0 10px;max-width:24ch;font-size:clamp(1.45rem,4.4vw,2.35rem);line-height:1.5;color:#0b2933;font-weight:800}
    #otr-prehero .otr-lead{margin:0 0 16px;max-width:62ch;font-size:1rem;line-height:2;color:#3d5962}
    #otr-prehero .otr-cta{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 18px}
    #otr-prehero .otr-cta a{text-decoration:none;padding:11px 20px;border-radius:10px;font-size:14px}
    #otr-prehero .otr-cta a.primary{background:#f5a623;color:#08222b;font-weight:800}
    #otr-prehero .otr-cta a.secondary{border:1px solid #0b2933;color:#0b2933;font-weight:700}
    #otr-prehero .otr-links{margin:0}
    @media (max-width:767px){#otr-prehero{min-height:calc(1497px - 0.586 * 100vw)}#otr-prehero .otr-head{padding-top:207px}#otr-prehero .otr-card img{aspect-ratio:760/444}}
    @media (min-width:768px) and (max-width:1023px){#otr-prehero{min-height:1674px}#otr-prehero .otr-head{padding-top:147px}}
    @media (min-width:1024px){#otr-prehero{min-height:1556px}#otr-prehero .otr-head{padding-top:90px}}
    /* تا وقتی محتوای React نیامده، بخش راهنما زیر #root خالی در ابتدای صفحه دیده می‌شد
       و با رندر React نزدیک ۱۰٬۰۰۰ پیکسل پایین می‌رفت (CLS موبایل ۱٫۱). تا پایان
       جایگزینی پنهان است و هم‌زمان با نمایش محتوای اصلی ظاهر می‌شود. */
    #oh-guide{display:none}
    html.otr-prehero-done #oh-guide{display:block}
    /* تصویر هیروی React کمی کوچک‌تر از تصویر پوستهٔ استاتیک (۲ پیکسل حاشیهٔ تیره)
       رندر می‌شود تا کاندید LCP دوباره و دیرتر ثبت نشود. */
    .otr-hero-img{width:calc(100% - 4px)!important;height:calc(100% - 4px)!important;margin:2px auto!important}
    @media (max-width:767px){
      /* در نمای اول موبایل دکمه‌های شناور روی دکمه‌های هیرو می‌افتادند؛
         تا وقتی هیرو در صفحه دیده می‌شود پنهان‌اند و بعد برمی‌گردند. */
      html.otr-hero-inview [id^="otrish-assess"],
      html.otr-hero-inview [id^="otrish-tools"],
      html.otr-hero-inview #otr-wa{opacity:0!important;pointer-events:none!important;visibility:hidden!important}
    }
  </style>
  <noscript><style>#otr-prehero{position:static;min-height:0!important}#oh-guide{display:block!important}</style></noscript>
  <div id="otr-prehero">
    <div class="otr-card">
      <picture>
        <source media="(max-width: 767px)" srcset="/assets/home-hero-2026-otrish-iran-mobile-480.webp 480w, /assets/home-hero-2026-otrish-iran-mobile-640.webp 640w" sizes="100vw">
        <img src="/assets/home-hero-2026-otrish-iran.webp" srcset="/assets/home-hero-2026-otrish-iran-960.webp 960w, /assets/home-hero-2026-otrish-iran.webp 1280w" sizes="(min-width: 1280px) 1280px, 100vw" alt="مجموعه اتریش‌نشین — Otrish-Iran Group | پل ارتباطی و تجاری بین ایران و اتریش" width="1200" height="675" fetchpriority="high" decoding="async">
      </picture>
      <p>مجموعه اتریش‌نشین · پورتال جامع فارسی‌زبانان مقیم اتریش</p>
    </div>
    <div class="otr-head">
      <p class="otr-eyebrow">اتریش‌نشین؛ از اولین قدم مهاجرت تا ساختن یک زندگی موفق در اتریش.</p>
      <h1>راهنمای مستقل زندگی و مهاجرت در اتریش + خدمات فارسی‌زبان</h1>
      <p class="otr-lead">اینجا فقط یک وب‌سایت نیست؛ مرجع فارسی‌زبان شما برای دسترسی به اطلاعات مهاجرت، اقامت، کار، تحصیل، حقوق و دستمزد، خدمات شهری و نیازهای روزمره زندگی در اتریش است.</p>
      <p class="otr-cta">
        <a class="primary" href="/assessment">شروع ارزیابی هوشمند ←</a>
        <a class="secondary" href="/immigration">همهٔ مسیرهای مهاجرت</a>
      </p>
      <p class="otr-links">${startLinks}</p>
    </div>
  </div>
  <script>(function(){var done=false;
    /* این اسکریپت داخل خود placeholder و قبل از <div id="root"> اجرا می‌شود؛
       پس باید تا آماده شدن #root صبر کند، وگرنه ناظر هیچ‌وقت وصل نمی‌شود
       و پوسته تا پایان مهلت ۷ ثانیه‌ای روی صفحه می‌ماند. */
    function drop(){if(done)return;done=true;document.documentElement.classList.add('otr-prehero-done');var el=document.getElementById('otr-prehero');if(el)el.remove();}
    function whenReady(){requestAnimationFrame(function(){setTimeout(drop,60);});}
    function attach(root){
      whenReady();
      if(!('MutationObserver' in window))return;
      var mo=new MutationObserver(function(){
        if(root.children.length>0){mo.disconnect();whenReady();}
      });
      mo.observe(root,{childList:true});
    }
    function boot(){
      var root=document.getElementById('root');
      if(!root){setTimeout(boot,50);return;}
      if(root.children.length>0){attach(root);return;}
      if('MutationObserver' in window){
        var mo=new MutationObserver(function(){
          if(root.children.length>0){mo.disconnect();attach(root);}
        });
        mo.observe(root,{childList:true});
      }
    }
    if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot);}else{boot();}
    setTimeout(drop,7000);})();</script>
  <script defer src="/assets/otrish-hero-2026.js?v=20261221a"></script>`;
  /* پیش‌بارگذاری تصویر قهرمان در اولین خط <head> تا پیش از اسکریپت‌ها و استایل‌ها
     شروع شود و LCP زودتر بیاید. */
  /* پیش‌بارگذاری تصویر قهرمان باید بعد از <meta name="viewport"> بیاید؛ وگرنه
     پیش‌خوان مرورگر در موبایل عرض پیش‌فرض ۹۸۰ را می‌بیند، شرط min-width:768px
     را درست می‌داند و تصویر ۱۳۰ کیلوبایتی دسکتاپ را هم روی موبایل دانلود می‌کند. */
  const homeHtml = INDEX_TEMPLATE
    .replace(/(<meta name="viewport"[^>]*>)/i, (m) => `${m}\n    ${preload}`)
    .replace('</head>', `    <link rel="stylesheet" href="/assets/otrish-home-guide-20261207.css?v=20261207a">\n    ${HOME_FAQ_LD}\n  </head>`)
    .replace('<div id="root"></div>', `${homePlaceholder}<div id="root"></div>${HOME_GUIDE}`);
  /* استایل‌ها دیگر داخل HTML تزریق نمی‌شوند (~۲۱۱KB کمتر) و از فایل مشترک کش‌شده می‌آیند. */
  HOME_HTML_ENTRY = makeHtmlEntry(applyBundlePreload(inlineHomeCssBundle(withToolsPill(withAssessmentPill(homeHtml)))));
  return HOME_HTML_ENTRY;
}
const ARTICLE_SNAPSHOTS = (() => {
  try {
    const raw = fs.readFileSync(path.join(MAIN_DIR, 'articles-prerender.json'), 'utf8');
    const articles = JSON.parse(raw).articles || {};
    /* کلید جست‌وجو باید همان slugKey باشد. چند نامک حروف لاتین بزرگ دارند
       (IT، RWR، ECTS، VFS) و با کلید خام پیدا نمی‌شدند؛ نتیجه این بود که صفحه
       از مسیر دادهٔ جزئیات رندر می‌شد و فهرست مطالب، شرح نویسنده و بلوک
       «مقالات مرتبط» را از دست می‌داد. */
    const keyed = {};
    for (const [slug, article] of Object.entries(articles)) {
      keyed[String(slug).replace(/\u200c/g, '').trim().toLowerCase()] = article;
    }
    return keyed;
  } catch (e) {
    console.warn('[prerender] snapshot file missing:', e.message);
    return {};
  }
})();
const slugKey = value => String(value || '').replace(/\u200c/g, '').trim().toLowerCase();
/* برچسب‌های خودِ مقاله برای بلوک برچسب‌های پایان صفحه. */
function articleTagsForPath(pathname) {
  const match = /^\/article\/([^/]+)\/?$/i.exec(String(pathname || ''));
  if (!match) return [];
  let slug = match[1];
  try { slug = decodeURIComponent(slug); } catch (error) { /* همان مقدار خام */ }
  const snapshot = ARTICLE_SNAPSHOTS[slugKey(slug)];
  return snapshot && Array.isArray(snapshot.tags) ? snapshot.tags : [];
}
const escAttr = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------------- SEO helpers: SERP titles, article schema, image dimensions ---------------- */
const IMAGE_DIMS = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'image-dims.json'), 'utf8')); }
  catch (e) { return {}; }
})();
function imageDims(src) {
  const clean = String(src || '').replace(/^https?:\/\/otrish-iran\.ir/, '').split('?')[0].split('#')[0];
  const key = clean.replace(/^\//, '');
  return IMAGE_DIMS[key] || null;
}
/* ابعاد تصویر برای جلوگیری از جابه‌جایی چیدمان هنگام بارگذاری */
function imageSizeAttr(src) {
  const dims = imageDims(src);
  return dims ? ' width="' + dims[0] + '" height="' + dims[1] + '"' : '';
}
/* عنوان SERP باید ۵۰ تا ۶۰ کاراکتر باشد؛ عنوان کامل و H1 دست‌نخورده می‌ماند. */
function serpTitle(full) {
  let text = String(full || '').replace(/\s+/g, ' ').trim();
  if ([...text].length > 60) {
    text = [...text].slice(0, 60).join('').replace(/\s+\S*$/, '').replace(/[،؛,:;.\-–—|]+$/, '').trim();
  }
  if ([...text].length < 50 && !/otrish-iran\.ir|اتریش‌نشین/.test(text)) {
    const suffixes = [' | اتریش‌نشین', ' | راهنمای کامل اتریش‌نشین', ' | راهنمای کاربردی', ' | اتریش'];
    for (const suffix of suffixes) {
      const len = [...text].length + [...suffix].length;
      if (len >= 50 && len <= 60) { text += suffix; break; }
    }
  }
  return text;
}
/* یکتا بودن عنوان‌های SERP در کل مقاله‌ها (بدون تغییر عنوان کامل). */
const SERP_TITLES = (() => {
  const map = new Map();
  const used = new Set();
  for (const article of Object.values(ARTICLE_SNAPSHOTS)) {
    let title = serpTitle(article.title);
    if (used.has(title)) {
      const suffix = ' | اتریش‌نشین';
      const room = 60 - [...suffix].length;
      const candidate = [...title].slice(0, room).join('').replace(/\s+\S*$/, '') + suffix;
      if (!used.has(candidate) && [...candidate].length <= 62) title = candidate;
    }
    used.add(title);
    if (article.canonical) map.set(article.canonical, title);
  }
  return map;
})();
const OG_IMAGES = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'og-images.json'), 'utf8')); }
  catch (e) { return {}; }
})();
/* تصویر OG اختصاصی هر صفحه: کلید = مسیر صفحه، مقدار = فایل تصویر ۱۲۰۰×۶۳۰. */
const OG_PAGE_CARDS = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'og-page-cards.json'), 'utf8')); }
  catch (e) { return {}; }
})();
const ogCardIndex = new Map();
for (const [k, v] of Object.entries(OG_PAGE_CARDS)) {
  const p = String(k).split(/[?#]/)[0];
  ogCardIndex.set(p.length > 1 ? p.replace(/\/+$/, '') : '/', v);
}
function ogCardPath(pathname) {
  const p = String(pathname || '/').split(/[?#]/)[0];
  const key = p.length > 1 ? p.replace(/\/+$/, '') : '/';
  return ogCardIndex.get(key) || null;
}
/* تصویر OG را در HTML یک صفحه عوض می‌کند (برای صفحه‌های غیر از مقاله). */
function applyOgCard(html, pathname) {
  const card = ogCardPath(pathname);
  if (!card) return html;
  const url = SITE_ORIGIN + '/' + card;
  return String(html)
    .replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, `$1${url}$2`)
    .replace(/(<meta\s+property="twitter:image"\s+content=")[^"]*(")/i, `$1${url}$2`)
    .replace(/(<meta\s+property="og:image:width"\s+content=")[^"]*(")/i, '$11200$2')
    .replace(/(<meta\s+property="og:image:height"\s+content=")[^"]*(")/i, '$1630$2');
}
function ogImageFor(src) {
  const clean = String(src || '').replace(/^https?:\/\/otrish-iran\.ir/, '').replace(/^\/+/, '').split('?')[0];
  const rel = OG_IMAGES[clean];
  if (rel) return SITE_ORIGIN + '/' + rel;
  /* اگر برای تصویر مقاله نسخهٔ مخصوص og ساخته نشده، خودِ تصویر مقاله را
     بده (نه لوگوی عمومی) تا شبکه‌های اجتماعی و Discover تصویر همان
     موضوع را ببینند. تصویرهای خیلی کوچک کنار می‌روند. */
  const dims = clean.startsWith('assets/') ? IMAGE_DIMS[clean] : null;
  if (dims && dims[0] >= 800) return SITE_ORIGIN + '/' + clean;
  return SITE_ORIGIN + '/assets/images/og-default-1200x630.webp';
}
function articleHeroHtml(data) {
  if (!data || !data.image) return '';
  const dims = imageDims(data.image);
  const size = dims ? ` width="${dims[0]}" height="${dims[1]}"` : '';
  /* ?v=650: تصویر قهرمان سبک (۶۵۰px/q60) با کلید کش تازه بیاید، نه نسخهٔ
     immutable قبلی که یک سال در مرورگر و لبهٔ هاست می‌ماند. */
  const heroSrc = String(data.image).includes('?') ? data.image : data.image + '?v=650';
  return `<figure class="otrish-hero" style="margin:0 0 24px"><img src="${escAttr(heroSrc)}" alt="${escAttr(data.h1 || data.title)}"${size} loading="eager" decoding="async" fetchpriority="high" style="width:100%;height:auto;border-radius:16px;display:block"></figure>`;
}
/* پرسش و پاسخ بلوک FAQ را از HTML مقاله می‌خواند؛ برای مقاله‌هایی که
   JSON-LD آماده ندارند تا نتیجهٔ غنی FAQ ساخته شود. */
function faqPairsFromBody(body) {
  const html = String(body || '');
  const start = html.search(/<h2[^>]*id="faq"/i);
  if (start === -1) return [];
  const rest = html.slice(start);
  const end = rest.search(/<h2[^>]*id="(?!faq)/i);
  const block = end === -1 ? rest : rest.slice(0, end);
  const pairs = [];
  const re = /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  const text = (s) => String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  while ((m = re.exec(block)) && pairs.length < 12) {
    const q = text(m[1]);
    const a = text(m[2]);
    if (q && a) pairs.push({ q, a });
  }
  return pairs;
}

/* نویسندهٔ Organization باید نشانی (url) داشته باشد؛ گوگل این را در Articles
   به‌صورت «Missing field url (optional)» گزارش می‌کند. */
function withAuthorUrl(author) {
  if (Array.isArray(author)) return author.map(withAuthorUrl);
  if (!author || typeof author !== 'object') return author;
  if (author.url) return author;
  return { ...author, url: SITE_ORIGIN + '/' };
}

function buildArticleJsonLd(data, slug) {
  let parsed = [];
  try {
    const loaded = JSON.parse(data.jsonLd || '[]');
    parsed = Array.isArray(loaded) ? loaded.filter(Boolean) : [loaded];
  } catch (e) { parsed = []; }
  const baseArticle = parsed.find(node => node && (node['@type'] === 'Article' || node['@type'] === 'BlogPosting')) || {};
  const baseFaq = parsed.find(node => node && node['@type'] === 'FAQPage');
  const guide = GUIDE_META[guideSlugForArticle(slug)] || GUIDE_META.living;
  const guideUrl = guide.path.startsWith('http') ? guide.path : SITE_ORIGIN + guide.path;
  const article = {
    '@type': 'Article',
    '@id': `${data.canonical}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': data.canonical },
    url: data.canonical,
    headline: data.h1 || baseArticle.headline || data.title,
    description: data.description,
    /* تصویر قهرمان برای LCP سبک (۶۵۰px) شد؛ داده‌ساختاری همچنان تصویر
       ۱۲۰۰×۶۳۰ را اعلام می‌کند تا نتیجهٔ غنی گوگل کامل بماند. */
    image: [String(data.image || '').startsWith('http') ? data.image : SITE_ORIGIN + (data.image || '')],
    isAccessibleForFree: true,
    datePublished: data.published,
    dateModified: data.modified,
    inLanguage: 'fa-IR',
    author: { ...ARTICLE_AUTHOR },
    /* سازمان برند یک‌بار در قالب پایه (index.html) تعریف شده؛ این‌جا فقط به همان
       @id ارجاع می‌دهیم تا گوگل دو Organization با فیلدهای تکراری نبیند. */
    publisher: { '@id': SITE_ORIGIN + '/#organization' },
    articleSection: guide.label,
    speaksAs: undefined
  };
  delete article.speaksAs;
  if (Array.isArray(data.citations) && data.citations.length) article.citation = data.citations;
  if (Array.isArray(data.keywords) && data.keywords.length) article.keywords = data.keywords.slice(0, 10).join('، ');
  if (data.body) {
    const plain = String(data.body).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const wc = plain ? plain.split(' ').length : 0;
    if (wc > 50) article.wordCount = wc;
  }
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': `${data.canonical}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: SITE_ORIGIN + '/' },
      { '@type': 'ListItem', position: 2, name: 'مقالات', item: SITE_ORIGIN + '/articles' },
      { '@type': 'ListItem', position: 3, name: guide.label, item: guideUrl },
      { '@type': 'ListItem', position: 4, name: data.h1 || data.title, item: data.canonical }
    ]
  };
  const graph = [article, breadcrumb];
  if (baseFaq && Array.isArray(baseFaq.mainEntity) && baseFaq.mainEntity.length) {
    graph.push({ ...baseFaq, '@id': `${data.canonical}#faq` });
  } else {
    /* مقاله‌هایی که JSON-LD آماده ندارند: از دادهٔ جزئیات یا از خود متن
       مقاله پرسش و پاسخ را بردار تا نتیجهٔ غنی FAQ ساخته شود. */
    const faqs = (Array.isArray(data.faqs) && data.faqs.length ? data.faqs : faqPairsFromBody(data.body))
      .filter((f) => f && f.q && f.a)
      .slice(0, 12);
    if (faqs.length) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${data.canonical}#faq`,
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      });
    }
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

/* فهرست سبک مقالات (دسته‌بندی، عنوان و slug) برای آرشیو کامل و راهنماهای مادر */
const ARTICLE_INDEX = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'articles-index.json'), 'utf8'));
  } catch (e) {
    console.warn('[articles-index] load failed:', e.message);
    return { articles: [], categories: [] };
  }
})();
const ARTICLE_INDEX_BY_SLUG = new Map((ARTICLE_INDEX.articles || []).map(a => [slugKey(a.slug), a]));

/* لینک داخلی از هر مقاله به صفحهٔ کامل مسیر اقامتِ هم‌موضوع: ۱۶ مسیر به‌صورت
   خودکار از دادهٔ ساخته‌شده خوانده می‌شود تا هیچ مقاله‌ای بن‌بست نماند. */
const ARTICLE_SERVICE_LINKS = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'article-service-links.json'), 'utf8'));
  } catch (error) {
    console.warn('[article-service-links] load failed:', error.message);
    return {};
  }
})();
const SERVICE_PAGE_LABELS = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'service-labels.json'), 'utf8'));
  } catch (error) {
    return {};
  }
})();
function articleServiceLinkHtml(slug) {
  const url = ARTICLE_SERVICE_LINKS[slugKey(slug)];
  if (!url) return '';
  const label = SERVICE_PAGE_LABELS[url] || 'صفحهٔ کامل این مسیر';
  return `\n<p class="otrish-service-link" style="margin:26px 0 8px;padding:12px 14px;border:1px solid #e3ddd3;border-radius:14px;background:#fbfaf7;font-size:13.5px;line-height:2;color:#33484c">`
    + `مسیر کامل این موضوع: <a href="${escAttr(encodeURI(url))}" style="color:#0e5568;font-weight:800;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(label)}</a> — شرایط، مدارک و گام‌های ۲۰۲۶ در یک صفحه.`
    + `</p>\n`;
}

/* لینک داخلی از مقاله‌های هم‌موضوع مجله به مقالهٔ «۸ اقدام ضروری پس از ورود به
   اتریش» (/settlement): نقشه از data/article-settlement-links.json خوانده می‌شود،
   هر مقاله جملهٔ و لنگرمتن خودش را دارد تا لینک‌سازی طبیعی بماند. */
const ARTICLE_SETTLEMENT_LINKS = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'article-settlement-links.json'), 'utf8'));
    const map = new Map();
    for (const [key, entry] of Object.entries(raw)) {
      if (entry && entry.label) map.set(slugKey(key), entry);
    }
    return map;
  } catch (error) {
    console.warn('[article-settlement-links] load failed:', error.message);
    return new Map();
  }
})();
function articleSettlementLinkHtml(slug) {
  const entry = ARTICLE_SETTLEMENT_LINKS.get(slugKey(slug));
  if (!entry) return '';
  return `\n<p class="otrish-settlement-link" style="margin:18px 0 8px;padding:12px 14px;border:1px solid #e6dccf;border-radius:14px;background:#fdf7ec;font-size:13.5px;line-height:2;color:#4a3b2a">`
    + `${escAttr(entry.text || 'ترتیب درست این کارها')}: `
    + `<a href="/settlement" style="color:#8a4b12;font-weight:800;text-decoration:none;border-bottom:1px dashed #d9b48a">${escAttr(entry.label)}</a>`
    + ` — مهلت‌ها، مدارک و ترتیب ۸ گام در یک صفحه.`
    + `</p>\n`;
}

/* بلوک لینک‌های کاربردی برای مقاله‌های محوری جامعه ایرانیان
   (data/article-community-links.json): از مقاله به دایرکتوری نیازمندی‌ها،
   پزشکان و مترجمان، شهرها و انجمن‌ها مسیر مستقیم می‌دهد. */
const ARTICLE_COMMUNITY_LINKS = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'article-community-links.json'), 'utf8'));
    const map = new Map();
    for (const [key, entry] of Object.entries(raw)) {
      if (entry && Array.isArray(entry.links) && entry.links.length) map.set(slugKey(key), entry);
    }
    return map;
  } catch (error) {
    console.warn('[article-community-links] load failed:', error.message);
    return new Map();
  }
})();
function articleCommunityBlockHtml(slug) {
  const entry = ARTICLE_COMMUNITY_LINKS.get(slugKey(slug));
  if (!entry) return '';
  const items = entry.links.map(([href, label]) => `<li style="margin:7px 0;font-size:13.5px;line-height:2"><a href="${escAttr(encodeURI(String(href)))}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(label)}</a></li>`).join('');
  return `\n<aside class="otrish-community-links" aria-label="${escAttr(entry.heading || 'راهنمای کاربردی')}" style="margin:26px 0 10px;padding:16px 18px;border:1px solid #d9e6e9;border-radius:14px;background:#f7fbfc;direction:rtl">`
    + (entry.heading ? `<h2 style="margin:0 0 8px;font-size:16px;color:#102a2e">${escAttr(entry.heading)}</h2>` : '')
    + (entry.intro ? `<p style="margin:0 0 10px;font-size:13.5px;line-height:2;color:#3d5962">${escAttr(entry.intro)}</p>` : '')
    + `<ul style="margin:0;padding:0;list-style:none">${items}</ul>`
    + (entry.closing ? `<p style="margin:10px 0 0;font-size:12.5px;line-height:2;color:#536a71">${escAttr(entry.closing)}</p>` : '')
    + `</aside>\n`;
}

const CATEGORY_LABELS = Object.fromEntries((ARTICLE_INDEX.categories || []).map(c => [c.id, c.label]));

/* مسیرهای واقعی اپ تک‌صفحه‌ای که باید canonical خودشان را داشته باشند */
const SPA_EXACT_PATHS = new Set(['/about', '/immigration', '/service-finder', '/tracker', '/cost-of-living', '/podcasts', '/workspace']);
const SPA_PREFIX_PATHS = ['/service/', '/feature/', '/housing/', '/podcasts/'];

/* صفحه‌های ابزار (/feature/...) بدون متادیتای اختصاصی، عنوان و توضیحات صفحهٔ
   اصلی را می‌گرفتند و ۹ صفحه با یک عنوان در گوگل ثبت می‌شد. هر مسیر عنوان و
   توضیحات خودش را دارد؛ متن از عنوان و توضیح کارت همان ابزار گرفته شده است. */
const FEATURE_META = new Map([
  ['/feature/arrival-check', {
    title: 'چک‌لیست روزهای اول ورود به اتریش ۲۰۲۶ | اتریش‌نشین',
    description: 'چک‌لیست تعاملی هفتهٔ اول ورود به اتریش: Meldezettel سه‌روزه، حساب بانکی، بیمهٔ ÖGK و کورس زبان؛ هر گام را تیک بزنید و پیشرفت خود را ببینید.'
  }],
  ['/feature/austrian-glossary', {
    title: 'واژه‌نامهٔ آلمانی اتریشی؛ اصطلاحات اداری و روزمره',
    description: 'فرهنگ اصطلاحات آلمانی اتریش (Österreichisches Deutsch): Jänner، Sackerl، Erdäpfel و واژه‌های اداری که در آلمان رایج نیستند، با معنی فارسی.'
  }],
  ['/feature/brutto-netto', {
    title: 'محاسبه حقوق خالص اتریش ۲۰۲۶ (Brutto-Netto)',
    description: 'حقوق ناخالص را به خالص تبدیل کنید: مالیات، بیمهٔ اجتماعی، حقوق ۱۳ و ۱۴ و کلاس مالیاتی، بر اساس نرخ‌های ۲۰۲۶ اتریش.'
  }],
  ['/feature/financial-means', {
    title: 'محاسبه تمکن مالی اتریش ۲۰۲۶ + سهمیهٔ خانواده',
    description: 'موجودی لازم برای اقامت خودحمایتی را دقیق حساب کنید: مبلغ پایه، سهم هر عضو خانواده و نرخ اعمال‌شده در ۲۰۲۶.'
  }],
  ['/feature/letter-builder', {
    title: 'نامه‌نگار رسمی آلمانی برای اداره‌ها | اتریش‌نشین',
    description: 'در چند دقیقه نامهٔ رسمی آلمانی بسازید: پیگیری پرونده در MA35، اعلام تغییر آدرس و درخواست نوبت؛ آمادهٔ چاپ و ارسال.'
  }],
  ['/feature/ma35-branches', {
    title: 'شعبه‌های MA35 وین؛ نقشه، آدرس و مسیر',
    description: 'فهرست شعب ادارهٔ اقامت وین (MA35) در منطقه‌های ۱ تا ۲۳ با آدرس، ساعات کاری، نزدیک‌ترین ایستگاه U-Bahn و شعبهٔ مناسب پروندهٔ شما.'
  }],
  ['/feature/persian-dir', {
    title: 'پزشکان، مترجمان و خدمات فارسی‌زبان در اتریش',
    description: 'فهرست پزشکان، مترجمان، فروشگاه‌ها، رستوران‌ها و خدمات فارسی‌زبان در شهرهای اتریش با شهر، دسته و راه تماس؛ قابل جست‌وجو و فیلتر.'
  }],
  ['/feature/rwr-points', {
    title: 'محاسبه امتیاز کارت قرمز-سفید-قرمز (RWR) ۲۰۲۶',
    description: 'امتیاز خود را برای کارت RWR حساب کنید: مدرک، سابقهٔ کار، زبان، سن و حقوق؛ حد نصاب ۵۵ و ۷۰ امتیاز در ۲۰۲۶.'
  }],
  ['/feature/svs-calc', {
    title: 'محاسبه بیمه و مالیات SVS برای آزادکاران اتریش',
    description: 'مالیات و بیمهٔ SVS فریلنسرها و Gewerbe را برآورد کنید: پایهٔ محاسبه، نرخ‌ها و درآمد خالص ماهانه.'
  }],
  ['/feature/salary-means', {
    title: 'محاسبه‌گر حقوق و تمکن اتریش ۲۰۲۶ | اتریش‌نشین',
    description: 'محاسبه حقوق خالص (Brutto-Netto) و تمکن مالی اقامت اتریش ۲۰۲۶ در یک صفحه: نرخ‌های مالیاتی، بیمه، حقوق ۱۳ و ۱۴ و موجودی لازم برای خانواده.'
  }],
  ['/feature/ma35-letter', {
    title: 'پایشگر شعب MA35 و نامه‌نگار رسمی آلمانی | اتریش‌نشین',
    description: 'شعبه مناسب MA35 وین را برای منطقه ۱ تا ۲۳ پیدا کنید و نامه رسمی آلمانی برای پیگیری پرونده، تغییر آدرس یا درخواست نوبت بسازید.'
  }]
]);

/* محتوای استاتیک صفحه‌های /feature/... برای خزنده‌ها و بازدید اولیه.
   هر صفحه H1، توضیح کوتاه، چند نکتهٔ کاربردی و پیوند داخلی معتبر دارد؛
   اپ React بعد از بارگذاری ابزار تعاملی را پایین همین بلوک رندر می‌کند. */
const FEATURE_CONTENT = new Map([
  ['/feature/arrival-check', {
    h1: 'چک‌لیست روزهای اول ورود به اتریش',
    intro: 'کارهای ضروری هفتهٔ اول ورود به اتریش را به ترتیب انجام دهید تا مهلت‌های قانونی از دست نروند.',
    points: [
      'ثبت نشانی (Meldezettel) در ادارهٔ ثبت احوال محلی ظرف ۳ روز پس از ورود',
      'افتتاح حساب بانکی اتریشی و دریافت IBAN برای پرداخت اجاره و بیمه',
      'ثبت‌نام بیمهٔ سلامت ÖGK و دریافت کارت e-card',
      'شروع کورس زبان آلمانی و فعال‌سازی ID Austria برای خدمات دولتی آنلاین'
    ],
    links: [['/arrival/', 'راهنمای کامل ورود و روزهای اول'], ['/settlement', 'مراحل اسکان و شروع زندگی'], ['/guide/living', 'راهنمای زندگی در اتریش']]
  }],
  ['/feature/austrian-glossary', {
    h1: 'واژه‌نامهٔ آلمانی اتریشی؛ اصطلاحات اداری و روزمره',
    intro: 'در اتریش واژه‌ها و اصطلاحاتی به کار می‌رود که در آلمانی آلمان کمتر می‌شناسید؛ این واژه‌نامه معنی فارسی آن‌ها را توضیح می‌دهد.',
    points: [
      'واژه‌های روزمره مثل Jänner، Sackerl و Erdäpfel',
      'اصطلاحات اداری و نامه‌های رسمی اداره‌ها و بانک‌ها',
      'تفاوت‌های آلمانی اتریشی با آلمانی آلمان در گفتار و نوشتار'
    ],
    links: [['/guide/living', 'راهنمای زندگی روزمره در اتریش'], ['/guide/work', 'زبان و کار در اتریش'], ['/immigration-glossary', 'واژه‌نامهٔ مهاجرت و اقامت']]
  }],
  ['/feature/brutto-netto', {
    h1: 'محاسبه حقوق خالص اتریش ۲۰۲۶ (Brutto-Netto)',
    intro: 'حقوق ناخالص خود را با نرخ‌های ۲۰۲۶ اتریش به حقوق خالص تبدیل کنید و سهم مالیات و بیمه را ببینید.',
    points: [
      'محاسبهٔ مالیات بر درآمد و کلاس مالیاتی',
      'کسر بیمهٔ اجتماعی کارگر و کارفرما',
      'نقش حقوق ۱۳ و ۱۴ در درآمد سالانه',
      'برآورد خالص ماهانه برای بودجه‌بندی زندگی'
    ],
    links: [['/guide/work', 'راهنمای کار و حقوق در اتریش'], ['/cost-of-living', 'هزینهٔ زندگی در اتریش'], ['/tools', 'همهٔ ابزارهای محاسبه']]
  }],
  ['/feature/financial-means', {
    h1: 'محاسبه تمکن مالی اتریش ۲۰۲۶ + سهمیهٔ خانواده',
    intro: 'موجودی لازم برای اقامت خودحمایتی را بر اساس مبلغ پایه و سهم هر عضو خانواده حساب کنید.',
    points: [
      'مبلغ پایهٔ تمکن مالی برای متقاضی اصلی',
      'سهم هر همسر و فرزند همراه',
      'نرخ اعمال‌شده در سال ۲۰۲۶ و نکات اثبات موجودی'
    ],
    links: [['/service/اقامت-تمکن-مالی-اتریش', 'اقامت تمکن مالی اتریش'], ['/guide/residence', 'راهنمای اقامت در اتریش'], ['/guide/immigration', 'راهنمای مهاجرت به اتریش']]
  }],
  ['/feature/letter-builder', {
    h1: 'نامه‌نگار رسمی آلمانی برای اداره‌ها',
    intro: 'در چند دقیقه نامهٔ رسمی آلمانی برای پیگیری پرونده، اعلام تغییر آدرس یا درخواست نوبت بسازید.',
    points: [
      'قالب آماده برای پیگیری پرونده در MA35',
      'اعلام تغییر نشانی و درخواست نوبت',
      'متن رسمی آمادهٔ چاپ و ارسال'
    ],
    links: [['/guide/residence', 'راهنمای اقامت و اداره‌ها'], ['/settlement', 'اسکان و کارهای اداری'], ['/contact', 'راه‌های تماس با اتریش‌نشین']]
  }],
  ['/feature/ma35-branches', {
    h1: 'شعبه‌های MA35 وین؛ نقشه، آدرس و مسیر',
    intro: 'شعبهٔ مناسب ادارهٔ اقامت وین (MA35) را بر اساس منطقه، آدرس و نزدیک‌ترین ایستگاه مترو پیدا کنید.',
    points: [
      'فهرست شعبه‌های MA35 در منطقه‌های ۱ تا ۲۳ وین',
      'آدرس، ساعات کاری و نزدیک‌ترین ایستگاه U-Bahn',
      'انتخاب شعبهٔ مناسب بر اساس نوع پرونده'
    ],
    links: [['/guide/residence', 'راهنمای اقامت و تمدید'], ['/arrival/', 'روزهای اول ورود به اتریش'], ['/settlement', 'مراحل اسکان در وین']]
  }],
  ['/feature/persian-dir', {
    h1: 'پزشکان، مترجمان و خدمات فارسی‌زبان در اتریش',
    intro: 'بانک اطلاعات کوتاه پزشکان، مترجمان، فروشگاه‌ها، رستوران‌ها و سایر خدمات فارسی‌زبان در شهرهای اتریش؛ ۲۲۸ رکورد واقعی دارای شمارهٔ تماس و نشانی از دایرکتوری عمومی، همراه با نمایش مکانی روی نقشهٔ خدمات.',
    points: [
      'پزشک و دندان‌پزشک فارسی‌زبان (از دایرکتوری نیازمندی‌ها)',
      'مترجم، فروشگاه مواد غذایی و رستوران فارسی‌زبان',
      'خدمات و کسب‌وکارها در وین، گراتس، لینتس، زالتسبورگ، اینسبروک، کلاگنفورت و شهرهای کوچک‌تر اتریش',
      'وکلای فارسی‌زبان: تا تأیید عضویت در کانون وکلا فهرست تأییدشده‌ای منتشر نشده است؛ راهنمای انتخاب وکیل را در /lawyer ببینید'
    ],
    note: 'تفاوت این سه صفحه: «نیازمندی‌ها» (/needs) دایرکتوری کامل ۵۰۷ کسب‌وکار در ۱۷ گروه است؛ همین صفحه بانک اطلاعات کوتاه پزشکان، مترجمان، فروشگاه‌ها، رستوران‌ها و خدمات برای جست‌وجوی سریع است؛ و «نقشهٔ خدمات» (/service-finder) موقعیت همین ۲۲۸ رکورد ثبت‌شده را روی نقشهٔ شهرهای اتریش نشان می‌دهد. فقط اطلاعات ثبت‌شده در دایرکتوری عمومی نمایش داده می‌شود و پیش از مراجعه باید با تماس تأیید شود.',
    links: [['/doctors', 'فهرست پزشکان فارسی‌زبان'], ['/lawyer', 'راهنمای انتخاب وکیل ایرانی در اتریش'], ['/service-finder', 'مشاهده موقعیت خدمات روی نقشه'], ['/needs', 'دایرکتوری کامل نیازمندی‌های ایرانیان در اتریش']]
  }],
  ['/feature/rwr-points', {
    h1: 'محاسبه امتیاز کارت قرمز-سفید-قرمز (RWR) ۲۰۲۶',
    intro: 'امتیاز خود را برای کارت RWR بر اساس مدرک، سابقهٔ کار، زبان، سن و حقوق حساب کنید.',
    points: [
      'امتیاز مدرک تحصیلی و سابقهٔ کار',
      'امتیاز مهارت زبان آلمانی یا انگلیسی',
      'امتیاز سن و حقوق پیشنهادی',
      'حد نصاب ۵۵ امتیاز و مسیر ۷۰ امتیازی در ۲۰۲۶'
    ],
    links: [['/service/کارت-rwr-اتریش', 'کارت RWR اتریش'], ['/guide/work', 'کار در اتریش'], ['/guide/immigration', 'راهنمای مهاجرت کاری']]
  }],
  ['/feature/svs-calc', {
    h1: 'محاسبه بیمه و مالیات SVS برای آزادکاران اتریش',
    intro: 'بیمهٔ SVS و مالیات فریلنسرها و صاحبان Gewerbe را برآورد کنید و درآمد خالص ماهانه را ببینید.',
    points: [
      'پایهٔ محاسبهٔ بیمهٔ SVS',
      'نرخ‌های بیمه و مالیات آزادکاران',
      'برآورد درآمد خالص ماهانه'
    ],
    links: [['/guide/work', 'کار و خوداشتغالی در اتریش'], ['/guide/immigration', 'راهنمای مهاجرت و اقامت'], ['/tools', 'ابزارهای محاسبه']]
  }],
  ['/feature/salary-means', {
    h1: 'محاسبه‌گر حقوق و تمکن اتریش ۲۰۲۶',
    intro: 'محاسبه حقوق خالص (Brutto-Netto) و تمکن مالی اقامت اتریش ۲۰۲۶ را یک‌جا انجام دهید: خالص دریافتی، بیمه، مالیات و موجودی لازم برای خانواده.',
    points: [
      'محاسبه حقوق خالص ماهانه با نرخ‌های مالیاتی و بیمه ۲۰۲۶',
      'محاسبه حقوق ۱۳ و ۱۴، بیمه ÖGK و مالیات بر درآمد',
      'برآورد تمکن مالی برای مجرد و خانواده همراه',
      'سهم اعضای خانواده و سقف معافیت اجاره در فرمول تمکن'
    ],
    links: [['/feature/brutto-netto', 'صفحه اختصاصی محاسبه حقوق خالص'], ['/feature/financial-means', 'صفحه اختصاصی محاسبه تمکن مالی'], ['/guide/work', 'راهنمای کار و حقوق در اتریش'], ['/guide/residence', 'راهنمای اقامت در اتریش']]
  }],
  ['/feature/ma35-letter', {
    h1: 'پایشگر شعب MA35 و نامه‌نگار رسمی آلمانی',
    intro: 'شعبه مناسب اداره اقامت وین (MA35) را برای منطقه ۱ تا ۲۳ پیدا کنید و نامه رسمی آلمانی برای پیگیری پرونده، تغییر آدرس یا درخواست نوبت بسازید.',
    points: [
      'فهرست شعب MA35 در منطقه‌های ۱ تا ۲۳ وین با آدرس و راه دسترسی',
      'انتخاب شعبه مناسب بر اساس منطقه سکونت و نوع پرونده',
      'چهار قالب آماده نامه رسمی آلمانی برای مکاتبه با اداره‌ها',
      'خروجی آماده کپی یا فایل متنی همراه شماره پرونده (GZ)'
    ],
    links: [['/feature/ma35-branches', 'صفحه اختصاصی شعبه‌های MA35'], ['/feature/letter-builder', 'صفحه اختصاصی نامه‌نگار آلمانی'], ['/guide/residence', 'راهنمای اقامت و تمدید'], ['/service/نوبت-و-پرونده-ma35', 'نوبت‌ها و پرونده‌های MA35 وین']]
  }]
]);

/* دو صفحهٔ اپ (/tracker و /workspace) هم برای خزنده‌های بدون جاوااسکریپت و
   موتورهای هوش مصنوعی متن ثابت دارند؛ متن از خود صفحه (ورود با گوگل، داشبورد
   مراحل، اتصال به سرویس‌های گوگل) گرفته شده و ادعای تازه‌ای اضافه نمی‌کند. */
FEATURE_CONTENT.set('/tracker', {
  h1: 'پایشگر و پیگیری مراحل پرونده مهاجرتی اتریش',
  intro: 'داشبورد اختصاصی اتریش‌نشین برای ثبت مراحل پرونده، دیدن پیشرفت و همگام‌سازی اطلاعات؛ ورود با حساب گوگل انجام می‌شود.',
  points: [
    'نمودار پیشرفت سه‌مرحله‌ای پرونده متصل به فضای ابری (Firestore)',
    '۷ قالب آماده برای پرونده‌های RWR، تحصیلی و تمکن مالی',
    'ورود امن با حساب گوگل؛ اطلاعات پرونده فقط با دسترسی شخصی شما ذخیره می‌شود',
    'دسترسی اختصاصی تنها برای مالک پرونده'
  ],
  links: [['/assessment/', 'ارزیابی رایگان شانس اقامت'], ['/guide/residence', 'راهنمای اقامت و تمدید'], ['/service/اقامت-تمکن-مالی-اتریش', 'اقامت تمکن مالی اتریش']]
});
FEATURE_CONTENT.set('/workspace', {
  h1: 'ابزارهای مدیریت پرونده مهاجرت به اتریش',
  intro: 'مدیریت مراحل مهاجرت به اتریش با اتصال Google Sheets، Gmail، Drive و Calendar؛ پیگیری مدارک، نوبت‌های سفارت و یادآوری مراحل پرونده.',
  points: [
    'اتصال به Google Sheets، Gmail، Drive و Calendar',
    'پیگیری مدارک و نوبت‌های سفارت در یک صفحه',
    'یادآوری مراحل و مهلت‌های پرونده',
    'داشبورد اختصاصی برای هر پرونده'
  ],
  links: [['/tracker', 'پایشگر مراحل پرونده'], ['/downloads', 'فرم‌ها و لینک‌های رسمی'], ['/assessment/', 'ارزیابی رایگان اقامت']]
});

function featureStaticBlock(p) {
  const c = FEATURE_CONTENT.get(p);
  if (!c) return '';
  const items = c.points.map((t) => `<li style="margin:0 0 6px">${escAttr(t)}</li>`).join('');
  const links = c.links.map(([href, label]) => `<a href="${escAttr(href)}" style="color:#0b5f73;font-weight:700;text-decoration:underline">${escAttr(label)}</a>`).join(' · ');
  return `<style>body:not(:has(#root:empty)) #otr-feature-ssr>h1{display:none}</style>`
    + `<section id="otr-feature-ssr" aria-labelledby="otr-feature-h1" style="max-width:860px;margin:24px auto;padding:20px 22px;border:1px solid #d9e6ea;border-radius:16px;background:#f7fbfc;color:#12323b;font-family:Vazirmatn,system-ui,sans-serif;line-height:1.9;direction:rtl;text-align:right">`
    + `<h1 id="otr-feature-h1" style="font-size:clamp(22px,3vw,30px);line-height:1.5;margin:0 0 10px;color:#0b3b47">${escAttr(c.h1)}</h1>`
    + `<p style="margin:0 0 12px;font-size:16px">${escAttr(c.intro)}</p>`
    + `<ul style="margin:0 0 14px;padding:0 20px 0 0;font-size:15px">${items}</ul>`
    + (c.note ? `<p style="margin:0 0 12px;font-size:15px">${escAttr(c.note)}</p>` : '')
    + `<p style="margin:0;font-size:14px">بیشتر بخوانید: ${links}</p>`
    + `</section>`;
}

/* عنوان، توضیحات، og و twitter همان مسیر را جای متن صفحهٔ اصلی می‌گذارد. */
/* ۱۲ صفحهٔ پادکست عنوان صفحهٔ اصلی را برمی‌گرداندند (عنوان تکراری).
   عنوان و توضیح هر قسمت از دادهٔ خودش خوانده می‌شود. */
try {
  const eps = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'podcasts.json'), 'utf8'));
  for (const ep of eps) {
    if (!ep || !ep.id) continue;
    let t = `قسمت ${ep.n}: ${String(ep.title || '').trim()}`;
    if (t.length > 62) t = t.slice(0, 60).replace(/[\s،؛:.-]+$/, '') + '…';
    let d = String(ep.summary || '').replace(/\s+/g, ' ').trim();
    if (d.length > 158) d = d.slice(0, 155).replace(/[\s،؛:.-]+$/, '') + '…';
    FEATURE_META.set('/podcasts/' + ep.id, { title: t, description: d });
  }
} catch (error) {
  console.warn('[podcast-meta] load failed:', error.message);
}
/* این دو صفحهٔ ابزاری هم عنوان صفحهٔ اصلی را برمی‌گرداندند. */
FEATURE_META.set('/service-finder', {
  title: 'نقشه خدمات فارسی‌زبان اتریش؛ پزشک، وکیل و مترجم',
  description: 'نقشهٔ تعاملی خدمات فارسی‌زبان در اتریش: پزشک، وکیل، مترجم و فروشگاه، با نشانی و شمارهٔ تماس.',
});
FEATURE_META.set('/tracker', {
  title: 'پیگیری وضعیت پروندهٔ اقامت در اتریش | اتریش‌نشین',
  description: 'سوابق درخواست اقامت، نوبت MA35 و پیگیری اداری در اتریش؛ وضعیت پرونده را ببینید.',
});
FEATURE_META.set('/workspace', {
  title: 'ابزارهای مدیریت پرونده مهاجرت به اتریش | اتریش‌نشین',
  description: 'مدیریت مراحل مهاجرت به اتریش با اتصال Google Sheets، Gmail، Drive و Calendar؛ پیگیری مدارک، نوبت‌های سفارت و یادآوری مراحل پرونده.',
});
/* نام صفحه در BreadcrumbList مسیرهای SPA (ویژگی‌ها، نقشهٔ خدمات، پیگیری پرونده) */
const SPA_BREADCRUMB_NAMES = new Map([
  ['/feature/arrival-check', 'چک‌لیست روزهای اول ورود به اتریش'],
  ['/feature/austrian-glossary', 'واژه‌نامهٔ آلمانی اتریشی'],
  ['/feature/brutto-netto', 'محاسبه حقوق خالص اتریش (Brutto-Netto)'],
  ['/feature/financial-means', 'محاسبه تمکن مالی اتریش'],
  ['/feature/letter-builder', 'نامه‌نگار رسمی آلمانی برای اداره‌ها'],
  ['/feature/ma35-branches', 'شعبه‌های MA35 وین'],
  ['/feature/persian-dir', 'پزشکان، مترجمان و خدمات فارسی‌زبان در اتریش'],
  ['/feature/rwr-points', 'محاسبه امتیاز کارت قرمز-سفید-قرمز (RWR)'],
  ['/feature/svs-calc', 'محاسبه بیمه و مالیات SVS برای آزادکاران اتریش'],
  ['/feature/salary-means', 'محاسبه‌گر حقوق و تمکن اتریش'],
  ['/feature/ma35-letter', 'پایشگر شعب MA35 و نامه‌نگار رسمی آلمانی'],
  ['/service-finder', 'نقشهٔ خدمات فارسی‌زبان اتریش'],
  ['/tracker', 'پیگیری وضعیت پروندهٔ اقامت در اتریش'],
  ['/workspace', 'ابزارهای مدیریت پرونده مهاجرت به اتریش'],
]);
function applySpaRouteMeta(html, rawPath) {
  let p = String(rawPath || '/').replace(/\/+$/, '');
  const meta = FEATURE_META.get(p);
  if (!meta) return html;
  const title = escAttr(meta.title);
  const desc = escAttr(meta.description);
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + desc + b)
    .replace(/(<meta\s+property="og:title"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + title + b)
    .replace(/(<meta\s+property="og:description"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + desc + b)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + title + b)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + desc + b)
    .replace(/(<link\s+rel="canonical"\s+href=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + 'https://otrish-iran.ir' + encodeURI(p) + b)
    .replace(/(<meta\s+property="og:url"\s+content=")[\s\S]*?("\s*\/?>)/, (m, a, b) => a + 'https://otrish-iran.ir' + encodeURI(p) + b);
  /* hreflang هر صفحهٔ SPA به خود همان صفحه اشاره کند؛ تگ‌های صفحهٔ اصلی حذف می‌شوند. */
  const selfUrl = 'https://otrish-iran.ir' + encodeURI(p);
  out = out
    .replace(/[ \t]*<link[^>]+hreflang="[^"]*"[^>]*>\s*/gi, '')
    .replace(/<\/head>/i, () => `<link rel="alternate" hreflang="fa" href="${selfUrl}">\n<link rel="alternate" hreflang="x-default" href="${selfUrl}">\n</head>`);
  const block = featureStaticBlock(p);
  if (block) {
    /* در /tracker و /workspace کل صفحه (سربرگ و پابرگ) داخل #root ساخته می‌شود؛
       بلوک ثابت داخل خود #root می‌رود تا وقتی React رندر کرد جای خود را بدهد
       و بالای سربرگ اپ دیده نشود. در صفحه‌های /feature/... بلوک بیرون #root می‌ماند. */
    if (p === '/tracker' || p === '/workspace') out = out.replace('<div id="root"></div>', '<div id="root">' + block + '</div>');
    else out = out.replace('<div id="root"></div>', block + '\n<div id="root"></div>');
  }
  /* BreadcrumbList برای صفحه‌های SPA که اسکیمای مسیر راهنما ندارند. */
  if (!out.includes('"BreadcrumbList"')) {
    const crumbName = SPA_BREADCRUMB_NAMES.get(p) || meta.title.replace(/\s*\|\s*اتریش‌نشین\s*$/, '');
    const crumbLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: 'https://otrish-iran.ir/' },
        { '@type': 'ListItem', position: 2, name: crumbName, item: 'https://otrish-iran.ir' + encodeURI(p) }
      ]
    }).replace(/<\//g, '<\\/');
    out = out.replace('</head>', '<script type="application/ld+json">' + crumbLd + '</script>\n</head>');
  }
  return out;
}

/* ---------------- پیش‌رندر مقاله‌ها: canonical یکتا + LCP ---------------- */
const ARTICLE_DATA_DIR = path.join(MAIN_DIR, 'data', 'articles');
const ARTICLE_FILE_BY_KEY = (() => {
  const map = new Map();
  try {
    for (const name of fs.readdirSync(ARTICLE_DATA_DIR)) {
      if (name.endsWith('.json')) map.set(slugKey(name.slice(0, -5)), name);
    }
  } catch (e) {
    console.warn('[article-data] load failed:', e.message);
  }
  return map;
})();
/* نشانی‌های قدیمی سطح-ریشه که گوگل از آن‌ها نسخهٔ دوم می‌ساخت. */
const ARTICLE_REDIRECTS = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'article-redirects.json'), 'utf8'));
  } catch (e) {
    return {};
  }
})();
/* کلیدها گاهی percent-encoded و گاهی فارسی خالص درخواست می‌شوند؛ هر دو پوشش داده شود. */
const ARTICLE_REDIRECTS_DECODED = (() => {
  const out = {};
  for (const [from, to] of Object.entries(ARTICLE_REDIRECTS)) {
    try { out[decodeURIComponent(from)] = to; } catch (e) { /* کلید نامعتبر */ }
    out[from] = to;
  }
  return out;
})();

const ARTICLE_DATA_CACHE = new Map();
function articleDataFor(rawSlug) {
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch (e) {
    return null;
  }
  const file = ARTICLE_FILE_BY_KEY.get(slugKey(decoded));
  if (!file) return null;
  const cached = ARTICLE_DATA_CACHE.get(file);
  if (cached) return cached;
  try {
    const article = JSON.parse(fs.readFileSync(path.join(ARTICLE_DATA_DIR, file), 'utf8'));
    if (ARTICLE_DATA_CACHE.size >= 60) ARTICLE_DATA_CACHE.clear();
    ARTICLE_DATA_CACHE.set(file, article);
    return article;
  } catch (e) {
    return null;
  }
}

/* سه مقالهٔ تعطیلات رسمی همان محتوای صفحهٔ تقویم را تکرار می‌کنند؛ با canonical
   به همان صفحه وصل می‌شوند تا اعتبار موضوع یک‌جا جمع شود. خود مقاله می‌ماند.
   بازبینی: فقط اگر محتوای مقاله از تقویم جدا و یکتا شود، از این نقشه حذف شود. */
const ARTICLE_CANONICAL_OVERRIDES = {
  'تعطیلات_رسمی_اتریش_در_۲۰۲۶': '/immigration-calendar',
  'تعطیلات_رسمی_اتریش_۲۰۲۶_و_تفاوتهای_ایالتی': '/immigration-calendar',
  'روزهای_تعطیل_رسمی_اتریش_در_۲۰۲۶': '/immigration-calendar',
};
function articleCanonical(article) {
  const override = ARTICLE_CANONICAL_OVERRIDES[String(article.slug || '')];
  if (override) return `${SITE_ORIGIN}${override}`;
  return `${SITE_ORIGIN}/article/${encodeURIComponent(article.slug)}`;
}

/* متن کامل مقاله در HTML خروجی تا گوگل برای دیدنش مجبور به اجرای React نباشد. */
/* ---------------- ابزارهای مرتبط در مقاله‌ها ---------------- */
/* در پایان متن هر مقاله، دو تا سه ماشین‌حساب هم‌موضوعِ «جعبه‌ابزار اتریش» لینک
   می‌شود؛ هم کاربر سریع‌تر به ابزار می‌رسد، هم گوگل مسیر خزش تازه‌ای به
   صفحه‌های ابزار پیدا می‌کند. نقشهٔ ابزار/کلیدواژه از data/tools-links.json
   خوانده می‌شود که با lh/build-tools-links.mjs از registry ابزارها ساخته شده. */
const faDigits = (value) => String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const TOOLS_LINKS_FILE = path.join(MAIN_DIR, 'data', 'tools-links.json');
let TOOLS_LINKS_CACHE = null;
function toolsLinksData() {
  if (TOOLS_LINKS_CACHE) return TOOLS_LINKS_CACHE;
  try {
    const parsed = JSON.parse(fs.readFileSync(TOOLS_LINKS_FILE, 'utf8')) || {};
    TOOLS_LINKS_CACHE = Array.isArray(parsed) ? { tools: parsed, byCategory: {} } : parsed;
  } catch (e) {
    TOOLS_LINKS_CACHE = { tools: [], byCategory: {} };
  }
  return TOOLS_LINKS_CACHE;
}
function articleToolsHtml(slug, title, category) {
  const data = toolsLinksData();
  const tools = data.tools || [];
  if (!tools.length) return '';
  let text = String(slug || '') + ' ' + String(title || '');
  try { text += ' ' + decodeURIComponent(String(slug || '')); } catch (e) { /* slug نامعتبر */ }
  text = text.replace(/[-_/]+/g, ' ').toLowerCase();
  const picks = tools
    .map((tool) => {
      let score = 0;
      for (const key of tool.k || []) if (text.includes(String(key).toLowerCase())) score += key.length >= 5 ? 2 : 1;
      return { tool, score };
    })
    .filter((row) => row.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((row) => row.tool);
  let cat = category;
  if (!cat) {
    const meta = ARTICLE_INDEX_BY_SLUG.get(slugKey(slug || ''));
    cat = meta && meta.category;
  }
  if (picks.length < 3 && cat) {
    for (const p of (data.byCategory || {})[cat] || []) {
      const tool = tools.find((t) => t.p === p);
      if (tool && !picks.includes(tool)) picks.push(tool);
      if (picks.length >= 3) break;
    }
  }
  const items = picks.map((tool) => `<li style="margin:0 0 8px"><a href="${escAttr(tool.p)}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(tool.t)}</a></li>`).join('');
  const heading = picks.length ? 'ابزارهای مرتبط با این مقاله' : 'جعبه‌ابزار اتریش';
  const lead = picks.length
    ? 'عددهای همین موضوع را با این ماشین‌حساب‌های رایگان در چند ثانیه دربیاورید:'
    : 'همهٔ ماشین‌حساب‌های اقامت، مالیات، مسکن و زبان در یک صفحه:';
  return `\n<section class="otrish-tools-links" style="margin:26px 0 10px;padding:16px 16px 12px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7">`
    + `<h2 style="margin:0 0 8px;font-size:16px;color:#144f62">${heading}</h2>`
    + `<p style="margin:0 0 10px;font-size:13px;line-height:2;color:#33484c">${lead}</p>`
    + (items ? `<ul style="margin:0 0 10px;padding:0 18px 0 0;list-style:disc;font-size:13.5px;line-height:2">${items}</ul>` : '')
    + `<p style="margin:0;font-size:13px"><a href="/tools" style="color:#9a3412;font-weight:700;text-decoration:none">جعبه‌ابزار اتریش — ${faDigits(tools.length)} ابزار رایگان ←</a></p>`
    + `</section>\n`;
}

/* آرشیو مقاله‌ها (/articles) هم به ابزارها لینک می‌دهد: هر دستهٔ مقاله
   ماشین‌حساب‌های خودش را دارد تا کاربر از فهرست مقاله‌ها هم به ابزار برسد. */
const TOOLS_CATEGORY_BLOCKS = [
  ['زندگی شهری، مسکن و حمل‌و‌نقل', 'life-austria'],
  ['حمایت خانواده و بیمه', 'family-benefits'],
  ['تحصیل و دانشگاه‌های اتریش', 'study'],
  ['کارت RWR و کار در اتریش', 'work-rwr'],
  ['ثبت شرکت و استارتاپ', 'startup-business'],
  ['تمکن مالی (خودحمایتی)', 'financial'],
  ['مهاجرت بدون زبان آلمانی', 'language-guide']
];
function categoryToolsHtml() {
  const data = toolsLinksData();
  const tools = data.tools || [];
  if (!tools.length) return '';
  const groups = TOOLS_CATEGORY_BLOCKS.map(([label, id]) => {
    const items = ((data.byCategory || {})[id] || [])
      .map((p) => tools.find((t) => t.p === p))
      .filter(Boolean)
      .map((t) => `<li style="margin:0 0 6px"><a href="${escAttr(t.p)}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(t.t)}</a></li>`)
      .join('');
    return `<div><h3 style="margin:0 0 8px;font-size:14px;color:#102a2e">${escAttr(label)}</h3><ul style="margin:0;padding:0 16px 0 0;list-style:disc;font-size:12.5px;line-height:1.9">${items}</ul></div>`;
  }).join('');
  return `<section id="otrish-category-tools" dir="rtl" style="max-width:1280px;margin:28px auto 8px;padding:18px 20px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7">`
    + `<h2 style="margin:0 0 10px;font-size:17px;color:#102a2e">ابزارهای محاسبه‌گر هر دسته</h2>`
    + `<p style="margin:0 0 14px;font-size:13px;color:#33484c">هر دستهٔ مقاله، ماشین‌حساب‌های مرتبط خودش را دارد:</p>`
    + `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px 24px;align-items:start">${groups}</div>`
    + `<p style="margin:14px 0 0;font-size:13px"><a href="/tools" style="color:#9a3412;font-weight:700;text-decoration:none">جعبه‌ابزار اتریش — ${faDigits(tools.length)} ابزار رایگان ←</a></p>`
    + `</section>`;
}

function articleBodyHtml(article) {
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
  ));
  const parts = [`<h1>${esc(article.title)}</h1>`];
  if (article.blufSummary) parts.push(`<p>${esc(article.blufSummary)}</p>`);
  const hero = article.heroImage || article.ogImagePath;
  if (hero) {
    parts.push(`<figure style="margin:0 0 24px"><img src="${esc(hero)}" alt="${esc(article.heroImageAlt || article.title)}" loading="eager" decoding="async" fetchpriority="high" style="width:100%;height:auto;border-radius:16px;display:block"></figure>`);
  }
  for (const section of (article.sections || []).slice(0, 10)) {
    if (!section) continue;
    if (section.title) parts.push(`<h2>${esc(section.title)}</h2>`);
    for (const paragraph of (section.paragraphs || []).slice(0, 5)) parts.push(`<p>${esc(paragraph)}</p>`);
  }
  /* مقاله‌های مسیر دادهٔ جزئیات هم بلوک «مقالات مرتبط» می‌گیرند؛ پیش از این
     فقط مسیر پیش‌رندر آن را داشت و این صفحه‌ها بدون هیچ لینک داخلی می‌ماندند. */
  const related = inlineRelatedBlockHtml(
    'مقالات مرتبط',
    'این مقاله‌ها هم‌موضوع همین پرونده‌اند؛ اگر این مسیر را دنبال می‌کنید، ادامه‌اش را اینجا بخوانید.',
    relatedItemsFor(article.slug, 5)
  );
  return parts.join('\n') + related + articleCommunityBlockHtml(article.slug) + articleToolsHtml(article.slug, article.title, article.category) + articleAuthorBoxHtml();
}

function articleJsonLd(article, canonical) {
  const hero = article.heroImage || article.ogImagePath || '';
  const graph = [{
    '@type': 'Article',
    '@id': `${canonical}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    url: canonical,
    headline: article.title,
    description: article.metaDescription || article.blufSummary || '',
    image: [hero.startsWith('http') ? hero : SITE_ORIGIN + hero],
    isAccessibleForFree: true,
    datePublished: article.publishedIso,
    dateModified: article.updatedIso || article.publishedIso,
    inLanguage: 'fa-IR',
    author: { ...ARTICLE_AUTHOR },
    publisher: { '@id': SITE_ORIGIN + '/#organization' },
    articleSection: article.categoryLabel || article.category || '',
    keywords: (article.keywords || []).join('، '),
    ...(Number.isFinite(Number(article.wordCount)) && Number(article.wordCount) > 50 ? { wordCount: Number(article.wordCount) } : {})
  }, {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: SITE_ORIGIN + '/' },
      { '@type': 'ListItem', position: 2, name: 'مقالات', item: SITE_ORIGIN + '/articles' },
      { '@type': 'ListItem', position: 3, name: article.title, item: canonical }
    ]
  }];
  if (Array.isArray(article.citations) && article.citations.length) graph[0].citation = article.citations;
  if (Array.isArray(article.faqs) && article.faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonical}#faq`,
      mainEntity: article.faqs.slice(0, 12).map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a }
      }))
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}
function spaSelfCanonical(rawPath) {
  let p = String(rawPath || '/').replace(/\/+$/, '');
  if (!p) p = '/';
  if (p === '/') return null;
  if (SPA_EXACT_PATHS.has(p)) return SITE_ORIGIN + p;
  for (const prefix of SPA_PREFIX_PATHS) {
    if (p.startsWith(prefix)) {
      const rest = p.slice(prefix.length);
      if (rest && !rest.includes('/')) return SITE_ORIGIN + p;
    }
  }
  return null;
}

/* نوار کناری فقط روی صفحات محتوایی (نه ابزارها و نه صفحهٔ اصلی) تزریق شود. */
function shouldInjectSidebar(rawPath) {
  const p = String(rawPath || '/').replace(/\/+$/, '') || '/';
  if (p === '/articles' || p === '/about' || p === '/immigration' || p === '/podcasts') return true;
  return /^\/(service|feature|housing|podcasts)\/[^/]+$/.test(p);
}

/* فهرست سبک مقالات برای ساخت لینک‌های داخلی قابل‌خزش */
const ARTICLE_ENTRIES = Object.entries(ARTICLE_SNAPSHOTS).map(([key, a]) => ({
  key: slugKey(key),
  title: a.title || a.h1 || '',
  canonical: a.canonical,
  keywords: (a.keywords || []).map(k => String(k).toLowerCase()),
  published: a.published || ''
}));
const ARTICLE_ENTRIES_BY_KEY = new Map(ARTICLE_ENTRIES.map(entry => [entry.key, entry]));
/* سقف لینک بلوک «مقالات مرتبط»؛ مقاله‌های پرجست‌وجو ۸ لینک می‌گیرند. */
const RELATED_MAX = 8;

/* نقشهٔ دستی «مقالات مرتبط» (scripts/build-article-related-2026-12-08.mjs):
   مقاله‌های هم‌موضوعِ ۲۶ مقالهٔ دسامبر ۲۰۲۶ و لینک برگشتی صفحه‌های قبلی. */
const ARTICLE_RELATED = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'article-related.json'), 'utf8'));
  } catch (e) {
    return {};
  }
})();
const ARTICLE_RELATED_BY_KEY = new Map(
  Object.entries(ARTICLE_RELATED).map(([slug, list]) => [slugKey(slug), list])
);

/* پنج صفحهٔ مادر؛ فایل‌های HTML آن‌ها با scripts/generate-guides.mjs ساخته می‌شوند. */
const GUIDE_META = {
  immigration: { path: '/guide/immigration', label: 'راهنمای جامع مهاجرت به اتریش' },
  work: { path: '/guide/work', label: 'راهنمای جامع کار در اتریش و RWR' },
  study: { path: '/guide/study', label: 'راهنمای جامع تحصیل در اتریش' },
  living: { path: '/guide/living', label: 'راهنمای جامع زندگی در اتریش' },
  residence: { path: '/guide/residence', label: 'راهنمای جامع اقامت دائم و شهروندی' }
};

function guideSlugForArticle(slug) {
  const meta = ARTICLE_INDEX_BY_SLUG.get(slugKey(slug));
  if (!meta) return 'living';
  const text = `${meta.title || ''} ${(meta.keywords || []).join(' ')}`;
  if (/شهروندی|تابعیت|اقامت دائم|Daueraufenthalt|RWR Plus|پاسپورت|کارت اقامت/.test(text)) return 'residence';
  if (meta.category === 'work-rwr' || meta.category === 'startup-business') return 'work';
  if (meta.category === 'study') return 'study';
  if (meta.category === 'financial' || meta.category === 'language-guide' || meta.category === 'family-benefits') return 'immigration';
  return 'living';
}

function linksListHtml(items, label) {
  if (!items.length) return '';
  const links = items.map(a => `<li><a href="${escAttr(a.canonical)}">${escAttr(a.title)}</a></li>`).join('');
  return `<nav aria-label="${escAttr(label)}"><h2>${escAttr(label)}</h2><ul>${links}</ul></nav>`;
}

function latestArticlesHtml(limit = 60) {
  const items = [...ARTICLE_ENTRIES]
    .sort((a, b) => String(b.published).localeCompare(String(a.published)))
    .slice(0, limit);
  return linksListHtml(items, 'تازه‌ترین مقالات');
}

/* آرشیو کامل: همهٔ مقاله‌ها در یک صفحه و در دسته‌های واقعی، تا هیچ مقاله‌ای
   فقط به سایتمپ وابسته نباشد. */
function allArticlesHtml() {
  const order = (ARTICLE_INDEX.categories || []).map(c => c.id).filter(id => id !== 'all');
  const groups = new Map();
  for (const entry of ARTICLE_ENTRIES) {
    const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key);
    const category = meta && meta.category ? meta.category : 'other';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(entry);
  }
  const labels = { ...CATEGORY_LABELS, other: 'سایر مقالات' };
  const ordered = order.concat([...groups.keys()].filter(id => !order.includes(id)));
  return ordered.filter(id => groups.has(id)).map(id => {
    const items = groups.get(id).sort((a, b) => String(a.title).localeCompare(String(b.title), 'fa'));
    return linksListHtml(items, `${labels[id] || id} (${items.length} مقاله)`);
  }).join('\n');
}

function guideLinksHtml() {
  const items = Object.values(GUIDE_META).map(g => `<li><a href="${g.path}">${escAttr(g.label)}</a></li>`).join('');
  return `<nav aria-label="راهنماهای جامع"><h2>راهنماهای جامع ۲۰۲۶</h2><ul><li><a href="/guide/">همهٔ راهنماهای جامع</a></li>${items}</ul></nav>`;
}

/* آرشیو مقالات هم کادر «مقالات مرتبط» دارد: از هر پروندهٔ پرجست‌وجو یک مقالهٔ
   منتخب (تازه‌ترینِ همان موضوع) تا از فهرست هم لینک داخلی ساخته شود. */
const FEATURED_TOPIC_PATTERNS = [
  /بلوکارت|blue\s?card|کارت آبی/i,
  /rwr|rot-weiß-rot|کارت قرمز|کلید قرمز/i,
  /sperrkonto|تمکن مالی|حساب مسدود|حساب بلوکه/i,
  /schufa|اجاره|مسکن|wohnung/i,
  /مالیات|steuer|tax/i,
  /شهروندی|تابعیت|پاسپورت|اقامت دائم|daueraufenthalt/i,
  /بیمه|versicherung/i,
  /گواهینامه|führerschein|driving|umschreibung/i,
  /kindergeld|kita|کودک|خانواده/i
];

/* فهرست ۱۶ مسیر اقامت و خدمت پس از ورود؛ از صفحهٔ آرشیو مقاله‌ها هم به هر
   صفحهٔ مسیر لینک داخلی ساخته می‌شود. */
function servicesDirectoryHtml() {
  const items = Object.entries(SERVICE_PAGE_LABELS)
    .map(([url, label]) => `<li style="margin:6px 0"><a href="${escAttr(encodeURI(url))}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(label)}</a></li>`)
    .join('');
  if (!items) return '';
  return `<nav aria-label="۱۶ مسیر اقامت و خدمات پس از ورود" style="margin:26px 0;padding:16px 18px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7">`
    + `<h2 style="margin:0 0 8px;font-size:17px;color:#102a2e">۱۶ مسیر اقامت و خدمات پس از ورود</h2>`
    + `<ul style="margin:0;padding:0;list-style:none;font-size:13.5px;line-height:2">${items}</ul></nav>`;
}

function featuredRelatedHtml(limit = 6) {
  const sorted = [...ARTICLE_ENTRIES]
    .sort((a, b) => String(b.published).localeCompare(String(a.published)));
  const picks = [];
  const push = (entry) => {
    if (!entry || !entry.canonical || !entry.title) return;
    if (picks.length >= limit) return;
    if (picks.some(picked => picked.entry.canonical === entry.canonical)) return;
    const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
    picks.push({ entry, label: CATEGORY_LABELS[meta.category] || '' });
  };
  for (const pattern of FEATURED_TOPIC_PATTERNS) {
    if (picks.length >= limit) break;
    const unused = entry => !picks.some(picked => picked.entry.canonical === entry.canonical);
    const hit = sorted.find(entry => pattern.test(entry.title) && unused(entry))
      || sorted.find(entry => {
        const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
        return pattern.test(`${entry.title} ${(meta.keywords || []).join(' ')}`) && unused(entry);
      });
    push(hit);
  }
  for (const entry of sorted) {
    if (picks.length >= limit) break;
    push(entry);
  }
  return inlineRelatedBlockHtml(
    'مقالات مرتبط',
    'چند مقالهٔ منتخب از پرونده‌های پرجست‌وجوی اتریش؛ اگر تازه شروع کرده‌اید از این‌ها بخوانید.',
    picks
  );
}

/* ---------- «مقالات مرتبط» داخل متن مقاله و صفحهٔ خبر ----------
 * بلوک مرتبط‌ها به انتهای صفحه چسبیده بود و در متن خوانده نمی‌شد. حالا داخل
 * خودِ متن، در عمق حدود ۶۰٪ مقاله و پیش از یکی از سرفصل‌ها می‌آید تا خواننده
 * وسط مطالعه به مقالهٔ هم‌موضوع برود، نه بعد از تمام‌شدن صفحه. */
/* مقاله‌های هم‌موضوع که دستی در data/article-related.json تعریف شده‌اند.
   اگر برای صفحه‌ای نقشه نباشد، همان انتخاب خودکار قبلی استفاده می‌شود. */
function curatedRelatedItems(slug, limit = 5) {
  const key = slugKey(slug);
  const list = ARTICLE_RELATED_BY_KEY.get(key);
  if (!Array.isArray(list) || !list.length) return [];
  const items = [];
  for (const target of list) {
    /* لینک دستی به صفحه‌ای بیرون از مقاله‌ها (مثل صفحهٔ خبر):
       { "href": "/news/...", "title": "عنوان", "label": "خبر مرتبط" } */
    if (target && typeof target === 'object') {
      const href = String(target.href || '').trim();
      const title = String(target.title || '').trim();
      if (!href || !title) continue;
      if (!href.startsWith('/') && !href.startsWith(SITE_ORIGIN + '/')) continue;
      const canonical = href.startsWith('http') ? href : SITE_ORIGIN + href;
      if (items.some(item => item.entry.canonical === canonical)) continue;
      items.push({
        entry: { key: 'url:' + canonical, canonical, title },
        label: String(target.label || '')
      });
      if (items.length >= limit) break;
      continue;
    }
    const entry = ARTICLE_ENTRIES_BY_KEY.get(slugKey(target));
    if (!entry || !entry.canonical || entry.key === key) continue;
    if (items.some(item => item.entry.key === entry.key)) continue;
    const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
    items.push({ entry, label: CATEGORY_LABELS[meta.category] || '' });
    if (items.length >= limit) break;
  }
  return items;
}

/* نقشهٔ دستی + تکمیل با انتخاب خودکار: صفحه‌ای که فقط یک لینک دستی دارد
   نباید بلوک کم‌لینک بگیرد. */
function relatedItemsFor(slug, limit = 5) {
  const curated = curatedRelatedItems(slug, RELATED_MAX);
  /* صفحه‌های پرجست‌وجو (ویزای دانشجویی، کارت RWR) نقشهٔ بلندتری دارند؛ بلوک
     آن‌ها به اندازهٔ همان نقشه پر می‌شود، بقیه همان ۵ لینک را می‌گیرند. */
  const target = Math.min(Math.max(limit, curated.length), RELATED_MAX);
  const picks = curated.slice();
  for (const item of inlineRelatedPick(slug, RELATED_MAX)) {
    if (picks.length >= target) break;
    if (picks.some(picked => picked.entry.key === item.entry.key)) continue;
    picks.push(item);
  }
  return picks.slice(0, target);
}

function inlineRelatedPick(slug, limit = 5) {
  const key = slugKey(slug);
  const base = ARTICLE_SNAPSHOTS[key];
  if (!base) return [];
  const baseMeta = ARTICLE_INDEX_BY_SLUG.get(key) || {};
  const baseKeywords = new Set((base.keywords || []).map(k => String(k).toLowerCase()));
  const scored = ARTICLE_ENTRIES
    .filter(entry => entry.key !== key)
    .map(entry => {
      const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
      let overlap = 0;
      for (const keyword of entry.keywords) if (baseKeywords.has(keyword)) overlap += 1;
      const sameCategory = baseMeta.category && meta.category === baseMeta.category ? 1 : 0;
      return { entry, overlap, sameCategory, label: CATEGORY_LABELS[meta.category] || '' };
    })
    .sort((a, b) => b.overlap - a.overlap || b.sameCategory - a.sameCategory
      || String(b.entry.published).localeCompare(String(a.entry.published)));
  const picks = [];
  const take = (list) => {
    for (const item of list) {
      if (picks.length >= limit) break;
      if (!item.entry.canonical) continue;
      if (picks.some(picked => picked.entry.canonical === item.entry.canonical)) continue;
      picks.push(item);
    }
  };
  take(scored.filter(item => item.overlap > 0));
  take(scored.filter(item => item.sameCategory));
  take(scored);
  return picks.slice(0, limit);
}

function inlineRelatedBlockHtml(title, intro, items) {
  if (!items.length) return '';
  const links = items.map(({ entry, label }) => {
    const hint = label ? `<span style="color:#8a9a9e;font-size:11.5px"> — ${escAttr(label)}</span>` : '';
    return `<li style="margin:7px 0;font-size:13.5px;line-height:2">`
      + `<a href="${escAttr(entry.canonical)}" style="color:#0e5568;font-weight:700;text-decoration:none;border-bottom:1px dashed #b7dbe4">${escAttr(entry.title)}</a>${hint}</li>`;
  }).join('');
  return `<section class="otrish-inline-related" data-otr-rel="1" aria-label="Related articles" style="margin:30px 0;padding:18px 20px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7;direction:rtl">`
    + `<h2 style="margin:0 0 6px;font-size:17px;color:#102a2e">${escAttr(title)}</h2>`
    + `<p style="margin:0 0 12px;font-size:12.5px;line-height:1.9;color:#5a6c70">${escAttr(intro)}</p>`
    + `<ul style="margin:0;padding:0;list-style:none">${links}</ul></section>`;
}

/* جای درست در متن: پیش از سرفصل حدود ۶۰٪ مقاله؛ اگر سرفصل کم بود، پیش از
   آخرین سرفصل و در نهایت بعد از پاراگراف دوم. */
function insertInArticleBody(body, block) {
  if (!body) return body || '';
  if (!block || body.includes('data-otr-rel="1"')) return body;
  const heads = [...body.matchAll(/<h2\b/gi)].map(match => match.index);
  let at = -1;
  if (heads.length >= 5) {
    const slot = Math.max(1, Math.min(heads.length - 2, Math.round(heads.length * 0.35)));
    at = heads[slot];
  } else if (heads.length >= 2) {
    at = heads[heads.length - 1];
  }
  if (at !== -1) return body.slice(0, at) + block + '\n' + body.slice(at);
  const paragraphs = [...body.matchAll(/<\/p>/gi)].map(match => match.index + 4);
  if (paragraphs.length >= 2) at = paragraphs[1];
  else if (paragraphs.length) at = paragraphs[paragraphs.length - 1];
  if (at !== -1) return body.slice(0, at) + block + body.slice(at);
  return body + block;
}

/* جعبهٔ نویسنده و روش کار در پایان همهٔ مقاله‌ها؛ هم برای خزنده‌ها در HTML اولیه
   و هم برای کاربر، پیوند به صفحهٔ نویسنده و صفحهٔ تحریریه و روش کار را نشان می‌دهد. */
function articleAuthorBoxHtml() {
  return `\n<aside class="otrish-author-box" id="otrish-author-box" aria-label="نویسنده و روش کار" style="margin:26px 0 10px;padding:16px 18px;border:1px solid #e3ddd3;border-radius:16px;background:#fbfaf7;direction:rtl">`
    + `<p style="margin:0 0 8px;font-size:13.5px;line-height:2;color:#33484c"><strong>نویسنده:</strong> <a href="/author" style="color:#0e5568;font-weight:800;text-decoration:none;border-bottom:1px dashed #b7dbe4">تحریریهٔ اتریش‌نشین</a> — <a href="/editorial" style="color:#9a3412;font-weight:800;text-decoration:none">تحریریه و روش کار</a></p>`
    + `<p style="margin:0;font-size:13px;line-height:2;color:#536a71">این مقاله بر پایهٔ منابع رسمی اتریش تهیه و در تحریریهٔ اتریش‌نشین بازبینی شده است. <a href="/author" style="color:#9a3412;font-weight:700;text-decoration:none">صفحهٔ نویسنده</a> · <a href="/editorial" style="color:#9a3412;font-weight:700;text-decoration:none">روش تهیه و بازبینی</a></p></aside>\n`;
}

function articleBodyWithRelated(slug, body, title) {
  const items = relatedItemsFor(slug, 5);
  const block = inlineRelatedBlockHtml(
    'مقالات مرتبط',
    'این مقاله‌ها هم‌موضوع همین پرونده‌اند؛ اگر این مسیر را دنبال می‌کنید، ادامه‌اش را اینجا بخوانید.',
    items
  );
  return insertInArticleBody(body || '', block) + articleCommunityBlockHtml(slug) + articleSettlementLinkHtml(slug)
    + articleServiceLinkHtml(slug) + articleToolsHtml(slug, title) + articleAuthorBoxHtml();
}

/* صفحهٔ خبر: دو خبر مرتبط + سه مقالهٔ راهنمای همان موضوع، داخل متن خبر.
 * دستهٔ خبر (اخبار اتریش) با دستهٔ مقاله‌ها یکی نیست؛ پس مقاله‌ها با کلمه‌های
 * تیتر و خلاصهٔ خود خبر و در نهایت تازه‌ترین‌ها انتخاب می‌شوند. */
function newsInlineRelatedHtml(article, related) {
  const categoryLabel = article.categoryLabel || '';
  const newsPicks = (related || []).slice(0, 2).map(row => ({
    entry: { canonical: newsArticlePath(row.slug || ''), title: row.title || '' },
    label: 'خبر مرتبط'
  }));
  const words = new Set(`${article.title || ''} ${article.excerpt || ''} ${categoryLabel}`
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(word => word.length > 3));
  const articlePicks = ARTICLE_ENTRIES
    .map(entry => {
      const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
      const label = CATEGORY_LABELS[meta.category] || '';
      let hits = 0;
      for (const keyword of entry.keywords) if (words.has(keyword)) hits += 1;
      const sameLabel = categoryLabel && label === categoryLabel ? 1 : 0;
      return { entry, hits, sameLabel };
    })
    .sort((a, b) => b.sameLabel - a.sameLabel || b.hits - a.hits
      || String(b.entry.published).localeCompare(String(a.entry.published)))
    .slice(0, 3)
    .map(item => ({ entry: item.entry, label: '' }));
  const items = [...newsPicks, ...articlePicks]
    .filter(item => item.entry.canonical && item.entry.title)
    .slice(0, 5);
  return inlineRelatedBlockHtml(
    'مقالات مرتبط',
    'خبرهای مرتبط و مقاله‌های راهنمای همین موضوع را هم ببینید.',
    items
  );
}

/* ---------- «مقالات مرتبط» در صفحه‌های راهنما، مسیر اقامت و پس از ورود ---------
 * همان کادر مقاله‌ها روی این صفحه‌ها هم می‌آید: دو صفحهٔ هم‌گروه (راهنما یا
 * قدم‌های پس از ورود) + سه مقالهٔ هم‌موضوع با تیترهای همین صفحه. */
const HUB_ENTITY_MAP = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '
};
function hubText(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
      if (code[0] === '#') {
        const num = code[1] === 'x' || code[1] === 'X'
          ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(num) ? String.fromCodePoint(num) : whole;
      }
      return HUB_ENTITY_MAP[code.toLowerCase()] || whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}
function hubPageKey(pagePath) {
  return HUB_CANONICAL_PATH[pagePath] || pagePath;
}
function hubPageTitle(pagePath) {
  const raw = hubRawHtml(HUB_PAGE_FILES.get(pagePath) || '');
  const match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(raw);
  const title = hubText(match ? match[1] : '');
  if (title) return title;
  const guide = GUIDE_META[String(pagePath).replace('/guide/', '')];
  return (guide && guide.label) || 'راهنمای اتریش‌نشین';
}
function hubSiblingPicks(pagePath, limit = 2) {
  const key = hubPageKey(pagePath);
  const group = HUB_GROUPS[HUB_GROUP_OF_PAGE[key]] || [];
  const pool = group.filter(sibling => sibling !== key);
  if (!pool.length) return [];
  let hash = 0;
  for (const ch of String(key)) hash = (hash * 31 + (ch.codePointAt(0) || 0)) >>> 0;
  const picks = [];
  for (let step = 1; picks.length < limit && step <= pool.length * 3; step++) {
    const sibling = pool[(hash + step * 7) % pool.length];
    if (!sibling || picks.some(picked => picked.entry.canonical === sibling)) continue;
    picks.push({
      entry: { canonical: sibling, title: hubPageTitle(sibling) },
      label: HUB_GROUP_OF_PAGE[key] === 'arrival' ? 'صفحهٔ پس از ورود' : 'راهنمای مرتبط'
    });
  }
  return picks;
}
function hubArticlePicks(pagePath, limit = 3) {
  const raw = hubRawHtml(HUB_PAGE_FILES.get(pagePath) || '');
  const headingText = [
    (/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(raw) || ['', ''])[1],
    ...[...raw.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map(match => match[1])
  ].map(hubText).join(' ');
  const words = new Set(headingText.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 3));
  const scored = ARTICLE_ENTRIES.map(entry => {
    /* کلیدواژه‌ها عبارت‌اند («حقوق ۱۳ و ۱۴ اتریش»)، پس با واژه‌های سازنده‌شان
       مقایسه می‌شوند، نه با کل عبارت. */
    let hits = 0;
    for (const keyword of entry.keywords) {
      for (const word of keyword.split(/[^\p{L}\p{N}]+/u)) {
        if (word.length > 3 && words.has(word)) hits += 1;
      }
    }
    const meta = ARTICLE_INDEX_BY_SLUG.get(entry.key) || {};
    return { entry, hits, label: CATEGORY_LABELS[meta.category] || '' };
  }).sort((a, b) => b.hits - a.hits || String(b.entry.published).localeCompare(String(a.entry.published)));
  return scored.filter(item => item.hits > 0).slice(0, limit);
}
function hubRelatedHtml(pagePath) {
  const items = [...hubSiblingPicks(pagePath, 2), ...hubArticlePicks(pagePath, 3)]
    .filter(item => item.entry && item.entry.canonical && item.entry.title)
    .slice(0, 5);
  return inlineRelatedBlockHtml(
    'مقالات مرتبط',
    'همین موضوع را در راهنماها، صفحه‌های پس از ورود و مقاله‌های دیگر اتریش‌نشین ادامه بدهید.',
    items
  );
}
function withHubRelated(html, pagePath) {
  const marker = '<!--otr-rel-slot-->';
  if (!html || !html.includes(marker)) return html;
  return html.replace(marker, hubRelatedHtml(pagePath));
}

function articleTagsHtml(slug) {
  const base = ARTICLE_SNAPSHOTS[slugKey(slug)];
  const tags = (base && Array.isArray(base.tags)) ? base.tags : [];
  if (!tags.length) return '';
  return `<section id="article-tags" style="margin:32px 0;padding:22px 24px;border:1px solid #e3ddd3;border-radius:16px;background:#fff">` +
    `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px">` +
    `<h2 style="margin:0;font-size:17px;color:#102a2e">برچسب‌ها و موضوعات این مطلب</h2>` +
    `<span style="border-radius:99px;background:#faf1dc;color:#9a3412;padding:4px 12px;font-size:11px;font-weight:800">#اتریش‌نشین</span>` +
    `</div>` +
    `<p style="margin:6px 0 0;font-size:12.5px;line-height:1.9;color:#5a6c70">با این برچسب‌ها سریع‌تر موضوع را در آرشیو پیدا کنید و برای دیگران هم بفرستید.</p>` +
    `<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px">` +
    tags.map(t => `<a href="${escAttr(tagPathFor(t))}" style="border:1px solid #e3ddd3;border-radius:99px;background:#fbfaf7;color:#144f62;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none">#${escAttr(t)}</a>`).join('') +
    `</div></section>`;
}

function articleBreadcrumbHtml(slug, title) {
  const guide = GUIDE_META[guideSlugForArticle(slug)] || GUIDE_META.living;
  return `<nav aria-label="مسیر صفحه" class="otrish-crumbs"><a href="/">صفحه اصلی</a> › <a href="/articles">مقالات</a> › <a href="${guide.path}">${escAttr(guide.label)}</a> › <span aria-current="page">${escAttr(title || '')}</span></nav>`;
}

function guideCtaHtml(slug) {
  const guide = GUIDE_META[guideSlugForArticle(slug)] || GUIDE_META.living;
  return `<aside style="margin:32px 0;padding:20px 22px;border:1px solid #e3ddd3;border-radius:16px;background:#faf6ec">` +
    `<strong style="display:block;margin-bottom:6px">این مقاله بخشی از ${escAttr(guide.label)} است.</strong>` +
    `<p style="margin:0 0 12px;line-height:1.9">مسیرهای جایگزین، مدارک و نکات هر مرحله را در صفحهٔ مادر ببینید.</p>` +
    `<a href="${guide.path}" style="display:inline-block;padding:9px 18px;border-radius:99px;background:#0b2933;color:#fff;text-decoration:none">مشاهدهٔ راهنمای کامل</a>` +
    `<a href="/assessment/" style="display:inline-block;margin-inline-start:8px;padding:9px 18px;border-radius:99px;background:#9e1b22;color:#fff;text-decoration:none">ارزیابی رایگان شرایط من</a>` +
    `</aside>`;
}

function headMetaHtml(data) {
  const title = escAttr(SERP_TITLES.get(data.canonical) || serpTitle(data.title));
  const description = escAttr(data.description);
  /* همان نسخهٔ سبک و نسخه‌دارِ قهرمان (۶۵۰px/q60) که خود صفحه می‌خواهد
     پیش‌بارگذاری شود؛ بدون ?v=650 مرورگر نسخهٔ بزرگ immutable قبلی را
     دوباره دانلود می‌کرد. */
  const heroImage = escAttr(String(data.image).includes('?') ? data.image : data.image + '?v=650');
  /* تصویر اختصاصی این صفحه (کارت ۱۲۰۰×۶۳۰) اولویت دارد. */
  const cardPath = ogCardPath(String(data.canonical || '').replace(/^https?:\/\/otrish-iran\.ir/i, ''));
  const image = escAttr(cardPath ? SITE_ORIGIN + '/' + cardPath : ogImageFor(data.image));
  const url = escAttr(data.canonical);
  /* ابعاد همان تصویری که اعلام می‌شود، نه ۱۲۰۰×۶۳۰ ثابت. */
  const ogDims = cardPath ? [1200, 630] : (imageDims(image) || imageDims(data.image) || [1200, 630]);
  const imageMeta = `<meta property="og:image:width" content="${ogDims[0]}">
    <meta property="og:image:height" content="${ogDims[1]}">`;
  return [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<link rel="alternate" hreflang="fa" href="${url}">`,
    `<link rel="alternate" hreflang="x-default" href="${url}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    imageMeta,
    `<meta property="og:image:alt" content="${escAttr(data.h1 || data.title)}">`,
    `<meta property="og:locale" content="fa_IR">`,
    `<meta property="og:site_name" content="اتریش‌نشین">`,
    `<meta property="article:published_time" content="${escAttr(data.published)}">`,
    `<meta property="article:modified_time" content="${escAttr(data.modified)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
    `<meta name="twitter:image:alt" content="${escAttr(data.h1 || data.title)}">`,
    `<link rel="preload" as="image" href="${heroImage}" fetchpriority="high">`,
    `<script type="application/ld+json" id="otrish-ssr-jsonld">${data.jsonLd || '{}'}</script>`
  ].filter(Boolean).join('\n    ');
}

function withSidebar(html, options = {}) {
  /* CSS در head و HTML/JS بیرون از #root تا hydration ری‌اکت آن را حذف نکند. */
  const withCss = html.replace('</head>', `${sidebarCss()}</head>`);
  return withCss.replace('</body>', `${sidebarHtml(options)}${sidebarScript()}</body>`);
}

/* ---------- «پادکست مرتبط» بالای مقاله‌ها ----------
 * دوازده قسمت پادکست سایت داریم. هر مقاله با کلیدواژه‌های موضوعی به نزدیک‌ترین
 * قسمت وصل می‌شود؛ اگر موضوع مشترکی پیدا نشود، هیچ کارتی درج نمی‌شود.
 * کارت در HTML اولیه (داخل #root) می‌آید تا بدون جاوااسکریپت هم دیده شود و
 * اسکریپت کوچک کنارش، بعد از hydration دوباره آن را سر جایش می‌گذارد. */
const ARTICLE_PODCASTS = [
  { n: 1, title: 'قانون جدید Jobseeker و RWR اتریش ۲۰۲۶: ماندن در کشور تا صدور کارت',
    keys: ['کارت قرمز سفید قرمز', 'روت وایس روت', 'rot weiss rot', 'red white red', 'jobseeker', 'جاب سیکر', 'rwr', 'ویزای کار', 'اقامت کاری', 'job seeker', 'کار در اتریش', 'مجوز کار', 'کارفرما', 'مهاجرت کاری'] },
  { n: 2, title: 'دو عدد تمکن مالی اتریش ۲۰۲۶: چرا ارقام متفاوت اعلام می‌شوند؟',
    keys: ['تمکن مالی', 'sperrkonto', 'حساب مسدود', 'حساب بلوکه', 'اثبات مالی', 'گردش حساب', 'گواهی تمکن'] },
  { n: 3, title: 'راز بازپرداخت مالیات (Steuerausgleich) و حقوق ۱۳ و ۱۴ در اتریش',
    keys: ['steuerausgleich', 'urlaubsgeld', 'weihnachtsgeld', 'حقوق ۱۳', 'حقوق ۱۴', 'حقوق سیزدهم', 'بازپرداخت مالیات', 'اظهارنامه مالیاتی', 'مالیات بر درآمد', 'حقوق و دستمزد', 'بیمه اجتماعی'] },
  { n: 4, title: 'چگونه ۶۴ شغل کمبود اتریش ۲۰۲۶ مسیر بدون آزمون AMS را باز می‌کند؟',
    keys: ['مشاغل کمبود', 'شغل کمبود', 'مشاغل مورد نیاز', 'mangelberuf', 'فهرست مشاغل', 'لیست مشاغل', 'مشاغل مهارتی', 'کمبود نیرو', 'نیروی کار', 'اشتغال در اتریش', 'شغل مورد نیاز', 'دیپلم فنی', 'mangelberufe'] },
  { n: 5, title: 'مسیر طلایی تحصیل در اتریش تا کارت RWR فارغ‌التحصیلان (بدون آزمون کار)',
    keys: ['تحصیل', 'دانشگاه', 'پذیرش تحصیلی', 'ویزای تحصیلی', 'بورس تحصیلی'] },
  { n: 6, title: 'چک‌لیست ۷۲ ساعت اول ورود به وین: از Meldezettel تا حساب بانکی و ÖGK',
    keys: ['۷۲ ساعت', '72 ساعت', 'ماه اول', 'روزهای اول', 'اول ورود', 'بدو ورود'] },
  { n: 7, title: 'تحصیل، خوابگاه و قانون ۱۶ واحد ECTS در اتریش؛ پذیرش وین، TU و گراتس و بیمه ÖGK',
    keys: ['خوابگاه', 'ects', 'شهریه', 'واحد درسی'] },
  { n: 8, title: 'ملدزتل (Meldezettel)، ثبت آدرس در اتریش و قوانین سکونت در MA35 و Magistrat',
    keys: ['meldezettel', 'ملدزتل', 'ثبت آدرس', 'ثبت اقامت', 'ma35', 'magistrat', 'ثبت نشانی', 'کارت اقامت'] },
  { n: 9, title: 'بیمه سلامت عمومی ÖGK در اتریش؛ پوشش درمانی، e-card و هزینه‌ها',
    keys: ['ögk', 'oegk', 'بیمه سلامت', 'بیمه درمانی', 'بیمه دانشجویی', 'ای کارت', 'e card'] },
  { n: 10, title: 'معادل‌سازی مدارک تحصیلی و شغلی در اتریش؛ تفاوت Nostrifizierung و ارزیابی مدارک',
    keys: ['nostrifizierung', 'معادل سازی مدارک', 'ارزیابی مدارک', 'تایید مدرک', 'معادل سازی', 'مدرک دانشگاهی'] },
  { n: 11, title: 'ثبت شرکت و فعالیت تجاری در اتریش (Gewerbe، GmbH و EPUs)',
    keys: ['ثبت شرکت', 'gewerbe', 'gmbh', 'epu', 'خوداشتغالی', 'ثبت کسب', 'کسب‌وکار'] },
  { n: 12, title: 'اجاره خانه در وین و اتریش؛ قرارداد Mietvertrag، Richtwert، Kaution و Meldezettel',
    keys: ['اجاره', 'mietvertrag', 'kaution', 'کاوتسی', 'ودیعه اجاره', 'ودیعه مسکن', 'مستاجر', 'خرید خانه', 'اجاره‌بها'] }
];

const normPodcastText = (value) => String(value || '')
  .replace(/\u200c/g, ' ')
  .replace(/[يى]/g, 'ی')
  .replace(/ك/g, 'ک')
  .replace(/[\u064B-\u065F\u0670]/g, '')
  .replace(/[أإآا]/g, 'ا')
  /* خط تیره و زیرخط هم جداکنندهٔ کلمه‌اند: «قرمز-سفید-قرمز» مثل «قرمز سفید قرمز». */
  .replace(/[-_–—]+/g, ' ')
  .replace(/ß/g, 'ss')
  .replace(/\s+/g, ' ')
  .toLowerCase();

/* کلیدواژه فقط وقتی می‌شمارد که کلمهٔ کامل باشد؛ مثلاً «خانه» در «کتابخانه»
   نباید تطبیق شود. */
function podcastHasKey(text, key) {
  const word = normPodcastText(key).trim();
  if (!word) return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '($|[^\\p{L}\\p{N}])', 'u').test(text);
}

function podcastForArticle(data) {
  const head = normPodcastText([data.title, data.h1, data.slug].filter(Boolean).join(' '));
  const desc = normPodcastText(data.description);
  if (!head) return null;
  let best = null;
  for (const episode of ARTICLE_PODCASTS) {
    let score = 0;
    let headHits = 0;
    for (const key of episode.keys) {
      const word = normPodcastText(key);
      if (podcastHasKey(head, word)) { score += 3 + Math.min(3, Math.floor(word.length / 8)); headHits += 1; }
      else if (podcastHasKey(desc, word)) score += 1;
    }
    const strong = headHits > 0 || score >= 2;
    if (strong && score >= 3 && (!best || score > best.score)) best = { episode, score };
  }
  return best ? best.episode : null;
}

/* موج صوتی تزئینی کارت پادکست. ارتفاع میله‌ها ثابت است تا کارت هنگام
   تغییر مسیر یا رندر دوباره نپرد. */
function podcastWaveBars(count) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const h = 6 + Math.round(Math.abs(Math.sin(i * 0.61) * 0.55 + Math.sin(i * 1.87) * 0.45) * 24);
    out += `<i style="--h:${h}px;--d:${(i % 14) * 90}ms"></i>`;
  }
  return out;
}

/* کارت پادکست بالای مقاله، درست زیر جعبهٔ «خلاصه اجرایی و پاسخ سریع».
   ظاهر کرم و روشن با خط‌های هم‌مرکز، عکس گرد، موج صوتی و دکمهٔ پخش طلایی.
   اگر مقاله پادکست مرتبط نداشته باشد، نسخهٔ «همهٔ پادکست‌ها» می‌آید. */
function podcastCardHtml(episode) {
  const related = Boolean(episode && episode.n);
  const href = related
    ? `/podcasts/ep-${episode.n}`
    : '/podcasts';
  const badge = related ? `قسمت ${episode.n} از ۱۲` : 'آرشیو پادکست';
  const title = related ? escAttr(episode.title) : 'همهٔ قسمت‌های پادکست اتریش‌نشین؛ اقامت، کار، مالیات و زندگی در اتریش';
  const meta = related ? 'پادکست اتریش‌نشین · شنیدنی و رایگان' : '۱۲ قسمت · شنیدنی و رایگان';
  const cta = related ? 'شنیدن قسمت' : 'همهٔ قسمت‌ها';
  const label = related ? `شنیدن قسمت ${episode.n} از پادکست اتریش‌نشین` : 'همهٔ قسمت‌های پادکست اتریش‌نشین';
  return `<aside id="otr-podcast-card" aria-label="پادکست">`
    + `<a class="otrp-card" href="${href}" aria-label="${escAttr(label)}">`
    + `<span class="otrp-cover" aria-hidden="true">`
    + `<img src="/assets/images/otrish_neshin_logo_180.webp" alt="لوگوی اتریش‌نشین" width="86" height="86" loading="lazy" decoding="async">`
    + `</span>`
    + `<span class="otrp-body">`
    + `<span class="otrp-badge"><i aria-hidden="true"></i>${badge}</span>`
    + `<span class="otrp-title">${title}</span>`
    + `<span class="otrp-meta">${meta}</span>`
    + `</span>`
    + `<span class="otrp-player" aria-hidden="true">`
    + `<span class="otrp-play">`
    + `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>`
    + `</span>`
    + `<span class="otrp-wave">${podcastWaveBars(52)}</span>`
    + `<span class="otrp-cta">${cta} <b>←</b></span>`
    + `</span>`
    + `</a>`
    + `</aside>`;
}

/* استایل کارت جدا از مارک‌آپ است تا در موبایل چیدمان ستونی شود. */
const ARTICLE_PODCAST_CSS = `@keyframes otrp-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes otrp-bar{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1)}}
@keyframes otrp-pulse{0%{box-shadow:0 8px 18px -8px rgba(226,163,32,.9),0 0 0 0 rgba(240,169,45,.45)}70%{box-shadow:0 8px 18px -8px rgba(226,163,32,.9),0 0 0 16px rgba(240,169,45,0)}100%{box-shadow:0 8px 18px -8px rgba(226,163,32,.9),0 0 0 0 rgba(240,169,45,0)}}
@keyframes otrp-shine{0%{transform:translateX(-120%)}
60%,100%{transform:translateX(220%)}}
#otr-podcast-card{direction:rtl;margin:0;border-radius:22px;font-family:Vazirmatn,system-ui,sans-serif;animation:otrp-in .55s ease-out both}
#otr-podcast-card .otrp-card{position:relative;overflow:hidden;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px 16px;padding:18px 20px 16px;border:1px solid #e7ddc9;border-radius:22px;
background:radial-gradient(130% 120% at 92% -18%,#ffffff 0%,rgba(255,255,255,0) 58%),repeating-radial-gradient(circle at 96% -30%,rgba(196,158,72,.13) 0 1px,rgba(196,158,72,0) 1px 15px),linear-gradient(180deg,#fdf9f0 0%,#f7f0e2 100%);
box-shadow:0 18px 38px -26px rgba(88,66,26,.55),inset 0 1px 0 #fff;text-decoration:none;color:#12333c;transition:transform .3s ease,box-shadow .3s ease,border-color .3s ease}
#otr-podcast-card .otrp-card::after{content:"";position:absolute;top:0;bottom:0;left:0;width:42%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.65),rgba(255,255,255,0));transform:translateX(-120%);pointer-events:none}
#otr-podcast-card .otrp-card:hover{transform:translateY(-3px);border-color:#e0cfa6;box-shadow:0 26px 50px -26px rgba(88,66,26,.6),inset 0 1px 0 #fff}
#otr-podcast-card .otrp-card:hover::after{animation:otrp-shine 1.1s ease-out}
#otr-podcast-card .otrp-cover{grid-row:1;grid-column:1;flex:0 0 auto;width:86px;height:86px;border-radius:50%;overflow:hidden;background:#f3e7cf;box-shadow:0 0 0 3px #fff,0 0 0 4px #eddfc2,0 10px 22px -12px rgba(88,66,26,.6);transition:transform .35s ease}
#otr-podcast-card .otrp-card:hover .otrp-cover{transform:scale(1.03) rotate(-2deg)}
#otr-podcast-card .otrp-cover img{display:block;width:100%;height:100%;object-fit:cover}
#otr-podcast-card .otrp-body{grid-row:1;grid-column:2;min-width:0}
#otr-podcast-card .otrp-badge{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;color:#8a5a10;background:#fbeecd;border:1px solid #f0dcae;border-radius:999px;padding:3px 10px}
#otr-podcast-card .otrp-badge i{width:6px;height:6px;border-radius:50%;background:#e0a11f}
#otr-podcast-card .otrp-title{display:block;margin:7px 0 6px;font-size:17px;font-weight:800;line-height:1.8;color:#0f2f38;letter-spacing:-.2px;text-wrap:balance}
#otr-podcast-card .otrp-meta{display:block;font-size:12px;color:#6d6353}
#otr-podcast-card .otrp-player{grid-row:2;grid-column:1 / -1;display:flex;align-items:center;gap:12px;direction:ltr;margin-top:10px;padding-top:12px;border-top:1px dashed #e6dac2}
#otr-podcast-card .otrp-play{flex:0 0 auto;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:linear-gradient(140deg,#ffcd63,#e29d1c);color:#3a2606;box-shadow:0 8px 18px -8px rgba(226,163,32,.9);transition:transform .25s ease}
#otr-podcast-card .otrp-play svg{width:20px;height:20px;margin-left:2px}
#otr-podcast-card .otrp-card:hover .otrp-play{animation:otrp-pulse 1.6s ease-out infinite;transform:scale(1.06)}
#otr-podcast-card .otrp-wave{flex:1 1 auto;display:flex;align-items:center;gap:3px;height:34px;min-width:0;overflow:hidden}
#otr-podcast-card .otrp-wave i{flex:1 1 0;min-width:1.5px;height:var(--h);border-radius:2px;background:linear-gradient(180deg,#c9b087,#a98f5f);opacity:.75;transform-origin:center;transition:opacity .3s ease}
#otr-podcast-card .otrp-card:hover .otrp-wave i{animation:otrp-bar 1.4s ease-in-out infinite;animation-delay:var(--d);opacity:1}
#otr-podcast-card .otrp-cta{flex:0 0 auto;font-size:12.5px;font-weight:800;color:#0f2f38;background:#fff;border:1px solid #e7ddc9;border-radius:999px;padding:8px 13px;white-space:nowrap;direction:rtl}
#otr-podcast-card .otrp-cta b{color:#c98a12}
@media(max-width:520px){
#otr-podcast-card .otrp-card{padding:14px 14px 12px;gap:6px 12px;border-radius:18px}
#otr-podcast-card .otrp-cover{width:62px;height:62px}
#otr-podcast-card .otrp-title{font-size:14.5px;line-height:1.75;margin:6px 0 4px}
#otr-podcast-card .otrp-play{width:40px;height:40px}
#otr-podcast-card .otrp-wave{height:28px;gap:2px}
#otr-podcast-card .otrp-cta{display:none}
}
@media(prefers-reduced-motion:reduce){
#otr-podcast-card,#otr-podcast-card *{animation:none!important;transition:none!important}
}`;

/* کارت را در HTML اولیه بعد از خلاصهٔ زیر فهرست مطالب می‌گذارد. */
function withArticlePodcast(body, card) {
  if (!body || !card) return body || '';
  if (body.includes('id="otr-podcast-card"')) return body;
  const afterSummary = body.replace(/(<\/nav>\s*<p[\s\S]*?<\/p>)/i, (match) => match + card);
  if (afterSummary !== body) return afterSummary;
  if (/<\/h1>/i.test(body)) return body.replace(/<\/h1>/i, (match) => match + card);
  return card + body;
}

function articlePodcastClientHtml(card, episode) {
  const payload = JSON.stringify({ n: episode ? episode.n : 0, html: card, css: ARTICLE_PODCAST_CSS }).replace(/</g, '\\u003c');
  return `<style id="otr-podcast-style">${ARTICLE_PODCAST_CSS}</style>`
    + `<script type="application/json" id="otr-podcast-data">${payload}</script>`
    + `<script defer src="/assets/otrish-article-podcast.js?v=20261209d"></script>`;
}

function injectSnapshot(data) {
  let html = INDEX_TEMPLATE;
  const podcastEpisode = data.slug ? podcastForArticle(data) : null;
  const podcastCard = data.slug ? podcastCardHtml(podcastEpisode) : '';
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(SERP_TITLES.get(data.canonical) || serpTitle(data.title))}</title>`);
  html = html.replace(/<meta\s+(?:name|property)="(?:description|og:[^"]*|twitter:[^"]*|article:[^"]*)"[^>]*\/?>/g, '');
  html = html.replace(/<link\s+rel="canonical"[^>]*\/?>/g, '');
  html = html.replace(/[ \t]*<link[^>]+hreflang="[^"]*"[^>]*>\s*/gi, '');
  html = html.replace(/<div id="root"><\/div>/, `<div id="root">${withArticlePodcast(data.body, podcastCard)}</div>`);
  html = html.replace('</head>', `  ${headMetaHtml(data)}\n  </head>`);
  /* صفحهٔ مقاله و آرشیو: استایل درون خود HTML است، پس اولین رنگ و چیدمان
     بدون یک درخواست CSS جدا و بدون پرش ظاهر می‌شود. */
  const withCss = inlineHomeCssBundle(withAssessmentPill(withSidebar(html, { excludeSlug: data.slug || '' })));
  const withPreload = applyBundlePreload(withCss);
  const withPodcastScript = podcastCard ? withPreload.replace('</body>', `${articlePodcastClientHtml(podcastCard, podcastEpisode)}</body>`) : withPreload;
  return data.slug ? applyArticleChunkPreload(withPodcastScript) : withPodcastScript;
}

const PRERENDER_CACHE = new Map();
function servePrerendered(req, res, data) {
  if (!INDEX_TEMPLATE) return false;
  const key = String(data.canonical || data.title || '');
  let entry = PRERENDER_CACHE.get(key);
  if (!entry) {
    entry = makeHtmlEntry(injectSnapshot(data));
    if (PRERENDER_CACHE.size >= 20) PRERENDER_CACHE.clear();
    PRERENDER_CACHE.set(key, entry);
  }
  const headers = { 'X-Prerendered': '1' };
  if (data.canonical) headers.Link = `<${data.canonical}>; rel="canonical"`;
  sendHtmlEntry(req, res, entry, HTML_CACHE_CONTROL, headers);
  return true;
}

const GOOGLE_SITE_VERIFICATION = '3ruzDMqth4ElmMzKQfqetqI1FLNLdhlQcHtAdkYrZPM';
/* کد آمار Ahrefs؛ روی همهٔ صفحه‌های ساخته‌شده در سرور هم تزریق می‌شود. */
const AHREFS_ANALYTICS_KEY = '/WJQGG9Dltm74NhHWO9snA';
const AHREFS_SNIPPET = `<script src="https://analytics.ahrefs.com/analytics.js" data-key="${AHREFS_ANALYTICS_KEY}" async></script>`;
/* کدهای تأیید و آمار ثابت برای همهٔ صفحه‌ها؛ صفحه‌هایی که از قبل دارند دست‌نخورده می‌مانند. */
function withGoogleSiteVerification(html) {
  if (typeof html !== 'string' || !/<\/head>/i.test(html)) return html;
  let out = html;
  if (!out.includes(AHREFS_ANALYTICS_KEY)) {
    out = out.replace(/<\/head>/i, `  ${AHREFS_SNIPPET}\n</head>`);
  }
  if (!out.includes('google-site-verification')) {
    out = out.replace(/<\/head>/i, `<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}"></head>`);
  }
  return out;
}

/* فقط دو پارامتر قدیمی که امروز صفحهٔ هم‌موضوع دارند؛ بقیه به صفحهٔ اصلی می‌روند. */
const SEGMENT_REDIRECTS = {
  mapper: '/immigration-cities',
  tracker: '/tracker',
};

/* ریدایرکت ۳۰۱ پروفایل‌های تکراری/قدیمی دایرکتوری نیازمندی‌ها به پروفایل اصلی. */
const NEEDS_REDIRECTS = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'data', 'needs-redirects.json'), 'utf8'));
  } catch (e) {
    return {};
  }
})();
const NEEDS_REDIRECTS_DECODED = (() => {
  const out = {};
  const norm = (value) => {
    let p = String(value || '');
    try { p = decodeURIComponent(p); } catch (e) { /* مقدار خام */ }
    return '/' + p.replace(/^\/+|\/+$/g, '') + '/';
  };
  for (const [from, to] of Object.entries(NEEDS_REDIRECTS)) {
    const key = norm(from);
    const dest = norm(to);
    if (key && dest && key !== dest) out[key] = dest;
  }
  return out;
})();

app.use((req, res, next) => {
  const rawHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  const host = resolveEffectiveHost(req);
  if (!MAIN_HOSTS.has(host)) return next();
  if (rawHost === WWW_HOST) {
    return res.redirect(301, SITE_ORIGIN + req.originalUrl);
  }

  const isPageMethod = req.method === 'GET' || req.method === 'HEAD';

  /* پروفایل‌های تکراری دایرکتوری نیازمندی‌ها (ادغام‌شده) به پروفایل اصلی ۳۰۱ شوند. */
  if (isPageMethod && req.path.startsWith('/needs/')) {
    let needsPath = req.path;
    try { needsPath = decodeURIComponent(needsPath); } catch (e) { /* همان مقدار خام */ }
    needsPath = '/' + needsPath.replace(/^\/+|\/+$/g, '') + '/';
    const needsTarget = NEEDS_REDIRECTS_DECODED[needsPath];
    if (needsTarget && needsTarget !== needsPath) return res.redirect(301, encodeURI(needsTarget));
  }

  /* هر پاسخ HTML (به‌جز صفحهٔ اصلی) بیرون از #root با بلوک «مقالات مرتبط»
     تکمیل می‌شود؛ صفحه‌هایی که بلوک خودشان را دارند دست‌نخورده می‌مانند. */
  if (isPageMethod) {
    const originalSend = res.send.bind(res);
    res.send = (body) => {
      try {
        res.send = originalSend;
        body = withRelatedAllBlock(body, req.path);
        /* استایل صفحه‌های ثابت درون خود پاسخ می‌آید تا اولین رنگ بدون
           درخواست مسدودکنندهٔ جداگانه برسد. */
        body = inlinePageCss(body);
        /* کد تأیید Search Console روی صفحه‌های ساخته‌شده در سرور هم باشد؛
           صفحه‌های ثابت همین متا را از قبل در فایل خود دارند. */
        body = withGoogleSiteVerification(body);
        if (req.path === '/author' && AUTHOR_PERSON_RAW && typeof body === 'string' && body.includes('</head>')) {
          const personLd = JSON.stringify({ '@context': 'https://schema.org', ...ARTICLE_AUTHOR }).replace(/<\//g, '<\\/');
          body = body.replace('</head>', '<script type="application/ld+json">' + personLd + '</script>\n</head>');
        }
      } catch (error) {
        /* هر خطایی در تزریق نباید پاسخ صفحه را خراب کند */
      }
      return originalSend(body);
    };
  }

  /* آدرس دواسلش (مثل //news) یک آدرس رسمی نیست و به نسخهٔ درست هدایت می‌شود */
  if (req.path.includes('//')) {
    const cleanPath = req.path.replace(/\/{2,}/g, '/');
    const suffix = req.originalUrl.slice(req.path.length);
    return res.redirect(301, cleanPath + suffix);
  }

  /* پاک‌سازی مسیرهای قدیمی/اسپم دامنه: ۴۱۰ به‌جای ۲۰۰ یا ۴۰۴، تا گوگل
     سریع‌تر حذفشان کند و بودجهٔ خزش صرف مقالات واقعی شود. */
  const legacySpamPath = /^\/safe_search(\/|$)/i.test(req.path)
    || /\.htm$/i.test(req.path)
    || /^\/otrishneshin-app\.html$/i.test(req.path);
  if (isPageMethod && legacySpamPath) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.status(410).type('html').send('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>410 — حذف شده</title><body style="font-family:system-ui;padding:40px;text-align:center">این صفحهٔ قدیمی برای همیشه حذف شده است. <a href="/">بازگشت به صفحه اصلی</a></body>');
  }

  /* تک‌نسخه‌سازی صفحهٔ اصلی و حذف پارامترهای قدیمی از گزارش Search Console */
  if (isPageMethod && req.path === '/index.html') return res.redirect(301, '/');
  if (isPageMethod && (req.path === '/after-arrival.html' || req.path === '/after-arrival/')) return res.redirect(301, '/after-arrival');
  if (isPageMethod && (req.path === '/downloads.html' || req.path === '/downloads/')) return res.redirect(301, '/downloads');
  /* صفحه‌های ثابت (درباره‌ما، مسیرهای اقامت، پادکست، هزینهٔ زندگی، تماس، سؤالات متداول،
     حریم خصوصی): نسخهٔ .html و نسخهٔ اسلش‌دار به نشانی رسمی بدون پسوند هدایت می‌شوند. */
  if (isPageMethod) {
    const staticAlias = /^\/(about|immigration|podcasts|cost-of-living|contact|faq|privacy)(?:\.html|\/)$/.exec(req.path);
    if (staticAlias) return res.redirect(301, '/' + staticAlias[1]);
  }
  if (isPageMethod && (req.path === '/ecosystem' || req.path === '/ecosystem/')) return res.redirect(301, '/');
  /* نشانی قدیمی /home و /home/ به صفحهٔ اصلی هدایت شود (گوگل این نشانی را ۴۰۴ ثبت کرده بود) */
  if (isPageMethod && (req.path === '/home' || req.path === '/home/')) return res.redirect(301, '/');
  /* پارامترهای قدیمی صفحهٔ اصلی. «segment» هیچ‌وقت صفحهٔ مستقل نبود؛ فقط
     حالتِ دیگرِ همان صفحهٔ اصلی بود (نقشه، جستجوی خانه، گالری، …). بعد از
     بازنویسی، کد سایت این پارامتر را نمی‌خواند، پس نشانی پارامتردار محتوای
     یکتا ندارد و باید به نشانی رسمی برود. برای دو موردی که امروز صفحهٔ
     هم‌موضوع دارند، به همان صفحه می‌رود تا کلیک واقعی گوگل از دست نرود. */
  if (isPageMethod && req.path === '/') {
    const query = new URL(req.originalUrl, 'https://otrish-iran.ir').searchParams;
    if (query.has('segment')) {
      const segment = String(query.get('segment') || '').trim().toLowerCase();
      return res.redirect(301, SEGMENT_REDIRECTS[segment] || '/');
    }
    if (['t', 'channel', 'from', 'NA'].some(key => query.has(key))) {
      return res.redirect(301, '/');
    }
  }

  /* ترافیک تبلیغات گوگل (utm_medium=cpc/ppc/paid) به صفحهٔ فرود ارزیابی فرستاده
     می‌شود، نه صفحهٔ اصلی؛ در آمار، Paid Search همه به صفحهٔ اصلی می‌رفت و
     هیچ‌کدام engaged نبودند. پارامترهای تبلیغ حفظ می‌شوند تا کمپین قابل نسبت‌دادن بماند. */
  if (isPageMethod && req.path === '/') {
    const adQuery = new URL(req.originalUrl, SITE_ORIGIN).searchParams;
    const medium = String(adQuery.get('utm_medium') || '').toLowerCase();
    if (['cpc', 'ppc', 'paid', 'paidsearch', 'display'].includes(medium)) {
      return res.redirect(302, '/assessment/?' + adQuery.toString());
    }
  }

  /* نشانی قدیمی تحصیل که در Search Console با ۴۰۴ ثبت شده بود؛ به صفحهٔ
     اقامت تحصیلی ۳۰۱ می‌شود تا اعتبار و کلیک احتمالی از دست نرود. */
  if (isPageMethod && /^\/immigration\/study\/?$/.test(req.path)) {
    return res.redirect(301, encodeURI('/service/اقامت-تحصیلی-اتریش'));
  }

  /* پارامترهای بی‌اثر: «segment» قدیمی صفحهٔ اصلی و پارامترهای آمارگیری
     (utm و شناسهٔ کلیک تبلیغات) محتوای یکتا نمی‌سازند. نسخهٔ پارامتردار با
     ۳۰۱ به نشانی تمیز همان صفحه می‌رود؛ صفحهٔ /assessment مستثناست چون
     پارامترهای کمپین را برای نسبت‌دادن تبلیغ نگه می‌دارد. */
  if (isPageMethod && !req.path.startsWith('/assessment')) {
    const cleanUrl = new URL(req.originalUrl, SITE_ORIGIN);
    const cleanKeys = Array.from(cleanUrl.searchParams.keys());
    if (cleanKeys.length && cleanKeys.every((key) => /^(utm_[a-z0-9_]+|fbclid|gclid|yclid|msclkid|ttclid|ref|source|SD|segment)$/i.test(key))) {
      return res.redirect(301, cleanUrl.pathname);
    }
  }
  if (isPageMethod && req.path.startsWith('/guide/') && req.path.endsWith('/')) {
    const cleanGuidePath = req.path.replace(/\/+$/, '');
    /* فقط نسخهٔ اسلش‌دار همان پنج صفحهٔ راهنما به نسخهٔ بدون اسلش برود؛
       خودِ /guide/ باید صفحهٔ فهرست راهنماها را نشان دهد، نه ریدایرکت حلقه‌ای. */
    if (/^\/guide\/(immigration|work|study|living|residence)$/.test(cleanGuidePath)) {
      return res.redirect(301, cleanGuidePath);
    }
  }

  /* راهنمای قدیمی تحصیل با هاب مقالهٔ «تحصیل در اتریش ۲۰۲۶» رقابت می‌کرد؛
     حالا ۳۰۱ به هاب می‌رود تا رتبه و ایندکس یکپارچه شود. */
  if (isPageMethod && /^\/guide\/study\/?$/.test(req.path)) {
    return res.redirect(301, encodeURI('/article/تحصیل_در_اتریش_۲۰۲۶'));
  }

  /* راهنماها، مسیر اقامت، کشور اتریش و صفحه‌های پس از ورود: از حافظه و gzip
     آماده سرو می‌شوند و بلوک «مقالات مرتبط» داخل متنشان پر می‌شود. */
  if (isPageMethod) {
    const servicePath = hubDecodePath(req.path);
    if (servicePath !== '/' && servicePath.endsWith('/')) {
      const trimmed = servicePath.replace(/\/+$/, '');
      if (HUB_PAGE_FILES.has(trimmed)) return res.redirect(301, encodeURI(trimmed));
    }
  }

  if (isPageMethod) {
    const legacyPath = req.path.replace(/\/+$/, '') || '/';
    if (SERVICE_LEGACY_REDIRECTS[legacyPath]) {
      return res.redirect(301, encodeURI(SERVICE_LEGACY_REDIRECTS[legacyPath]));
    }
  }
  if (isPageMethod && (HUB_PAGE_FILES.has(req.path) || HUB_PAGE_FILES.has(hubDecodePath(req.path)))) {
    const hubPath = HUB_PAGE_FILES.has(req.path) ? req.path : hubDecodePath(req.path);
    const entry = hubHtmlEntry(hubPath);
    if (entry) return sendHtmlEntry(req, res, entry, HTML_CACHE_CONTROL, { 'X-Static-Cache': '1' });
  }

  /* مسیر پایدار خبر روی دامنهٔ خودمان: /news-api/api/news…
     مرورگر همیشه از این آدرس می‌خواند تا دامنهٔ موقتی سامانهٔ خبری هیچ اثری
     روی سایت نگذارد. */
  if (req.path === NEWS_PROXY_PREFIX || req.path.startsWith(NEWS_PROXY_PREFIX + '/')) {
    if (!isPageMethod) {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).type('application/json; charset=utf-8').send('{"error":"method_not_allowed"}');
    }
    let apiPath = req.originalUrl.slice(NEWS_PROXY_PREFIX.length).split('?')[0];
    if (apiPath === '' || apiPath === '/') apiPath = '/api/news';
    if (!apiPath.startsWith('/api/news')) {
      return res.status(404).type('application/json; charset=utf-8').send('{"error":"not_found"}');
    }
    return sendNewsApiProxy(req, res, apiPath);
  }

  /* اگر روزی زیردامنهٔ news به همین سرویس وصل شد، آدرس API آن هم پاسخ می‌دهد
     و بقیهٔ مسیرها به صفحهٔ خبر روی دامنهٔ اصلی می‌روند. */
  if (String(req.hostname || '').toLowerCase().replace(/\.$/, '') === 'news.otrish-iran.ir') {
    if (req.path.startsWith('/api/news')) return sendNewsApiProxy(req, res, req.path);
    if (isPageMethod) {
      const rest = req.originalUrl === '/' ? '/news' : req.originalUrl;
      return res.redirect(301, NEWS_SITE + rest);
    }
  }

  /* صفحهٔ اخبار: /news فهرست و /news/<نام-خبر> صفحهٔ مستقل هر خبر */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/news' || req.path === '/news/')) {
    if (req.path === '/news/') return res.redirect(301, '/news');
    /* نشانی قدیمی ?slug= برای همیشه به آدرس ثابت خبر منتقل می‌شود */
    if (req.query && req.query.slug) return res.redirect(301, newsArticlePath(String(req.query.slug)));
    return renderNewsListPage()
      .then((entry) => {
        if (!entry) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', NEWS_CACHE_CONTROL);
          return res.status(200).send(readNewsBase());
        }
        return sendHtmlEntry(req, res, entry, NEWS_CACHE_CONTROL);
      })
      .catch(() => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', NEWS_CACHE_CONTROL);
        return res.status(200).send(readNewsBase());
      });
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && req.path === '/sitemap.xml') {
    return sendMainSitemap(req, res);
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/sitemap-news.xml' || req.path === '/news-sitemap.xml')) {
    return sendNewsSitemap(req, res);
  }

  /* فید RSS پادکست: فقط قسمت‌هایی که فایل صوتی دارند در فید می‌آیند. */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/podcast.xml' || req.path === '/podcasts/feed.xml')) {
    if (!PODCAST_FEED_XML) return res.status(404).type('text/plain; charset=utf-8').send('podcast feed unavailable');
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.status(200);
    if (req.method === 'HEAD') return res.end();
    return res.send(PODCAST_FEED_XML);
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/news/')) {
    /* خبری که به مقاله منتقل شده: ۳۰۱ به نشانی تازه. */
    const movedNews = ARTICLE_REDIRECTS_DECODED[req.path] || (() => {
      try { return ARTICLE_REDIRECTS_DECODED[decodeURIComponent(req.path)]; } catch (e) { return undefined; }
    })();
    if (movedNews) return res.redirect(301, movedNews);
    let newsSlug = req.path.slice('/news/'.length).replace(/\/+$/, '');
    try { newsSlug = decodeURIComponent(newsSlug); } catch (error) { /* همان مقدار خام */ }
    return sendNewsArticle(req, res, newsSlug);
  }

  /* API خبر روی دامنهٔ اصلی هم پاسخ می‌دهد (فهرست و تک‌خبر از آرشیو خودمان). */
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/api/news')) {
    return sendNewsApiProxy(req, res, req.path);
  }

  /* صفحهٔ برچسب: فهرست مقاله‌ها و اخبار یک موضوع */
  /* فهرست همهٔ برچسب‌ها؛ یک صفحه برای کاربر و برای خزش موتور جست‌وجو. */
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path === '/tag/') {
    return res.redirect(301, '/tag');
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path === '/tag') {
    const indexHtml = renderTagIndexPage();
    if (!indexHtml) return res.status(503).type('text/plain; charset=utf-8').send('صفحهٔ برچسب‌ها آماده نیست');
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
    res.setHeader('X-Release-Id', RELEASE_ID);
    return res.send(indexHtml);
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/tag/')) {
    let tagName = req.path.slice('/tag/'.length).replace(/\/+$/, '');
    try { tagName = decodeURIComponent(tagName); } catch (error) { /* همان مقدار خام */ }
    if (!tagName) return res.redirect(302, '/articles');
    /* صفحهٔ برچسب را دو دقیقه در حافظه نگه دار: صفحه‌ها به آن پیوند می‌دهند و
       ساخت دوباره‌اش گران است. */
    const tagCacheKey = tagKeyOf(tagName) || tagName;
    const cachedTag = tagPageCache.get(tagCacheKey);
    if (cachedTag && cachedTag.exp > Date.now()) {
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
      res.setHeader('X-Release-Id', RELEASE_ID);
      res.setHeader('X-Tag-Cache', 'hit');
      return res.send(cachedTag.html);
    }
    return renderTagPage(tagName)
      .then((html) => {
        if (!html) {
          return res.status(404).type('text/html; charset=utf-8').send(newsErrorPage('برچسب پیدا نشد', 'صفحه‌ای برای این برچسب ساخته نشد.', 404));
        }
        if (tagPageCache.size >= 24) tagPageCache.clear();
        tagPageCache.set(tagCacheKey, { html, exp: Date.now() + 120000 });
        res.status(200);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
        res.setHeader('X-Release-Id', RELEASE_ID);
        return res.send(html);
      })
      .catch((error) => {
        console.warn('[tag-page]', error && error.message);
        return res.status(500).type('text/html; charset=utf-8').send(newsErrorPage('خطا در ساخت صفحهٔ برچسب', 'لطفاً کمی بعد دوباره تلاش کنید.', 500));
      });
  }

  /* مدیریت خبرهای سایت: صفحهٔ مستقل با همان نشست پنل */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/admin/news' || req.path === '/admin/news/')) {
    res.setHeader('Cache-Control', 'no-store');
    if (!ADMIN_NEWS_PAGE) return res.status(503).type('text/plain; charset=utf-8').send('صفحهٔ مدیریت خبر در دسترس نیست');
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(req.method === 'HEAD' ? undefined : ADMIN_NEWS_PAGE);
  }

  /* سامانه ارزیابی در نشانی otrish-iran.ir/assessment */
  /* پنل مدیریت داخل صفحهٔ /workspace ادغام شده است؛ نشانی قدیمی به همان صفحه می‌رود. */
  if (req.path === '/assessment/admin.html' || req.path === '/assessment/admin' || req.path === '/assessment/admin/') {
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(301, '/workspace');
  }
  if (req.path === '/assessment') {
    return res.redirect(301, '/assessment/');
  }
  /* فرم ارزیابی برای نمایش داخل کارت مقاله، بدون سربرگ و پابرگ. */
  if (req.path === '/assessment/embed' || req.path === '/assessment/embed/') {
    if (!ASSESSMENT_EMBED_HTML) return res.status(503).type('text/plain; charset=utf-8').send('Assessment embed is starting');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.status(200);
    return res.end(req.method === 'HEAD' ? undefined : ASSESSMENT_EMBED_HTML);
  }
  if (req.path.startsWith('/assessment/')) {
    req.url = req.url.slice('/assessment'.length) || '/';
    return assessmentStatic(req, res, () => {
      res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/assessment/">بازگشت به سامانه ارزیابی</a></body>');
    });
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/article' || req.path === '/article/' || req.path.startsWith('/article/'))) {
    /* آرشیو مقالات فقط یک نشانی رسمی دارد: /articles */
    if (req.path === '/article' || req.path === '/article/') {
      return res.redirect(301, '/articles');
    }
    let decoded = '';
    try { decoded = decodeURIComponent(req.path.replace(/^\/article\//, '')); } catch (e) { decoded = ''; }
    const cleanSlug = decoded.replace(/\/+$/, '');
    if (cleanSlug) {
      /* مقاله‌های ادغام‌شده یا منتقل‌شده: ۳۰۱ به مقصد نهایی، پیش از snapshot و ۴۰۴.
         مقاله‌ای که هم snapshot دارد و هم در نقشهٔ ریدایرکت است باید ۳۰۱ شود. */
      const merged = ARTICLE_REDIRECTS_DECODED['/article/' + encodeURIComponent(cleanSlug)]
        || ARTICLE_REDIRECTS_DECODED['/article/' + cleanSlug];
      if (merged) return res.redirect(301, merged);
      const snapshot = ARTICLE_SNAPSHOTS[slugKey(cleanSlug)];
      if (snapshot) {
        /* نسخهٔ اسلش‌دار به نشانی رسمی مقاله هدایت شود تا صفحهٔ تکراری ساخته نشود */
        if (req.path.endsWith('/')) return res.redirect(301, snapshot.canonical);
        /* مقاله‌های تکراری به صفحهٔ مرجع خودشان اشاره می‌کنند */
        const overridePath = ARTICLE_CANONICAL_OVERRIDES[cleanSlug];
        const canonical = overridePath ? SITE_ORIGIN + overridePath : snapshot.canonical;
        const articleJson = buildArticleJsonLd({ ...snapshot, canonical }, cleanSlug);
        return servePrerendered(req, res, { ...snapshot, canonical, jsonLd: articleJson, body: articleBreadcrumbHtml(cleanSlug, snapshot.h1 || snapshot.title) + articleHeroHtml(snapshot) + articleNextStepHtml(cleanSlug) + articleBodyWithRelated(cleanSlug, snapshot.body || '', snapshot.h1 || snapshot.title) + articleTagsHtml(cleanSlug) + guideCtaHtml(cleanSlug) });
      }
    }
  }

  /* آرشیو مقالات: نسخهٔ سرور-رندرشده با canonical درست (همان آدرسی که در سایتمپ است) */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/articles' || req.path === '/articles/')) {
    if (req.path === '/articles/') return res.redirect(301, '/articles');
    const archive = {
      title: 'مقالات تخصصی اقامت، کار و زندگی در اتریش (۲۰۲۶) | اتریش‌نشین',
      description: `آرشیو کامل ${ARTICLE_ENTRIES.length.toLocaleString('fa-IR')} مقالهٔ تخصصی فارسی دربارهٔ اقامت، کار، تحصیل، بیمه، مسکن و زندگی در اتریش؛ همراه با منابع رسمی و راهنمای گام‌به‌گام ۲۰۲۶ برای مهاجران، دانشجویان.`,
      canonical: SITE_ORIGIN + '/articles',
      image: SITE_ORIGIN + '/assets/images/otrish_neshin_header_hd.webp',
      published: '2026-01-01T00:00:00+01:00',
      modified: new Date().toISOString(),
      jsonLd: JSON.stringify({ '@context': 'https://schema.org', '@graph': [
        { '@type': 'CollectionPage', name: 'مقالات تخصصی اتریش', inLanguage: 'fa-IR', url: SITE_ORIGIN + '/articles' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'صفحه اصلی', item: SITE_ORIGIN + '/' },
          { '@type': 'ListItem', position: 2, name: 'مقالات تخصصی اتریش', item: SITE_ORIGIN + '/articles' }
        ] }
      ] }),
      body: `<div style="max-width:1280px;margin:0 auto;padding:0 16px"><h1 class="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">مقالات تخصصی اقامت، کار و زندگی در اتریش</h1><p>آرشیو کامل ${ARTICLE_ENTRIES.length} مقالهٔ فارسی با منابع رسمی. از راهنمای جامع موضوع خود شروع کنید یا فهرست کامل زیر را ببینید.</p>${categoryToolsHtml()}${featuredRelatedHtml()}${servicesDirectoryHtml()}${guideLinksHtml()}${allArticlesHtml()}</div>`
    };
    return servePrerendered(req, res, archive);
  }

  /* صفحهٔ اصلی: پیش‌بارگذاری تصویر قهرمان (LCP) پیش از اجرای جاوااسکریپت */
  if ((req.method === 'GET' || req.method === 'HEAD') && req.path === '/') {
    const entry = homeHtmlEntry();
    if (!entry) {
      res.setHeader('Cache-Control', CACHE_HTML);
      return res.status(503).type('html').send('<!doctype html><meta charset="utf-8"><title>در دسترس نیست</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه موقتاً در دسترس نیست. <a href="/">تلاش دوباره</a></body>');
    }
    return sendHtmlEntry(req, res, entry, HTML_CACHE_CONTROL, {
      Link: '<https://otrish-iran.ir/>; rel="canonical"'
    });
  }

  /* ممیزی چهارسایتی: ساختار محتوا، لینک داخلی/خارجی و فرصت‌های محتوایی. */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/seo-analyzer/audit' || req.path === '/seo-analyzer/audit/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return currentSession(req).then(session => {
      if (!session) return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت</a></body>');
      let html = '';
      try { html = fs.readFileSync(path.join(MAIN_DIR, 'site-audit.html'), 'utf8'); } catch (e) { html = ''; }
      if (!html) return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title>');
      return res.status(200).type('html').send(html);
    });
  }

  /* تحلیل‌گر سئو فقط برای مدیر سایت است و برای بازدیدکننده و خزنده وجود ندارد. */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/seo-analyzer' || req.path === '/seo-analyzer/' || req.path === '/seo-analyzer.html')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return currentSession(req).then(session => {
      if (!session) {
        return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت به صفحه اصلی</a></body>');
      }
      let html = '';
      try { html = fs.readFileSync(path.join(MAIN_DIR, 'seo-analyzer.html'), 'utf8'); } catch (e) { html = ''; }
      if (!html) return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title>');
      return res.status(200).type('html').send(html);
    });
  }
  /* تحلیل‌گر سئوی دیاکو؛ همان جدول مدیر، برای مقاله‌ها و دسته‌های وبلاگ دیاکو. */
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/seo-analyzer/dia' || req.path === '/seo-analyzer/dia/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return currentSession(req).then(session => {
      if (!session) {
        return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت به صفحه اصلی</a></body>');
      }
      let html = '';
      try { html = fs.readFileSync(path.join(MAIN_DIR, 'seo-analyzer.html'), 'utf8'); } catch (e) { html = ''; }
      if (!html) return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title>');
      html = html
        .replace('<title>SEO-Analyzer · تحلیل سئوی مقالات اتریش‌نشین</title>', '<title>SEO-Analyzer · تحلیل سئوی مقالات دیاکو</title>')
        .replace('اتریش‌نشین · SEO-Analyzer', 'دیاکو · SEO-Analyzer')
        .replace('میانگین امتیاز سئوی مقاله‌ها و اخبار اتریش', 'میانگین امتیاز سئوی مقاله‌ها و اخبار دیاکو')
        .replace('مقاله و خبر اتریش‌نشین', 'مقاله و خبر دیاکو')
        .replace('ماتریس سئوی مقالات اتریش', 'ماتریس سئوی مقالات دیاکو')
        .replace("'/api/admin/seo-audit'", "'/api/admin/seo-audit-dia'");
      return res.status(200).type('html').send(html);
    });
  }

  /* فایل خام تحلیل فقط با نشست مدیر سرو شود، نه برای بازدیدکننده. */
  if (req.path === '/data/seo-analyzer.json') {
    return currentSession(req).then(session => {
      if (!session) return json(res, 404, { error: 'not_found' });
      next();
    });
  }

  /* مقاله‌ها سمت سرور پیش‌رندر می‌شوند: گوگل متن را بدون اجرای React
     می‌بیند، تصویر قهرمان از پیش بارگذاری می‌شود (LCP) و هر مقاله فقط یک
     نشانی canonical دارد؛ نسخه‌های دیگر (با فاصله، اسلش یا کدگذاری متفاوت)
     با ۳۰۱ به همان نشانی می‌روند تا گوگل صفحه را تکراری نبیند. */
  if (isPageMethod && req.path.startsWith('/article/')) {
    const rawSlug = req.path.slice('/article/'.length).replace(/\/+$/, '');
    const article = rawSlug && !rawSlug.includes('/') ? articleDataFor(rawSlug) : null;
    if (!article) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>مقاله پیدا نشد</title><body style="font-family:system-ui;padding:40px;text-align:center">این مقاله پیدا نشد. <a href="/articles">آرشیو مقالات</a></body>');
    }
    const canonical = articleCanonical(article);
    const canonicalPath = '/article/' + encodeURIComponent(article.slug);
    if (req.path !== canonicalPath) return res.redirect(301, canonicalPath);
    const prerendered = {
      title: article.title,
      description: article.metaDescription || article.blufSummary || '',
      canonical,
      image: article.heroImage || article.ogImagePath,
      h1: article.title,
      published: article.publishedIso,
      modified: article.updatedIso || article.publishedIso,
      jsonLd: articleJsonLd(article, canonical),
      body: articleBodyHtml(article),
      slug: article.slug
    };
    if (servePrerendered(req, res, prerendered)) return;
  }

  /* نشانی قدیمی سطح-ریشهٔ هر مقاله (که در داده به‌عنوان canonical نوشته شده
     بود) به نشانی اصلی همان مقاله می‌رود. */
  if (isPageMethod) {
    const redirectTarget = ARTICLE_REDIRECTS_DECODED[req.path] || (() => {
      try { return ARTICLE_REDIRECTS_DECODED[decodeURIComponent(req.path)]; } catch (e) { return undefined; }
    })();
    if (redirectTarget) return res.redirect(301, redirectTarget);
  }

  mainStatic(req, res, () => {
    /* سایت اصلی یک اپ تک‌صفحه‌ای است؛ مسیرهای داخلی مثل /articles و /article/...
       باید همان index بسازند تا React خودش مسیر را تشخیص دهد. */
    const isPageRequest = (req.method === 'GET' || req.method === 'HEAD') && !path.extname(req.path);
    if (!isPageRequest) {
      return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت به صفحه اصلی</a></body>');
    }
    res.setHeader('Cache-Control', CACHE_HTML);
    /* در مسیرهای واقعی اپ، canonical به خود همان صفحه اشاره کند، نه به صفحهٔ اصلی */
    const selfCanonical = spaSelfCanonical(req.path);
    if (selfCanonical && INDEX_TEMPLATE) {
      let pageHtml = INDEX_TEMPLATE
        .replace('<link rel="canonical" href="https://otrish-iran.ir/" />', `<link rel="canonical" href="${selfCanonical}" />`)
        .replace('<meta property="og:url" content="https://otrish-iran.ir/" />', `<meta property="og:url" content="${selfCanonical}" />`);
      pageHtml = applySpaRouteMeta(pageHtml, req.path);
      if (shouldInjectSidebar(req.path)) pageHtml = withSidebar(pageHtml);
      /* پنل مدیریت /workspace عمومی نیست و نباید در نتایج جست‌وجو بیاید. */
      if (/^\/workspace\/?$/.test(req.path)) {
        pageHtml = pageHtml.replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="noindex, nofollow" />');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.status(200).type('html').send(pageHtml);
      }
      res.setHeader('Link', `<${selfCanonical}>; rel="canonical"`);
      return res.status(200).type('html').send(withAssessmentPill(pageHtml));
    }
    /* مسیر ناشناخته دیگر نباید با کد ۲۰۰ صفحهٔ اصلی را نشان دهد (soft 404). */
    logNotFound(req, 'otrish');
    res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>404 — صفحه پیدا نشد</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت به صفحه اصلی</a> · <a href="/articles">آرشیو مقالات</a></body>');
  });
});

app.use(assessmentStatic);

app.use((req, res) => {
  logNotFound(req, 'fallback');
  res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:40px;text-align:center">صفحه پیدا نشد. <a href="/">بازگشت به سامانه</a></body>');
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return json(res, 400, { error: 'bad_json' });
  console.error('[server]', err);
  if (req.path.startsWith('/api/')) return json(res, 500, { error: 'server_error' });
  res.status(500).type('text').send('server error');
});

/* ---------- تازه‌سازی خودکار شبانهٔ دادهٔ تحلیل‌گر سئو ----------
 * خزندهٔ تحلیل‌گر از سایت زنده می‌خواند، پس مقاله‌ها و خبرهای تازه هم خودکار
 * وارد جدول می‌شوند. اگر شمار مقاله‌های بستهٔ فعلی با گزارش نخواند (یعنی
 * مقالهٔ تازه منتشر شده) همان ابتدا تازه‌سازی می‌شود؛ در غیر این صورت حداکثر
 * یک بار در شبانه‌روز. اجرای دستی هم از /api/admin/seo-refresh ممکن است. */
const SEO_ANALYZER_SCRIPT = path.join(__dirname, 'scripts', 'seo-analyzer-crawl.mjs');
const SEO_ANALYZER_FILE = path.join(MAIN_DIR, 'data', 'seo-analyzer.json');
let seoRefreshRunning = false;
/* روی طرح ۰٫۴ گیگابایتی چابکان، اجرای خودکار خزندهٔ سنگین در پس‌زمینه
   سرویس را با OOM از کار می‌انداخت و باعث ۵۰۲ و پرش TTFB می‌شد.
   تازه‌سازی خودکار پیش‌فرض خاموش است؛ اجرای دستی مدیر و اسکریپت آفلاین
   همچنان کار می‌کند. برای روشن کردن: SEO_AUTO_REFRESH=1 */
const SEO_AUTO_REFRESH = process.env.SEO_AUTO_REFRESH === '1';
/* تحلیل‌گر دیاکو: مقاله‌ها و دسته‌های وبلاگ، مستقل از اتریش‌نشین. */
const DIA_SEO_ANALYZER_SCRIPT = path.join(__dirname, 'scripts', 'seo-analyzer-crawl-dia.mjs');
const DIA_SEO_ANALYZER_FILE = path.join(__dirname, DOMAIN_DIRS.dia, 'dia-data', 'seo-analyzer.json');
let diaSeoRefreshRunning = false;

function seoArticleCount() {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'articles-prerender.json'), 'utf8'));
    return Object.keys(doc.articles || {}).length;
  } catch {
    return 0;
  }
}

function seoReportState() {
  try {
    const report = JSON.parse(fs.readFileSync(SEO_ANALYZER_FILE, 'utf8'));
    return {
      age: Date.now() - Date.parse(report.generatedAt || 0),
      articleTotal: report.articleTotal || 0,
      newsTotal: report.newsTotal || 0,
      total: report.total || 0,
      averageScore: report.averageScore,
    };
  } catch {
    return { age: Infinity, articleTotal: 0, newsTotal: 0, total: 0, averageScore: null };
  }
}

function refreshSeoAnalyzer(reason) {
  if (seoRefreshRunning) return Promise.resolve({ ok: false, skipped: 'running' });
  if (memoryBusy()) {
    console.warn('[seo] analyzer refresh skipped: memory high');
    return Promise.resolve({ ok: false, error: 'memory_busy' });
  }
  if (!fs.existsSync(SEO_ANALYZER_SCRIPT)) {
    console.error('[seo] analyzer script missing:', SEO_ANALYZER_SCRIPT);
    return Promise.resolve({ ok: false, skipped: 'missing_script' });
  }
  seoRefreshRunning = true;
  console.log(`[seo] analyzer refresh started (${reason})`);
  return new Promise((resolve) => {
    /* سقف حافظهٔ خزندهٔ فرزند: اگر خزنده بیش از این مصرف کند خودش متوقف
       می‌شود، نه اینکه سرور اصلی با OOM کشته شود. */
    const child = spawn(process.execPath, ['--max-old-space-size=160', SEO_ANALYZER_SCRIPT, DOMAIN_DIRS.otrish], { cwd: __dirname, env: process.env });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', (error) => {
      seoRefreshRunning = false;
      console.error('[seo] analyzer refresh error:', error.message);
      resolve({ ok: false, error: error.message });
    });
    child.on('close', (code) => {
      seoRefreshRunning = false;
      const tail = output.trim().split('\n').slice(-6).join('\n');
      if (code === 0) console.log(`[seo] analyzer refreshed (${reason})\n${tail}`);
      else console.error(`[seo] analyzer refresh failed (${reason}, code ${code})\n${tail}`);
      resolve({ ok: code === 0, code });
    });
  });
}

/* ------------- پایش خودکار روزانهٔ سئوی همهٔ مقاله‌ها -------------
 * هر ۲۴ ساعت یک‌بار همهٔ مقاله‌ها از سایت زنده خوانده می‌شوند و وضعیت HTTP،
 * canonical، noindex و تکرارها در data/seo-monitor.json نوشته می‌شود. */
const SEO_MONITOR_FILE = path.join(MAIN_DIR, 'data', 'seo-monitor.json');
const SEO_MONITOR_SCRIPT = path.join(__dirname, 'scripts', 'seo-monitor.mjs');
let seoMonitorRunning = false;
function seoMonitorAge() {
  try {
    const report = JSON.parse(fs.readFileSync(SEO_MONITOR_FILE, 'utf8'));
    return Date.now() - Date.parse(report.generatedAt || 0);
  } catch (error) {
    return Infinity;
  }
}
function runSeoMonitor(reason) {
  if (!SEO_AUTO_REFRESH) return;
  if (memoryBusy()) return;
  if (seoMonitorRunning || !fs.existsSync(SEO_MONITOR_SCRIPT)) return;
  seoMonitorRunning = true;
  console.log(`[seo] monitor started (${reason})`);
  const child = spawn(process.execPath, ['--max-old-space-size=128', SEO_MONITOR_SCRIPT], { cwd: __dirname, env: process.env });
  child.stdout.on('data', () => {});
  child.stderr.on('data', (chunk) => process.stderr.write(chunk));
  child.on('close', (code) => {
    seoMonitorRunning = false;
    console.log(`[seo] monitor finished (code ${code})`);
  });
}
function scheduleSeoMonitor() {
  setTimeout(() => {
    if (seoMonitorAge() > 24 * 60 * 60 * 1000) runSeoMonitor('daily');
  }, 30 * 1000);
  setInterval(() => {
    if (seoMonitorAge() > 24 * 60 * 60 * 1000) runSeoMonitor('daily-interval');
  }, 6 * 60 * 60 * 1000).unref();
}

async function maybeRefreshSeoAnalyzer(reason, maxAgeMs = 24 * 60 * 60 * 1000) {
  if (!SEO_AUTO_REFRESH) return { ok: true, skipped: 'auto_disabled' };
  const state = seoReportState();
  const count = seoArticleCount();
  const mismatch = state.articleTotal > 0 && count > 0 && state.articleTotal !== count;
  const stale = !Number.isFinite(state.age) || state.age > maxAgeMs;
  if (!stale && !mismatch) return { ok: true, skipped: 'fresh' };
  return refreshSeoAnalyzer(mismatch ? `${reason}: ${state.articleTotal}→${count} مقاله` : `${reason}: گزارش کهنه`);
}

/* ---------------- تحلیل‌گر سئوی دیاکو ----------------
 * همان چرخهٔ اتریش‌نشین برای مقاله‌ها و دسته‌های وبلاگ دیاکو: شمار صفحه‌های
 * وبلاگ با گزارش مقایسه می‌شود و در صورت تفاوت یا کهنگی، خزنده خودکار اجرا
 * می‌شود. خزنده از سایت زنده می‌خواند و گزارش را در بستهٔ دیاکو می‌نویسد. */
function diaBlogPageCount() {
  try {
    const map = JSON.parse(fs.readFileSync(path.join(__dirname, DOMAIN_DIRS.dia, 'dia-blog-url-map.json'), 'utf8'));
    const posts = Object.keys(map.posts || {}).length;
    const categories = Object.keys(map.categories || {}).length;
    const index = fs.existsSync(path.join(__dirname, DOMAIN_DIRS.dia, 'dia-site', 'blog', 'index.html')) ? 1 : 0;
    return posts + categories + index;
  } catch {
    return 0;
  }
}

function diaSeoReportState() {
  try {
    const report = JSON.parse(fs.readFileSync(DIA_SEO_ANALYZER_FILE, 'utf8'));
    return {
      age: Date.now() - Date.parse(report.generatedAt || 0),
      total: report.total || 0,
      articleTotal: report.articleTotal || 0,
      categoryTotal: report.categoryTotal || 0,
      averageScore: report.averageScore,
    };
  } catch {
    return { age: Infinity, total: 0, articleTotal: 0, categoryTotal: 0, averageScore: null };
  }
}

function refreshDiaSeoAnalyzer(reason) {
  if (diaSeoRefreshRunning) return Promise.resolve({ ok: false, skipped: 'running' });
  if (memoryBusy()) {
    console.warn('[seo-dia] analyzer refresh skipped: memory high');
    return Promise.resolve({ ok: false, error: 'memory_busy' });
  }
  if (!fs.existsSync(DIA_SEO_ANALYZER_SCRIPT)) {
    console.error('[seo-dia] analyzer script missing:', DIA_SEO_ANALYZER_SCRIPT);
    return Promise.resolve({ ok: false, skipped: 'missing_script' });
  }
  diaSeoRefreshRunning = true;
  console.log(`[seo-dia] analyzer refresh started (${reason})`);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--max-old-space-size=160', DIA_SEO_ANALYZER_SCRIPT, __dirname], { cwd: __dirname, env: process.env });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', (error) => {
      diaSeoRefreshRunning = false;
      console.error('[seo-dia] analyzer refresh error:', error.message);
      resolve({ ok: false, error: error.message });
    });
    child.on('close', (code) => {
      diaSeoRefreshRunning = false;
      const tail = output.trim().split('\n').slice(-6).join('\n');
      if (code === 0) console.log(`[seo-dia] analyzer refreshed (${reason})\n${tail}`);
      else console.error(`[seo-dia] analyzer refresh failed (${reason}, code ${code})\n${tail}`);
      resolve({ ok: code === 0, code });
    });
  });
}

async function maybeRefreshDiaSeoAnalyzer(reason, maxAgeMs = 24 * 60 * 60 * 1000) {
  if (!SEO_AUTO_REFRESH) return { ok: true, skipped: 'auto_disabled' };
  const state = diaSeoReportState();
  const count = diaBlogPageCount();
  const mismatch = state.total > 0 && count > 0 && state.total !== count;
  const stale = !Number.isFinite(state.age) || state.age > maxAgeMs;
  if (!stale && !mismatch) return { ok: true, skipped: 'fresh' };
  return refreshDiaSeoAnalyzer(mismatch ? `${reason}: ${state.total}→${count} صفحه` : `${reason}: گزارش کهنه`);
}

/* خزندهٔ اتریش‌نشین عمداً دیرتر (۵ دقیقه بعد از بوت) اجرا می‌شود تا با خزندهٔ
   دیاکو که ۹۵ ثانیه بعد شروع می‌شود هم‌زمان نباشد؛ دو خزندهٔ سنگینِ هم‌زمان
   حافظهٔ سرویس را پر می‌کرد و سرور با OOM کشته می‌شد. */
setTimeout(() => {
  const state = seoReportState();
  const hours = Number.isFinite(state.age) ? Math.round(state.age / 3_600_000) : '—';
  console.log(`[seo] nightly check: ${state.total} صفحه در گزارش، ${hours} ساعت پیش، ${seoArticleCount()} مقاله در بسته`);
  maybeRefreshSeoAnalyzer('startup').catch((error) => console.error('[seo] startup refresh failed:', error.message));
}, 5 * 60 * 1000).unref();
setInterval(() => {
  maybeRefreshSeoAnalyzer('timer').catch((error) => console.error('[seo] scheduled refresh failed:', error.message));
}, 30 * 60 * 1000).unref();
/* پایش خودکار روزانهٔ canonical و وضعیت ایندکس همهٔ مقاله‌ها. */
scheduleSeoMonitor();

/* چرخهٔ خودکار تحلیل‌گر دیاکو: تازه‌سازی هنگام بوت و سپس هر ۳۰ دقیقه؛
   خبر و مقالهٔ تازهٔ وبلاگ بدون کار دستی وارد جدول می‌شود. */
setTimeout(() => {
  const state = diaSeoReportState();
  const hours = Number.isFinite(state.age) ? Math.round(state.age / 3_600_000) : '—';
  console.log(`[seo-dia] nightly check: ${state.total} صفحه در گزارش، ${hours} ساعت پیش، ${diaBlogPageCount()} صفحه در بسته`);
  maybeRefreshDiaSeoAnalyzer('startup').catch((error) => console.error('[seo-dia] startup refresh failed:', error.message));
}, 95 * 1000).unref();
setInterval(() => {
  maybeRefreshDiaSeoAnalyzer('timer').catch((error) => console.error('[seo-dia] scheduled refresh failed:', error.message));
}, 30 * 60 * 1000).unref();

/* بررسی شبانهٔ مشخص تحلیل‌گر دیاکو: هر شب ساعت ۰۳:۰۰ به وقت تهران، مستقل از
   بررسی هر ۳۰ دقیقه؛ زمان اجرا در لاگ سرور ثبت می‌شود. */
function diaNightlyDelayMs(hour = 3) {
  const offset = 3.5 * 60 * 60 * 1000;
  const now = Date.now() + offset;
  const t = new Date(now);
  const target = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), hour, 0, 0);
  let diff = target - now;
  if (diff <= 0) diff += 24 * 60 * 60 * 1000;
  return diff;
}
function diaTehranStamp() {
  return new Date(Date.now() + 3.5 * 60 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ');
}
function scheduleDiaNightlyCheck() {
  if (!SEO_AUTO_REFRESH) return;
  const wait = diaNightlyDelayMs(3);
  console.log(`[seo-dia] nightly 03:00 check scheduled (Tehran ${diaTehranStamp()}, next run in ${Math.round(wait / 60000)} min)`);
  setTimeout(async () => {
    scheduleDiaNightlyCheck();
    const before = diaSeoReportState();
    const hours = Number.isFinite(before.age) ? Math.round(before.age / 3_600_000) : '—';
    console.log(`[seo-dia] nightly 03:00 check running (Tehran ${diaTehranStamp()}): ${before.total} صفحه در گزارش، ${hours} ساعت پیش، ${diaBlogPageCount()} صفحه در بسته`);
    try {
      const result = await refreshDiaSeoAnalyzer('nightly 03:00');
      const after = diaSeoReportState();
      console.log(`[seo-dia] nightly 03:00 finished (Tehran ${diaTehranStamp()}): ${result.ok ? 'ok' : 'failed'} — ${after.total} صفحه، میانگین ${after.averageScore}`);
    } catch (error) {
      console.error('[seo-dia] nightly 03:00 failed:', error.message);
    }
  }, wait).unref();
}
scheduleDiaNightlyCheck();

const PORT = Number(process.env.PORT || 3000);
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Otrish assessment server on :${PORT} (${db.dialect}${ADMIN_PASSWORD ? '' : ' — ADMIN_PASSWORD missing!'})`);
  console.log(`[diaco] cache ready: ${DIA_BLOG_PRELOADED} blog pages in memory, ${DIA_SPA_WARMED} SPA paths warmed`);
  /* نقشهٔ سایت بلافاصله بعد از بالا آمدن ساخته می‌شود تا اولین درخواست گوگل
     روی ساخت کند (خبرهای تازه) معطل نماند. */
  setTimeout(() => { startMainSitemapBuild(); }, 1500).unref();
  /* صفحهٔ اخبار هم گرم می‌شود تا اولین بازدید منتظر سامانهٔ خبری نماند. */
  setTimeout(() => { startNewsListBuild(); }, 12000).unref();
  setTimeout(() => { bootPanelHealth(); }, 4000).unref();
  /* ربات تلگرام: ثبت وبهوک و منوی دستورها (فقط وقتی توکن تنظیم شده باشد). */
  setTimeout(() => { initTelegramBot().catch((error) => console.warn('[telegram] init failed:', error && error.message)); }, 3000).unref();
  /* بررسی هفتگی پرونده‌های پذیرش: یک دقیقه بعد از بالا آمدن و سپس هر ۶ ساعت
     (فقط وقتی ۷ روز از اجرای قبلی گذشته باشد). */
  setTimeout(() => {
    runAdmissionWeeklyCheck().then((r) => {
      if (r && r.checked) console.log(`[admission] weekly check: ${r.checked} پرونده`);
    }).catch((error) => console.error('[admission] weekly check failed:', error.message));
  }, 60000).unref();
  setInterval(() => {
    runAdmissionWeeklyCheck().catch((error) => console.error('[admission] weekly check failed:', error.message));
  }, 6 * 3600 * 1000).unref();
  /* نسخهٔ آمادهٔ خبر را همان اول می‌سازیم تا اولین بازدیدکننده (و خزندهٔ
     PageSpeed) پاسخ کند را از حافظه بگیرد. */
  setTimeout(() => { warmNewsApiMemo(); }, 5000).unref();
});

/* ---------------- محافظ حافظه ----------------
   سرویس روی طرح ۰٫۴ گیگابایتی اجرا می‌شود و کش‌های HTML می‌توانستند در
   بازدید خزنده‌ها تا صدها مگابایت رشد کنند. سقف همهٔ کش‌ها کوتاه شده و
   اگر RSS از آستانهٔ نرم بگذرد، کش‌های کمکی خالی و در صورت وجود
   --expose-gc زباله‌روب اجرا می‌شود؛ کارهای سنگین هم در فشار حافظه
   رد می‌شوند تا سرور زنده بماند. */
const MEMORY_SOFT_LIMIT_MB = Math.max(220, Number(process.env.MEMORY_SOFT_LIMIT_MB || 285));
const MEMORY_HARD_LIMIT_MB = Math.max(MEMORY_SOFT_LIMIT_MB + 15, Number(process.env.MEMORY_HARD_LIMIT_MB || 320));
function processMemorySnapshot(usage = process.memoryUsage()) {
  return {
    rssMB: Math.round(usage.rss / 1048576),
    heapUsedMB: Math.round(usage.heapUsed / 1048576),
    heapTotalMB: Math.round(usage.heapTotal / 1048576),
    externalMB: Math.round(usage.external / 1048576)
  };
}
function memoryBusy(limitMb = MEMORY_SOFT_LIMIT_MB) {
  return process.memoryUsage().rss > limitMb * 1048576;
}
function gcNow() {
  if (typeof global.gc !== 'function') return false;
  try { global.gc(); return true; } catch { return false; }
}
function cacheStatsSnapshot() {
  const page = getPageCacheStats();
  return {
    pageEntries: page.entries,
    pageBytes: page.bytes,
    relatedAll: RELATED_ALL_CACHE.size,
    greeceShell: GREECE_SHELL_CACHE.size,
    diaHtml: DIA_HTML_CACHE.size,
    newsArticles: NEWS_ARTICLE_CACHE.size,
    newsProxy: NEWS_PROXY_CACHE.size,
    newsApiMemo: NEWS_API_MEMO.size,
    tagPages: tagPageCache.size,
    prerender: PRERENDER_CACHE.size,
    articleData: ARTICLE_DATA_CACHE.size,
    cssText: CSS_TEXT_CACHE.size
  };
}
function trimRuntimeCaches(aggressive = false) {
  RELATED_ALL_CACHE.clear();
  tagPageCache.clear();
  PRERENDER_CACHE.clear();
  NEWS_ARTICLE_CACHE.clear();
  NEWS_PROXY_CACHE.clear();
  NEWS_API_MEMO.clear();
  GREECE_SHELL_CACHE.clear();
  ARTICLE_DATA_CACHE.clear();
  CSS_TEXT_CACHE.clear();
  if (aggressive) {
    purgePageCache();
    DIA_HTML_CACHE.clear();
  }
}
let lastMemoryMaintenanceAt = 0;
setInterval(() => {
  const mem = process.memoryUsage();
  const snap = processMemorySnapshot(mem);
  const caches = cacheStatsSnapshot();
  console.log(`[mem] rss=${snap.rssMB}MB heap=${snap.heapUsedMB}/${snap.heapTotalMB}MB external=${snap.externalMB}MB page=${caches.pageEntries}/${Math.round(caches.pageBytes / 1024)}KB news=${caches.newsArticles} tag=${caches.tagPages} pre=${caches.prerender} dia=${caches.diaHtml} related=${caches.relatedAll} greece=${caches.greeceShell}`);
  if (snap.rssMB >= MEMORY_SOFT_LIMIT_MB && Date.now() - lastMemoryMaintenanceAt >= 60 * 1000) {
    lastMemoryMaintenanceAt = Date.now();
    const aggressive = snap.rssMB >= MEMORY_HARD_LIMIT_MB;
    trimRuntimeCaches(aggressive);
    const gcRan = gcNow();
    const after = processMemorySnapshot();
    console.log(`[mem] maintenance (${aggressive ? 'aggressive' : 'soft'}, gc=${gcRan ? 'yes' : 'no'}): rss ${snap.rssMB}→${after.rssMB}MB heap ${snap.heapUsedMB}→${after.heapUsedMB}MB`);
  }
}, 60 * 1000).unref();

/* همگام‌سازی خودکار آرشیو خبر: چند ثانیه بعد از بالا آمدن سرور و سپس هر
   ۱۰ دقیقه. خطاها فقط لاگ می‌شوند و سایت را متوقف نمی‌کنند. */
setTimeout(() => {
  syncNewsFromApi({ pages: 5 })
    .then((result) => {
      if (result.added) console.log(`[news] ${result.added} خبر تازه به آرشیو اضافه شد`);
    })
    .catch((error) => console.error('[news] sync failed:', error && error.message));
}, 8000).unref();
setInterval(() => {
  syncNewsFromApi({ pages: 5 }).catch((error) => console.error('[news] sync failed:', error && error.message));
}, 10 * 60 * 1000).unref();

/* پروکسی چابکان اتصال‌ها را دوباره استفاده می‌کند؛ نگه‌داشتن اتصال بیشتر از
   سمت Node از بستن و بازکردن مکرر TCP در مسیر پراکسی جلوگیری می‌کند. */
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 30000;
