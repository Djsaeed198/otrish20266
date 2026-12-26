'use strict';
/* کش لبهٔ سبک برای سرویس‌های Node (بدون نیاز به LiteSpeed):
   - هدرهای کش سازگار با LiteSpeed LSCache برای زمانی که سرور به LiteSpeed منتقل شد
   - کش صفحه در حافظه برای پاسخ‌های HTML بی‌نام (کاهش زمان پاسخ)
   - فشرده‌سازی gzip برای متن‌ها و اسکریپت‌ها */
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');

const HTML_TYPES = /text\/html|text\/plain|text\/css|application\/javascript|application\/json|application\/xml|text\/xml|image\/svg\+xml|text\/javascript/i;

/* TTL کوتاه تا بعد از هر انتشار صفحه‌ها کهنه نمانند؛ در همین یک دقیقه هم
   درخواست‌های تکراری از کش لبه/صفحه پاسخ می‌گیرند، نه از هاست. */
function ttlFor(pathname) {
  if (pathname === '/robots.txt' || pathname === '/llms.txt' || pathname === '/llms-full.txt') return 3600;
  if (pathname === '/sitemap.xml' || pathname === '/sitemap' || pathname === '/sitemap-news.xml' || pathname === '/news-sitemap.xml') return 1800;
  if (pathname.startsWith('/article/')) return 60;
  if (pathname === '/articles' || pathname === '/اخبار-و-مقالات') return 60;
  if (pathname === '/' || pathname === '') return 60;
  return 60;
}

function tagFor(pathname) {
  if (pathname.startsWith('/article/')) return 'article';
  if (pathname === '/articles' || pathname === '/اخبار-و-مقالات') return 'archive';
  if (pathname === '/sitemap.xml') return 'sitemap';
  return 'page';
}

function skipPath(pathname) {
  return /^\/(api|admin|seo-analyzer|assessment|workspace|assets|fonts|track|contact)\b/.test(pathname)
    || pathname === '/favicon.ico';
}

function lscache() {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    /* فایل‌های ثابت: نام نسخه‌دار (هش یا ?v=) یک سال، بقیه یک روز در کش لبه بمانند
       تا هر بازدید فایل‌ها را از سرور Node و با تأخیر بالا نگیرد. */
    if (req.path.startsWith('/assets/')) {
      const versioned = /[-.][A-Za-z0-9_-]{8,}\.(?:js|css|webp|png|jpe?g|svg|woff2?|avif)$/i.test(req.path) || req.url.includes('?v=');
      const ttl = versioned ? 31536000 : 86400;
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('X-LiteSpeed-Cache-Control', 'public,max-age=' + ttl + ',s-maxage=' + ttl);
      return next();
    }
    if (skipPath(req.path)) {
      res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
      return next();
    }
    const ttl = ttlFor(req.path);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('X-LiteSpeed-Cache-Control', 'public,max-age=' + ttl + ',s-maxage=' + ttl);
    res.setHeader('X-LiteSpeed-Cache-Tag', tagFor(req.path));
    /* HTML در مرورگر هم فقط یک دقیقه می‌ماند و بعد با ETag اعتبارسنجی می‌شود؛
       نسخهٔ کهنه هم (بدون stale-while-revalidate) سرو نمی‌شود. */
    /* فقط پاسخ HTML یک‌دقیقه‌ای می‌شود. فایل ثابت (CSS، JS، فونت، تصویر) هدر
       خود را از لایهٔ استاتیک می‌گیرد؛ پیش‌تر اینجا max-age=60 روی آن‌ها
       می‌نشست، لایهٔ استاتیک هدر خودش را نمی‌گذاشت و کش یک‌ساله باطل می‌شد. */
    if (!req.headers.cookie && /text\/html/i.test(String(req.headers.accept || ''))) {
      res.setHeader('Cache-Control', 'public, max-age=' + ttl + ', must-revalidate, s-maxage=' + ttl);
    }
    next();
  };
}

/* ---------------- کش صفحهٔ خودکار در حافظه ----------------
   این لایه باید پیش از gzipCompress ثبت شود تا پاسخِ نهاییِ فشرده‌شده (br/gzip)
   را با همان هدرها ذخیره کند. در برخورد، بدون اجرای مسیر و بدون فشرده‌سازی
   دوباره از حافظه سرو می‌شود. کلید شامل دامنه، نشانی (بدون پارامترهای تبلیغاتی)
   و نوع فشرده‌سازی است تا هر مرورگر نسخهٔ سازگار خودش را بگیرد. */
