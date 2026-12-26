/**
 * بلوک «برچسب‌های موضوعی» برای پایان هر صفحهٔ سایت اتریش‌نشین.
 *
 * هر صفحه ۲۰ برچسب می‌گیرد که به صفحهٔ واقعی همان برچسب (/tag/<برچسب>) پیوند
 * دارد. فقط برچسب‌هایی انتخاب می‌شوند که در tag-index.json هستند، یعنی دست‌کم
 * یک مقاله دارند؛ پس هیچ پیوندی به ۴۰۴ نمی‌رود.
 *
 * انتخاب: برچسب‌های خودِ صفحه (مقاله/خبر) ← سبد موضوعی همان مسیر ← برچسب‌های
 * عمومی سایت. حداکثر ۲۰ عنوان، بدون تکرار.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ---------------- فهرست برچسب‌های واقعی ---------------- */
const KNOWN = new Map();
const BY_SLUG = new Map();
const BY_CATEGORY = new Map();
try {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'tag-index.json'), 'utf8'));
  for (const row of raw.tags || []) {
    const tag = String(row.tag || '').trim();
    if (tag) KNOWN.set(tag, Number(row.count) || 1);
  }
  for (const [slug, value] of Object.entries(raw.bySlug || {})) {
    BY_SLUG.set(slug, value);
  }
  for (const [cat, list] of Object.entries(raw.byCategory || {})) {
    BY_CATEGORY.set(cat, list);
  }
} catch (error) {
  console.warn('[page-tags] tag-index.json not found:', error.message);
}

const CATEGORY_BUCKET = {
  'life-austria': 'living',
  'work-rwr': 'work',
  study: 'study',
  'family-benefits': 'family',
  financial: 'financial',
  'startup-business': 'startup',
  'language-guide': 'living',
  other: 'news'
};

function slugKey(value) {
  return String(value || '').replace(/\u200c/g, '').trim().toLowerCase();
}

/* برچسب‌های خودِ مقاله از روی نامک، به‌همراه سبد موضوعی دستهٔ آن. */
function articleInfo(pathname) {
  const match = /^\/article\/([^/]+)\/?$/i.exec(String(pathname || ''));
  if (!match) return null;
  let slug = match[1];
  try { slug = decodeURIComponent(slug); } catch (error) { /* خام */ }
  const row = BY_SLUG.get(slugKey(slug));
  if (!row) return null;
  return { tags: row.tags || [], bucket: CATEGORY_BUCKET[row.category] || 'news', category: row.category || '' };
}

const TAG_LIMIT = 20;

/* برچسب‌های خواسته‌شدهٔ کارفرما؛ مبنای اصلی انتخاب. */
let CURATED = { groups: {} };
try {
  CURATED = JSON.parse(fs.readFileSync(path.join(__dirname, 'tag-curated.json'), 'utf8'));
} catch (error) {
  console.warn('[page-tags] tag-curated.json missing:', error.message);
}
const G = CURATED.groups || {};
const pool = (...keys) => keys.flatMap((key) => G[key] || []);

/* برچسب‌های عمومی؛ همه در فهرست بالا هستند و صفحه دارند. */
const GLOBAL_TAGS = (pool('base').length ? pool('base') : [
  'اتریش', 'مهاجرت به اتریش', 'وین', 'زندگی در اتریش', 'اقامت اتریش',
  'کار در اتریش', 'تحصیل در اتریش', 'مسکن در اتریش', 'بیمه در اتریش', 'هزینه زندگی',
  'مالیات اتریش', 'بازار کار اتریش', 'ایرانیان در اتریش', 'زبان آلمانی', 'ویزا و سفارت',
  'کارت RWR', 'حمایت خانواده', 'قانون و حقوق', 'سلامت و درمان', 'کودک و مدرسه'
]).filter(Boolean);

/* سبد موضوعی هر گروه از مسیرها. */
const BUCKETS = {
  /* صفحهٔ اصلی: ترکیب کلی موضوع‌های سایت. */
  home: GLOBAL_TAGS,
  arrival: [
    'ثبت آدرس Meldezettel', 'Meldezettel', 'بانکداری اتریش', 'حساب بانکی اتریش',
    'بیمه در اتریش', 'بیمه سلامت ÖGK', 'شناسه دیجیتال ID Austria', 'ID Austria',
    'اجاره و مسکن', 'اجاره خانه در اتریش ۲۰۲۶', 'اینترنت و تلفن', 'حمل و نقل عمومی',
    'حمل و نقل عمومی وین', 'زندگی در اتریش', 'اتریش', 'وین', 'قانون و حقوق',
    'کار در اتریش', 'زبان آلمانی', 'هزینه زندگی'
  ],
  immigration: [
    'اقامت اتریش', 'ویزا و سفارت', 'کارت RWR', 'اقامت دائم', 'اقامت دائم اتریش',
    'مسیر شهروندی', 'شهروندی اتریش', 'تابعیت اتریش', 'کارت آبی اروپا', 'مشاغل کمبود',
    'Mangelberufe 2026', 'حمایت خانواده', 'الحاق خانواده اتریش', 'ویزای همراه اتریش',
    'اقامت تمکن مالی اتریش ۲۰۲۶', 'کار در اتریش', 'مهاجرت به اتریش', 'قانون و حقوق',
    'دلایل ریجکتی ویزای اتریش ۲۰۲۶', 'اتریش'
  ],
  study: [
    'تحصیل در اتریش', 'زندگی دانشجویی', 'معافیت شهریه دانشگاه اتریش', 'TU Wien',
    'تبدیل ویزای تحصیلی به کاری اتریش', 'زبان آلمانی', 'کلاس زبان آلمانی VHS وین',
    'آموزش و مهارت', 'آموزش حرفه‌ای', 'ویزا و سفارت', 'اقامت اتریش', 'مهاجرت به اتریش',
    'وین', 'گراتس', 'زندگی در اتریش', 'اتریش', 'امور مالی و تمکن', 'قانون و حقوق',
    'ایرانیان در اتریش', 'هزینه زندگی'
  ],
  work: [
    'کار در اتریش', 'حقوق و کار', 'بازار کار اتریش', 'بازار کار اتریش ۲۰۲۶',
    'مشاغل کمبود', 'Mangelberufe 2026', 'کارت RWR', 'کارت RWR مشاغل کمبود', 'AMS',
    'بیمه بیکاری', 'بیمه بیکاری AMS', 'مالیات اتریش', 'مالیات و اظهارنامه',
    'حقوق ۱۳ و ۱۴ اتریش', 'قوانین کار اتریش ۲۰۲۶', 'اخراج از کار اتریش',
    'استعفا در اتریش', 'کارآفرینی', 'زبان آلمانی', 'اتریش'
  ],
  family: [
    'حمایت خانواده', 'مزایای کودک', 'Familienbeihilfe اتریش ۲۰۲۶', 'Familienbonus Plus',
    'کودک در اتریش', 'کودک و مدرسه', 'الحاق خانواده اتریش', 'ویزای همراه اتریش',
    'مزایای مالیاتی خانواده اتریش', 'کلاس فارسی کودکان وین', 'بیمه در اتریش',
    'کودک در اتریش', 'زندگی در اتریش', 'اتریش', 'وین', 'اقامت اتریش', 'قانون و حقوق',
    'سلامت و درمان', 'هزینه زندگی', 'کار در اتریش'
  ],
  financial: [
    'امور مالی و تمکن', 'اقامت تمکن مالی اتریش ۲۰۲۶', 'وام و اعتبار', 'بانکداری اتریش',
    'حساب بانکی اتریش', 'مالیات اتریش', 'مالیات و اظهارنامه', 'هزینه زندگی',
    'کار در اتریش', 'بیمه در اتریش', 'اتریش', 'وین', 'قانون و حقوق',
    'زندگی در اتریش', 'خرید و هزینه', 'مسکن در اتریش', 'مهاجرت به اتریش',
    'ایرانیان در اتریش', 'بازار کار اتریش', 'امور مالی و تمکن'
  ],
  startup: [
    'ثبت شرکت و استارتاپ', 'کسب‌وکار در اتریش', 'کارآفرینی', 'استارتاپ اتریش',
    'خوداشتغالی در اتریش', 'Kleinunternehmer', 'Gewerbe', 'Neue Selbständige',
    'مالیات کار آزاد', 'فاکتور و حسابداری', 'حقوق و کار', 'مالیات اتریش',
    'قانون و حقوق', 'اتریش', 'وین', 'زندگی در اتریش', 'مهاجرت به اتریش',
    'ایرانیان در اتریش', 'کار در اتریش', 'بازار کار اتریش'
  ],
  living: [
    'زندگی در اتریش', 'مسکن در اتریش', 'اجاره و مسکن', 'هزینه زندگی', 'خرید و هزینه',
    'حمل و نقل عمومی', 'فرهنگ اتریش', 'غذا و رستوران', 'ورزش در اتریش', 'تاریخ اتریش',
    'تعطیلات رسمی اتریش ۲۰۲۶', 'انرژی و قبوض', 'اینترنت و تلفن', 'سلامت و درمان',
    'کودک و مدرسه', 'زبان آلمانی', 'وین', 'اتریش', 'ایرانیان در اتریش', 'قانون و حقوق'
  ],
  services: [
    'سلامت و درمان', 'بیمه در اتریش', 'بیمه سلامت ÖGK', 'کادر درمان', 'بیمه SVS',
    'وین', 'اتریش', 'ایرانیان در اتریش', 'قانون و حقوق', 'زندگی در اتریش',
    'مهاجرت به اتریش', 'بازار کار اتریش', 'مالیات اتریش', 'کار در اتریش',
    'زبان آلمانی', 'هزینه زندگی', 'کودک و مدرسه', 'سلامت و درمان', 'حمایت خانواده',
    'اقامت اتریش'
  ],
  tools: [
    'مالیات اتریش', 'مالیات و اظهارنامه', 'حقوق و کار', 'بیمه در اتریش',
    'هزینه زندگی', 'مسکن در اتریش', 'وام و اعتبار', 'کار در اتریش',
    'اقامت تمکن مالی اتریش ۲۰۲۶', 'امور مالی و تمکن', 'اتریش', 'وین',
    'زندگی در اتریش', 'مهاجرت به اتریش', 'اقامت اتریش', 'قانون و حقوق',
    'بازار کار اتریش', 'حمایت خانواده', 'کودک و مدرسه', 'زبان آلمانی'
  ],
  news: [
    'اتریش', 'سیاست اتریش', 'قانون و حقوق', 'مهاجرت به اتریش', 'اقامت اتریش',
    'کار در اتریش', 'وین', 'زندگی در اتریش', 'بازار کار اتریش', 'مسکن در اتریش',
    'بیمه در اتریش', 'مالیات اتریش', 'زبان آلمانی', 'حمایت خانواده',
    'سلامت و درمان', 'تحصیل در اتریش', 'هزینه زندگی', 'ایرانیان در اتریش',
    'ویزا و سفارت', 'کودک و مدرسه'
  ]
};