const CACHEABLE_TYPE = /^(?:text\/html|text\/plain|application\/xml|text\/xml|application\/xhtml\+xml|application\/rss\+xml)\b/i;
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'date', 'content-length', 'set-cookie', 'x-page-cache']);
let activePageStore = null;

function cacheTtlMs(pathname, base) {
  if (pathname === '/robots.txt' || pathname === '/llms.txt' || pathname === '/llms-full.txt') return Math.max(base, 3600000);
  if (pathname === '/sitemap.xml' || pathname === '/sitemap' || pathname === '/sitemap-news.xml' || pathname === '/news-sitemap.xml') return Math.max(base, 1800000);
  if (pathname === '/news' || pathname.startsWith('/news/') || pathname.startsWith('/api/news')) return Math.min(base, 60000);
  if (pathname === '/' || pathname === '/articles' || pathname === '/اخبار-و-مقالات') return Math.min(base, 300000);
  return base;
}

function sensitiveCookie(header) {
  return /(?:^|;\s*)(?:asa_admin|admin|session|auth|token|workspace)(?:=|;|$)/i.test(String(header || ''));
}

function pageCacheSkip(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return true;
  if (req.headers.authorization) return true;
  if (sensitiveCookie(req.headers.cookie)) return true;
  if (req.headers.range) return true;
  const p = String(req.path || '/');
  if (/^\/(?:api|admin|seo-analyzer|assessment|workspace|track|contact|dashboard)(?:\/|$|[-.])/.test(p)) return true;
  if (/^\/(?:assets|blog-assets|fonts|data)\//.test(p)) return true;
  if (p === '/favicon.ico') return true;
  if (/\.(?:js|mjs|css|map|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|otf|avif|mp4|webm|pdf|zip|gz|br|json|ndjson|webmanifest)$/i.test(p)) return true;
  return false;
}

const TRACKING_PARAM = /^(?:utm_.*|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|ref)$/i;
function normalizedUrl(req) {
  const raw = String(req.originalUrl || req.url || '/');
  const qi = raw.indexOf('?');
  const pathname = qi === -1 ? raw : raw.slice(0, qi);
  let query = '';
  if (qi !== -1) {
    const params = [];
    for (const pair of raw.slice(qi + 1).split('&')) {
      if (!pair) continue;
      let key = pair.split('=')[0] || '';
      try { key = decodeURIComponent(key); } catch { /* خام */ }
      if (TRACKING_PARAM.test(key)) continue;
      params.push(pair);
    }
    if (params.length) query = '?' + params.sort().join('&');
  }
  return { pathname: pathname || '/', url: (pathname || '/') + query };
}

function acceptedEncodings(req) {
  const ae = String(req.headers['accept-encoding'] || '').toLowerCase();
  const out = [];
  if (/\bbr\b/.test(ae)) out.push('br');
  if (/\bgzip\b/.test(ae)) out.push('gzip');
  out.push('identity');
  return out;
}

function snapshotHeaders(res) {
  const headers = {};
  for (const [name, value] of Object.entries(res.getHeaders())) {
    if (value === undefined || value === null) continue;
    const key = name.toLowerCase();
    if (HOP_BY_HOP.has(key)) continue;
    headers[key] = value;
  }
  return headers;
}

function etagMatches(req, etag) {
  if (!etag) return false;
  const header = String(req.headers['if-none-match'] || '');
  if (!header) return false;
  const normalize = (value) => value.trim().replace(/^W\//, '').replace(/^"|"$/g, '');
  const target = normalize(String(etag));
  return header.split(',').some((candidate) => normalize(candidate) === target);
}

function pageCache({ ttlMs = 600000, maxEntries = 300, maxBytes = 12 * 1024 * 1024, maxEntryBytes = 1024 * 1024 } = {}) {
  const store = new Map();
  let totalBytes = 0;
  const stats = { hits: 0, misses: 0, stores: 0, evictions: 0, bypasses: 0 };
  activePageStore = {
    store, stats, maxEntries, maxBytes,
    get bytes() { return totalBytes; },
    purge() { store.clear(); totalBytes = 0; },
  };

  return (req, res, next) => {
    if (pageCacheSkip(req)) return next();
    const { pathname, url } = normalizedUrl(req);
    const baseKey = String(req.hostname || '').toLowerCase() + '|' + url;
    const now = Date.now();

    /* جست‌وجو میان نسخه‌های فشرده‌سازی سازگار با همین مرورگر. */
    for (const enc of acceptedEncodings(req)) {
      const key = baseKey + '|' + enc;
      const hit = store.get(key);
      if (!hit) continue;
      if (hit.expiresAt <= now) {
        store.delete(key);
        totalBytes -= hit.size;
        continue;
      }
      store.delete(key);
      store.set(key, hit);
      stats.hits += 1;
      for (const [name, value] of Object.entries(hit.headers)) {
        try { res.setHeader(name, value); } catch { /* هدر نامعتبر نادیده */ }
      }
      res.setHeader('Age', String(Math.max(0, Math.floor((now - hit.storedAt) / 1000))));
      res.setHeader('X-Page-Cache', 'HIT');
      if (etagMatches(req, hit.etag)) {
        res.statusCode = 304;
        res.removeHeader('Content-Length');
        res.removeHeader('Content-Encoding');
        return res.end();
      }
      res.statusCode = hit.status || 200;
      res.setHeader('Content-Length', String(hit.body.length));
      if (req.method === 'HEAD') return res.end();
      return res.end(hit.body);
    }

    stats.misses += 1;
    const priorWrite = res.write.bind(res);
    const priorEnd = res.end.bind(res);
    const chunks = [];
    let finished = false;
    const collect = (chunk, encoding) => {
      if (chunk === undefined || chunk === null) return;
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf8'));
    };

    res.write = function (chunk, encoding, cb) {
      if (finished) return priorWrite(chunk, encoding, cb);
      collect(chunk, encoding);
      const done = typeof encoding === 'function' ? encoding : cb;
      if (typeof done === 'function') process.nextTick(done);
      return true;
    };

    res.end = function (chunk, encoding, cb) {
      if (typeof encoding === 'function') { cb = encoding; encoding = undefined; }
      if (finished) return priorEnd(chunk, encoding, cb);
      finished = true;
      collect(chunk, encoding);
      const body = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
      const type = String(res.getHeader('Content-Type') || '');
      const status = res.statusCode || 200;
      const bypassHeader = res.getHeader('X-Page-Cache-Bypass');
      const canCache = req.method === 'GET' && status === 200 && !res.headersSent
        && !res.getHeader('Set-Cookie') && !bypassHeader
        && CACHEABLE_TYPE.test(type) && body.length > 0 && body.length <= maxEntryBytes;

      if (canCache) {
        const headers = snapshotHeaders(res);
        const encHeader = String(res.getHeader('Content-Encoding') || '').toLowerCase();
        const enc = encHeader === 'br' || encHeader === 'gzip' ? encHeader : 'identity';
        const key = baseKey + '|' + enc;
        const previous = store.get(key);
        if (previous) {
          store.delete(key);
          totalBytes -= previous.size;
        }
        const at = Date.now();
        const entry = {
          status, headers, body,
          etag: headers.etag || null,
          storedAt: at,
          expiresAt: at + cacheTtlMs(pathname, ttlMs),
          size: body.length,
        };
        store.set(key, entry);
        totalBytes += body.length;
        stats.stores += 1;
        while (store.size > maxEntries || totalBytes > maxBytes) {
          const oldestKey = store.keys().next().value;
          if (oldestKey === undefined) break;
          const oldest = store.get(oldestKey);
          store.delete(oldestKey);
          totalBytes -= oldest.size;
          stats.evictions += 1;
        }
        try { res.setHeader('X-Page-Cache', 'MISS'); } catch { /* هدر ارسال شده */ }
      } else {
        stats.bypasses += 1;
        try { if (!res.headersSent) res.setHeader('X-Page-Cache', 'BYPASS'); } catch { /* هدر ارسال شده */ }
      }
      return priorEnd(body, cb);
    };
    next();
  };
}

function purgePageCache() {
  if (activePageStore) activePageStore.purge();
}

function getPageCacheStats() {
  if (!activePageStore) {
    return { entries: 0, bytes: 0, hits: 0, misses: 0, stores: 0, evictions: 0, bypasses: 0, hitRate: 0, maxEntries: 0, maxBytes: 0 };
  }
  const { store, stats, maxEntries, maxBytes } = activePageStore;
  const lookups = stats.hits + stats.misses;
  return {
    entries: store.size,
    bytes: activePageStore.bytes,
    hits: stats.hits,
    misses: stats.misses,
    stores: stats.stores,
    evictions: stats.evictions,
    bypasses: stats.bypasses,
    hitRate: lookups ? Math.round((stats.hits / lookups) * 1000) / 10 : 0,
    maxEntries,
    maxBytes,
  };
}

const PACKED = new Map();
const PACKED_MAX = 24;

/* فایل‌های از پیش فشرده با brotli (کنار همان فایل، پسوند .br):
   بدون هزینهٔ CPU در هر درخواست، حدود ۲۰ تا ۲۵ درصد کوچک‌تر از gzip. */
function precompressed({ root, maxAge = 31536000 } = {}) {
  if (!root) return (req, res, next) => next();
  const known = new Map();
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (!/\bbr\b/.test(String(req.headers['accept-encoding'] || ''))) return next();
    if (!/\.(?:js|css|json|svg|html|xml|txt)$/i.test(req.path)) return next();
    let rel;
    try { rel = decodeURIComponent(req.path); } catch { return next(); }
    const abs = path.join(root, rel);
    if (!abs.startsWith(root)) return next();
    let state = known.get(abs);
    if (state === undefined) {
      try {
        const st = fs.statSync(abs + '.br');
        const orig = fs.statSync(abs);
        state = st.mtimeMs >= orig.mtimeMs ? { size: st.size } : null;
      } catch { state = null; }
      known.set(abs, state);
    }
    if (!state) return next();
    res.setHeader('Content-Encoding', 'br');
    res.setHeader('Content-Length', String(state.size));
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Cache-Control', 'public, max-age=' + maxAge + ', immutable');
    res.type(path.extname(abs));
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(abs + '.br').on('error', function () { try { res.destroy(); } catch (e) {} }).pipe(res);
  };
}

function gzipCompress({ threshold = 1024 } = {}) {
  return (req, res, next) => {
    const accept = String(req.headers['accept-encoding'] || '');
    const useBr = /\bbr\b/.test(accept);
    if (!useBr && !/\bgzip\b/.test(accept)) return next();
    const write = res.write.bind(res);
    const end = res.end.bind(res);
    const chunks = [];
    let finished = false;
    res.write = (chunk, encoding) => {
      if (finished) return write(chunk, encoding);
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || 'utf8'));
      return true;
    };
    res.end = (chunk, encoding) => {
      if (finished) return end(chunk, encoding);
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || 'utf8'));
      finished = true;
      if (res.statusCode === 204 || res.statusCode === 304 || req.method === 'HEAD') return end(Buffer.concat(chunks));
      const body = Buffer.concat(chunks);
      if (res.headersSent) return end(body);
      const type = String(res.getHeader('Content-Type') || '');
      if (body.length < threshold || res.getHeader('Content-Encoding') || !HTML_TYPES.test(type)) return end(body);
      try {
        /* فایل‌های استاتیک هش‌دار یک‌بار فشرده و در حافظه نگه داشته می‌شوند. */
        const cacheable = /^\/assets\//.test(req.path) && body.length > 20000 && body.length < 2 * 1024 * 1024;
        if (cacheable) {
          const key = req.path + '|' + (useBr || 'gzip');
          const cached = PACKED.get(key);
          if (cached && cached.size === body.length) {
            res.setHeader('Content-Encoding', cached.encoding);
            res.setHeader('Content-Length', cached.body.length);
            res.setHeader('Vary', 'Accept-Encoding');
            return end(cached.body);
          }
        }
        /* brotli کوچک‌تر از gzip است؛ اگر مرورگر پشتیبانی کند اولویت دارد. */
        /* صفحه‌های HTML با استایل درون‌خطی تا حدود ۷۰۰ کیلوبایت می‌رسند؛ با
           brotli همچنان از gzip کوچک‌ترند و هزینهٔ فشرده‌سازی‌شان یک‌بار
           پرداخت می‌شود (pageCache پاسخ فشرده را نگه می‌دارد). */
        const packBr = useBr && body.length <= 716800;
        const packed = packBr
          ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
          : zlib.gzipSync(body, { level: 6 });
        res.setHeader('Content-Encoding', packBr ? 'br' : 'gzip');
        res.setHeader('Content-Length', packed.length);
        res.setHeader('Vary', 'Accept-Encoding');
        if (cacheable) {
          if (PACKED.size > PACKED_MAX) PACKED.clear();
          PACKED.set(req.path + '|' + (useBr || 'gzip'), { body: packed, size: body.length, encoding: packBr ? 'br' : 'gzip' });
        }
        return end(packed);
      } catch {
        return end(body);
      }
    };
    next();
  };
}

module.exports = { lscache, pageCache, gzipCompress, precompressed, purgePageCache, getPageCacheStats };