/* سبدهای موضوعی از فهرست خواسته‌شدهٔ کارفرما؛ جای سبدهای قبلی را می‌گیرند. */
Object.assign(BUCKETS, {
  home: pool('base', 'immigration', 'life', 'news'),
  arrival: pool('life', 'immigration', 'base'),
  immigration: pool('immigration', 'base'),
  study: pool('study', 'base'),
  work: pool('work', 'base'),
  family: pool('life', 'base'),
  financial: pool('life', 'work', 'base'),
  startup: pool('work', 'base'),
  living: pool('life', 'base', 'tourism'),
  services: pool('life', 'base'),
  tools: pool('work', 'life', 'base'),
  news: pool('news', 'base')
});

/* نگاشت پیشوند مسیر به سبد. */
const PATH_RULES = [
  [/^\/(?:arrival|after-arrival|first-days|روزهای-اول)/i, 'arrival'],
  [/^\/(?:immigration|settlement|austria|residence|visa|service-pages|europe-iran|about-immigration)/i, 'immigration'],
  [/^\/(?:study|study-in-austria|universit|admission)/i, 'study'],
  [/^\/(?:work|jobs|rwr|arbeit|blue-card)/i, 'work'],
  [/^\/(?:family|kita|kindergeld|children)/i, 'family'],
  [/^\/(?:financial|bank|money|tax|transfer|money-transfer)/i, 'financial'],
  [/^\/(?:startup|business|company|self-employed)/i, 'startup'],
  [/^\/(?:guide|life|living|housing|transport|health|language)/i, 'living'],
  [/^\/(?:doctors|doctor|lawyer|lawyers|needs|assessment|consult)/i, 'services'],
  [/^\/(?:tools|calculator|calculators|immigration-tools|immigration-tools)/i, 'tools'],
  [/^\/(?:news|articles|article|podcasts|tag|blog|magazine)/i, 'news']
];

function bucketFor(pathname) {
  const p = String(pathname || '/');
  if (p === '/' || p === '/index.html') return 'home';
  for (const [re, name] of PATH_RULES) {
    if (re.test(p)) return name;
  }
  return 'living';
}

function clean(list, limit = TAG_LIMIT) {
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    const tag = String(raw || '').trim();
    if (!tag) continue;
    const key = tag.replace(/\u200c/g, ' ').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= limit) break;
  }
  return out;
}

export function tagsForPage(pathname, ownTags = []) {
  const info = articleInfo(pathname);
  const bucket = info
    ? (BUCKETS[info.bucket] || GLOBAL_TAGS)
    : (BUCKETS[bucketFor(pathname)] || GLOBAL_TAGS);
  const own = info ? info.tags : (ownTags || []);
  const categoryTags = info && info.category ? (BY_CATEGORY.get(info.category) || []) : [];
  return clean([...(own || []), ...categoryTags, ...bucket, ...GLOBAL_TAGS]);
}

/* استایل در <head> می‌رود تا HTML معتبر بماند؛ در موبایل پایین بلوک فضای
   خالی می‌گیرد تا دکمه‌های شناور روی برچسب‌ها نیفتند. */
const BLOCK_CSS = [
  '#otr-page-tags{margin:38px auto 0;max-width:1100px;padding:18px 16px 24px;border-top:1px solid #e3ebed;background:#f7fafb}',
  '#otr-page-tags h2{margin:0 0 12px;font-size:15px;font-weight:800;color:#0e5568}',
  '#otr-page-tags ul{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}',
  '#otr-page-tags li{margin:0}',
  '#otr-page-tags a{display:inline-block;padding:7px 12px;border-radius:999px;background:#fff;border:1px solid #cfdfe3;color:#0e5568;font-size:13px;line-height:1;text-decoration:none}',
  '#otr-page-tags a:hover,#otr-page-tags a:focus{background:#0e5568;border-color:#0e5568;color:#fff}',
  '@media (max-width:640px){#otr-page-tags{padding-bottom:112px}}'
].join('');

function escAttr(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function pageTagBlock(tags) {
  if (!tags || !tags.length) return '';
  const items = tags.map((tag) =>
    '<li><a href="/tag/' + escAttr(encodeURIComponent(tag)) + '" rel="tag">' + escAttr(tag) + '</a></li>'
  ).join('');
  return '<style>' + BLOCK_CSS + '</style>';
}

/* بدنهٔ بلوک، جدا از استایل. */
function pageTagNav(tags) {
  if (!tags || !tags.length) return '';
  const items = tags.map((tag) =>
    '<li><a href="/tag/' + escAttr(encodeURIComponent(tag)) + '" rel="tag">' + escAttr(tag) + '</a></li>'
  ).join('');
  return '<nav id="otr-page-tags" aria-label="برچسب‌های موضوعی این صفحه">' +
    '<h2>برچسب‌های موضوعی این صفحه</h2>' +
    '<ul>' + items + '</ul>' +
    '<p style="margin:14px 0 0"><a style="color:#0e5568;font-size:13px;font-weight:700;text-decoration:none" href="/tag">همهٔ برچسب‌ها ←</a></p></nav>';
}

/* صفحه‌هایی که نباید برچسب بگیرند. */
function skipPath(pathname) {
  const p = String(pathname || '');
  return p.startsWith('/assets/') || p === '/tag' || p.startsWith('/tag/') || p.startsWith('/panel') ||
    p.startsWith('/workspace') || p === '/404.html' || p.endsWith('404.html') ||
    p.startsWith('/admin') || p === '/data/404-log.ndjson';
}

/* خواستهٔ کارفرما (۲۲ آذر ۱۴۰۵): بلوک برچسب‌ها زیر فوتر دیده می‌شد و باید
   برداشته شود. برای برگرداندن، مقدار زیر را false کن. */
const PAGE_TAGS_DISABLED = true;

export function injectPageTags(html, pathname, ownTags = []) {
  if (PAGE_TAGS_DISABLED) return html;
  if (!html || !KNOWN.size) return html;
  if (skipPath(pathname)) return html;
  if (html.includes('id="otr-page-tags"')) return html;
  const idx = html.lastIndexOf('</body>');
  if (idx === -1) return html;
  const tags = tagsForPage(pathname, ownTags);
  if (tags.length < 5) return html;
  let out = html.slice(0, idx) + pageTagNav(tags) + html.slice(idx);
  const head = out.indexOf('</head>');
  if (head !== -1) out = out.slice(0, head) + pageTagBlock(tags) + out.slice(head);
  return out;
}

export const PAGE_TAG_COUNT = TAG_LIMIT;
