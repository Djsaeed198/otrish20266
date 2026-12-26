/* ============================================================
   ممیزی سئوی چندسایتی — خزش سایتمپ، تحلیل ساختار محتوا،
   گراف لینک داخلی + PageRank، پروفایل لینک خارجی و شکاف محتوایی.

   بدون وابستگی بیرونی: fetch سراسری + پارس سبک HTML.
   اجرا از app.js در پس‌زمینه؛ نتیجه در main-site/data/site-audit.json
   ============================================================ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SEO_AUDIT_SITES = [
  { id: 'dia', name: 'دیاکو', base: 'https://dia-co.ir', sitemap: 'https://dia-co.ir/sitemap.xml' },
  { id: 'otrish', name: 'اتریش‌نشین', base: 'https://otrish-iran.ir', sitemap: 'https://otrish-iran.ir/sitemap.xml' },
  { id: 'greece', name: 'یونان‌نشین', base: 'https://greece-iran.ir', sitemap: 'https://greece-iran.ir/sitemap.xml', spaRender: true },
  { id: 'spain', name: 'اسپانیانشین', base: 'https://spain-iran.ir', sitemap: 'https://spain-iran.ir/sitemap.xml', spaRender: true, renderSerial: true }
];

const USER_AGENT = 'DiacoSeoAuditor/1.0 (+https://dia-co.ir/workspace-admin.html)';
const PAGE_TIMEOUT_MS = 12_000;
const DEFAULT_MAX_PAGES = 120;
const DEFAULT_COMPETITOR_PAGES = 30;

/* مسیرهایی که ارزش سئویی صفحهٔ محتوایی ندارند. */
const SKIP_PATH = /\/(?:api|assets?|static|uploads?|wp-admin|workspace-admin|seo-analyzer|admin|track|privacy|terms|page-not-found)(?:\/|$)|\.(?:jpg|jpeg|png|webp|avif|gif|svg|ico|pdf|zip|xml|txt|json|css|js|woff2?)$/i;

const STOPWORDS = new Set((
  'و در به از با که این آن را برای است بود شد می های ها هم یا تا بر ای کرد کند شده خود ما شما او آنها همه هر چه بی پس پیش پس از بین روی زیر درباره طریق حدود بیش کم ترین تر ترین این‌که همچنین دیگر باید نباید دارد دارند نداشت داشت داشته می‌شود می‌کند می‌دهد می‌گیرد without with from that this these those your you our for and the are was were will can not have has into about more than other its it’s their there what when where which who how why all any also may most some such only over under between during before after above below both each few many much nor own same so too very just now then once here there'
).split(/\s+/).filter(Boolean));

const ISSUE_CATALOG = {
  title_missing: { label: 'بدون عنوان', severity: 'critical', weight: 14 },
  title_long: { label: 'عنوان بلندتر از ۶۰ نویسه', severity: 'warning', weight: 3 },
  title_short: { label: 'عنوان کوتاه‌تر از ۳۰ نویسه', severity: 'info', weight: 2 },
  title_duplicate: { label: 'عنوان تکراری', severity: 'warning', weight: 5 },
  desc_missing: { label: 'بدون توضیح متا', severity: 'warning', weight: 6 },
  desc_long: { label: 'توضیح متا بلندتر از ۱۶۰ نویسه', severity: 'info', weight: 2 },
  desc_duplicate: { label: 'توضیح متا تکراری', severity: 'info', weight: 2 },
  h1_missing: { label: 'بدون H1', severity: 'critical', weight: 12 },
  h1_multiple: { label: 'چند H1', severity: 'warning', weight: 4 },
  heading_skip: { label: 'پرش در سلسله‌مراتب هدینگ', severity: 'warning', weight: 2 },
  thin_content: { label: 'محتوای کمتر از ۳۰۰ کلمه', severity: 'warning', weight: 6 },
  canonical_missing: { label: 'بدون canonical', severity: 'info', weight: 2 },
  noindex_in_sitemap: { label: 'noindex ولی در سایتمپ', severity: 'critical', weight: 8 },
  soft_404: { label: 'soft 404 (محتوای پیدا نشد)', severity: 'critical', weight: 12 },
  image_without_alt: { label: 'تصویر بدون alt', severity: 'info', weight: 2 },
  generic_anchor: { label: 'متن لینک غیرتوصیفی', severity: 'info', weight: 1 },
  too_many_links: { label: 'بیش از ۱۵۰ لینک در صفحه', severity: 'info', weight: 1 },
  broken_internal_link: { label: 'لینک داخلی شکسته', severity: 'critical', weight: 8 },
  no_viewport: { label: 'بدون meta viewport', severity: 'warning', weight: 3 },
  no_lang: { label: 'بدون ویژگی lang', severity: 'info', weight: 1 },
  unreachable: { label: 'صفحه در دسترس نیست', severity: 'critical', weight: 20 }
};

const GENERIC_ANCHORS = new Set(['اینجا', 'کلیک کنید', 'کلیک', 'ادامه مطلب', 'بیشتر', 'بیشتر بخوانید', 'اینجا کلیک کنید', 'click here', 'read more', 'here', 'more']);

function decodeEntities(value) {
  return String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}

function attr(tag, name) {
  const match = String(tag || '').match(new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '') : '';
}

function metaContent(html, key) {
  for (const match of String(html || '').matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const name = attr(tag, 'name') || attr(tag, 'property');
    if (name && name.toLowerCase() === key.toLowerCase()) return attr(tag, 'content');
  }
  return '';
}

function normalizeUrl(raw, base) {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    url.hash = '';
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
    return url.toString();
  } catch {
    return '';
  }
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}

function wordCount(text) {
  const words = String(text || '').split(/\s+/).filter((word) => word.length > 1);
  return words.length;
}

async function fetchText(url, { timeout = PAGE_TIMEOUT_MS } = {}) {
  let last = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml,text/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'fa,en;q=0.7' }
      });
      const body = await response.text();
      /* محدودیت موقت فایروال/نرخ: با فاصله دوباره تلاش می‌شود. */
      if (!response.ok && [403, 429, 500, 502, 503, 504].includes(response.status) && attempt < 2) {
        last = { ok: false, status: response.status, url, body: '', elapsed: Date.now() - started };
        await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }
      return { ok: response.ok, status: response.status, url: response.url || url, body, elapsed: Date.now() - started };
    } catch (error) {
      last = { ok: false, status: 0, url, body: '', elapsed: Date.now() - started, error: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fetch_failed' };
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return last;
}

function parseLocs(xml) {
  const locs = [];
  for (const match of String(xml || '').matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)) {
    const loc = decodeEntities(match[1]).trim();
    if (loc) locs.push(loc);
  }
  return locs;
}

/* سایتمپ (و سایتمپ‌ایندکس) را می‌خواند و نشانی صفحات را با اولویت محتوایی برمی‌گرداند. */
export async function collectSitemapUrls(sitemapUrl, { maxPages = DEFAULT_MAX_PAGES } = {}) {
  const visited = new Set();
  const pages = [];
  const queue = [sitemapUrl];
  const baseHost = hostOf(sitemapUrl);

  while (queue.length && visited.size < 10 && pages.length < maxPages * 4) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    const result = await fetchText(current, { timeout: 20_000 });
    if (!result.ok || !result.body) continue;
    const locs = parseLocs(result.body);
    const isIndex = /<sitemapindex[\s>]/i.test(result.body);
    for (const loc of locs) {
      if (isIndex) { if (!visited.has(loc)) queue.push(loc); continue; }
      const normalized = normalizeUrl(loc, current);
      if (!normalized) continue;
      if (hostOf(normalized) !== baseHost) continue;
      pages.push(normalized);
    }
  }

  const unique = [...new Set(pages)];
  const score = (url) => {
    const value = url.replace(/^https?:\/\//, '');
    let weight = 0;
    if (/\/(?:blog|articles?|news|راهنما|مقاله|بلاگ|اخبار)/i.test(value)) weight += 4;
    if (/(?:visa|residence|immigration|مهاجرت|ویزا|اقامت|هزینه|شرایط)/i.test(value)) weight += 2;
    weight += Math.min(3, value.split('/').filter(Boolean).length);
    return weight;
  };
  const depth = (url) => {
    try { return new URL(url).pathname.split('/').filter(Boolean).length; } catch { return 9; }
  };
  return unique.sort((a, b) => score(b) - score(a)).slice(0, maxPages);
}

export function parsePage(html, url, status, elapsed) {
  const title = decodeEntities((String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
  const description = metaContent(html, 'description').trim();
  const canonical = normalizeUrl(attr((String(html || '').match(/<link\b[^>]*rel\s*=\s*["']?canonical["']?[^>]*>/i) || [])[0] || '', 'href') || '', url);
  const robots = metaContent(html, 'robots').toLowerCase();
  const lang = attr((String(html || '').match(/<html\b[^>]*>/i) || [])[0] || '', 'lang');
  const viewport = metaContent(html, 'viewport');
  const noindex = /\bnoindex\b/.test(robots);

  const headings = [];
  for (const match of String(html || '').matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const text = stripTags(match[2]).replace(/\s+/g, ' ').trim();
    if (text) headings.push({ level: Number(match[1]), text: text.slice(0, 200) });
  }

  const images = [];
  for (const match of String(html || '').matchAll(/<img\b[^>]*>/gi)) {
    const src = attr(match[0], 'src') || attr(match[0], 'data-src');
    if (!src) continue;
    images.push({ src: normalizeUrl(src, url), alt: attr(match[0], 'alt') });
  }

  const links = [];
  for (const match of String(html || '').matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = normalizeUrl(match[1] ?? match[2] ?? match[3] ?? '', url);
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
    const rel = attr(match[0], 'rel').toLowerCase();
    links.push({
      target: href,
      anchor: stripTags(match[4]).replace(/\s+/g, ' ').trim().slice(0, 160),
      rel,
      nofollow: /\bnofollow\b/.test(rel),
      internal: hostOf(href) === hostOf(url)
    });
  }

  const text = stripTags(html);
  const jsonLd = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>/i.test(String(html || ''));
  const words = wordCount(text);
  const htmlBytes = Buffer.byteLength(String(html || ''), 'utf8');
  /* سایت‌های React/Vue بدون SSR فقط پوستهٔ خالی می‌فرستند؛ تحلیل محتوایی
     آن‌ها بدون رندر مرورگر گمراه‌کننده است و جدا علامت می‌خورد. */
  /* ریشهٔ خالی یعنی اپ جاوااسکریپتی؛ تزریق لینک در پوسته کلمه‌ها را
     زیاد می‌کند ولی صفحه هنوز فقط پوسته‌است. */
  const spaShell = /<div[^>]+id=["']root["'][^>]*>\s*<\/div>/i.test(String(html || ''))
    || (words < 80 && htmlBytes < 40_000 && /<script[^>]+src=["'][^"']*\/assets\/[^"']+\.js/i.test(String(html || '')));
  return {
    url, status, elapsed,
    title, description, canonical, noindex, lang, viewport,
    headings,
    h1: (headings.find((h) => h.level === 1) || {}).text || '',
    h2Count: headings.filter((h) => h.level === 2).length,
    words,
    images, links, jsonLd, spaShell,
    htmlBytes
  };
}

function detectIssues(page, context) {
  const issues = [];
  const add = (code, message, evidence) => {
    const meta = ISSUE_CATALOG[code];
    if (!meta) return;
    issues.push({ code, label: meta.label, severity: meta.severity, weight: meta.weight, message, evidence: evidence || null });
  };

  if (!page.status || page.status >= 400) {
    add('unreachable', `پاسخ ${page.status || 'بدون پاسخ'} از سرور`, { status: page.status });
    return issues;
  }
  if (page.soft404) add('soft_404', 'صفحه با HTTP موفق، محتوای «پیدا نشد» نشان می‌دهد (soft 404)')
  if (page.spaShell) {
    /* فقط سیگنال‌های هدر که در پوستهٔ HTML هست؛ محتوا و لینک‌ها نیاز به رندر دارند. */
    if (!page.title) add('title_missing', 'تگ title ندارد');
    else if ([...page.title].length > 60) add('title_long', `عنوان ${[...page.title].length} نویسه است`, { length: [...page.title].length });
    if (!page.description) add('desc_missing', 'meta description ندارد');
    else if ([...page.description].length > 160) add('desc_long', `توضیح ${[...page.description].length} نویسه است`, { length: [...page.description].length });
    if (page.noindex) add('noindex_in_sitemap', 'صفحه noindex است ولی در سایتمپ آمده');
    return issues;
  }
  if (!page.title) add('title_missing', 'تگ title ندارد');
  else {
    if ([...page.title].length > 60) add('title_long', `عنوان ${[...page.title].length} نویسه است`, { length: [...page.title].length });
    if ([...page.title].length < 30) add('title_short', `عنوان فقط ${[...page.title].length} نویسه است`, { length: [...page.title].length });
    const count = context.titleIndex.get(page.title.trim().toLowerCase()) || 0;
    if (count > 1) add('title_duplicate', `عنوان در ${count} صفحه تکرار شده`, { duplicates: count });
  }
  if (!page.description) add('desc_missing', 'meta description ندارد');
  else {
    if ([...page.description].length > 160) add('desc_long', `توضیح ${[...page.description].length} نویسه است`, { length: [...page.description].length });
    const count = context.descIndex.get(page.description.trim().toLowerCase()) || 0;
    if (count > 1) add('desc_duplicate', `توضیح متا در ${count} صفحه تکرار شده`, { duplicates: count });
  }
  if (!page.h1) add('h1_missing', 'تگ H1 ندارد');
  const h1Count = page.headings.filter((h) => h.level === 1).length;
  if (h1Count > 1) add('h1_multiple', `${h1Count} تگ H1 در صفحه`, { count: h1Count });
  let skips = 0;
  for (let i = 1; i < page.headings.length; i += 1) {
    if (page.headings[i].level - page.headings[i - 1].level > 1) skips += 1;
  }
  if (skips) add('heading_skip', `${skips} پرش در ترتیب هدینگ‌ها`, { count: skips });
  if (page.words < 300 && !page.noindex) add('thin_content', `فقط ${page.words} کلمه متن`, { words: page.words });
  if (!page.canonical) add('canonical_missing', 'canonical ندارد');
  if (page.noindex) add('noindex_in_sitemap', 'صفحه noindex است ولی در سایتمپ آمده');
  const noAlt = page.images.filter((img) => !img.alt || !img.alt.trim()).length;
  if (noAlt) add('image_without_alt', `${noAlt} تصویر بدون alt`, { count: noAlt });
  if (!page.viewport) add('no_viewport', 'meta viewport ندارد');
  if (!page.lang) add('no_lang', 'ویژگی lang ندارد');
  if (page.links.length > 150) add('too_many_links', `${page.links.length} لینک در صفحه`, { count: page.links.length });
  const generic = page.links.filter((link) => link.internal && GENERIC_ANCHORS.has(link.anchor.trim().toLowerCase().replace(/\s+/g, ' ')));
  if (generic.length) add('generic_anchor', `${generic.length} لینک با متن غیرتوصیفی`, { count: generic.length, anchors: generic.slice(0, 5).map((l) => l.anchor) });
  if (context.brokenTargets.has(page.url)) {
    add('broken_internal_link', 'صفحه در سایتمپ/لینک داخلی با خطا پاسخ می‌دهد');
  }
  return issues;
}

function pagerank(nodes, edges, { alpha = 0.85, iterations = 30 } = {}) {
  const size = nodes.length;
  const index = new Map(nodes.map((node, i) => [node, i]));
  const out = Array.from({ length: size }, () => []);
  const incoming = Array.from({ length: size }, () => []);
  const seen = new Set();
  for (const edge of edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    if (from == null || to == null || from === to) continue;
    const key = from + ':' + to;
    if (seen.has(key)) continue;
    seen.add(key);
    out[from].push(to);
    incoming[to].push(from);
  }
  let rank = new Array(size).fill(1 / size);
  for (let round = 0; round < iterations; round += 1) {
    const next = new Array(size).fill((1 - alpha) / size);
    for (let i = 0; i < size; i += 1) {
      if (!out[i].length) {
        const share = (alpha * rank[i]) / Math.max(1, size);
        for (let j = 0; j < size; j += 1) next[j] += share;
        continue;
      }
      const share = (alpha * rank[i]) / out[i].length;
      for (const target of out[i]) next[target] += share;
    }
    rank = next;
  }
  return { rank, incoming: incoming.map((list) => list.length) };
}

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\u200c-]{2,}/gu;

function pageTopics(page) {
  /* فقط عنوان و H1؛ H2ها در این سایت‌ها گاهی متن ثابت جعبه‌های محتوا هستند. */
  const text = `${page.title} ${page.h1}`.toLowerCase();
  const words = (text.match(WORD_RE) || []).map((w) => w.replace(/[\u200c]/g, ' ').trim()).filter(Boolean);
  const topics = new Set();
  for (const word of words) {
    if (word.length < 3 || STOPWORDS.has(word) || /^\d+$/.test(word)) continue;
    topics.add(word);
  }
  for (let i = 0; i < words.length - 1; i += 1) {
    const a = words[i];
    const b = words[i + 1];
    if (a.length < 3 || b.length < 3) continue;
    if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    topics.add(a + ' ' + b);
  }
  return topics;
}

function topicsBySite(pages) {
  const map = new Map();
  for (const page of pages) {
    if (page.spaShell || page.words < 120) continue;
    for (const topic of pageTopics(page)) {
      if (!map.has(topic)) map.set(topic, new Set());
      map.get(topic).add(page.url);
    }
  }
  return map;
}

function faNumber(value) {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

const BRAND_TOPIC = /دیاکو|دیا\s?کو|اتریش.?نشین|یونان.?نشین|اسپانیا.?نشین|اتریشنشین|diaco|otrish|greece|spain|iran|ایران|کلیک|اینجا|بیشتر/i;
const COUNTRY_WORD = new Set(['اتریش', 'آلمان', 'یونان', 'اسپانیا', 'پرتغال', 'مجارستان', 'ایتالیا', 'فرانسه', 'کانادا', 'ترکیه', 'هلند', 'سوئد']);
const GENERIC_TOPIC_WORD = new Set(['راهنما', 'راهنمای', 'کامل', 'جامع', 'بهترین', 'سال', 'ماه', 'روز', 'هفته', 'چطور', 'چیست', 'چگونه', 'باید', 'شود', 'کرد', 'های', 'های', 'برای', 'درباره', 'همه', 'بیشتر', 'جدید', 'تازه', 'اصلی', 'مهم', 'مهمترین', 'بین', 'المللی', 'هلدینگ', 'خدمات', 'فهرست', 'هستید', 'دنبال', 'موضوعی', 'کنید', 'دارید', 'دهید', 'شوید', 'باشد', 'نیست', 'خودتان', 'میتوانید', 'بخوانید']);

export function buildOpportunities(siteTopics, sourcePages, sourceLabel) {
  /* هر صفحهٔ رقیب یک نامزد است؛ عبارت‌های دوکلمه‌ای عنوان و H1 آن که
     در سایت خودمان پوشش ندارند به‌عنوان فرصت ثبت می‌شوند. */
  const ownTopics = [...siteTopics.keys()].filter((topic) => topic.split(' ').length >= 2);
  const candidates = new Map();
  for (const page of sourcePages) {
    if (page.spaShell || page.words < 80) continue;
    for (const topic of pageTopics(page)) {
      const parts = topic.split(' ');
      if (parts.length !== 2) continue;
      if (/[0-9۰-۹٠-٩]/.test(topic)) continue;
      if (/[A-Za-z]/.test(topic)) continue;
      if (BRAND_TOPIC.test(topic)) continue;
      if (parts.some((word) => GENERIC_TOPIC_WORD.has(word))) continue;
      if (parts.every((word) => COUNTRY_WORD.has(word))) continue;   /* مقایسهٔ کشورها موضوع محتوایی نیست */
      if (ownTopics.some((own) => own.includes(topic) || topic.includes(own))) continue;
      if (!candidates.has(topic)) candidates.set(topic, { urls: new Set(), titles: [] });
      const bucket = candidates.get(topic);
      bucket.urls.add(page.url);
      if (bucket.titles.length < 2) bucket.titles.push(page.title);
    }
  }
  const opportunities = [];
  const usedWords = new Set();
  const ranked = [...candidates.entries()]
    .map(([topic, bucket]) => ({ topic, ...bucket, priority: bucket.urls.size * 10 + topic.length }))
    .sort((a, b) => b.priority - a.priority);
  for (const item of ranked) {
    /* یک فرصت برای هر جفت‌واژه کافی است؛ عبارت‌های اشتراکی تکرار نشوند. */
    const words = item.topic.split(' ');
    if (words.some((word) => usedWords.has(word))) continue;
    for (const word of words) usedWords.add(word);
    opportunities.push({
      topic: item.topic,
      competitorPages: item.urls.size,
      source: sourceLabel,
      priority: item.priority,
      title: item.titles[0] || '',
      examples: [...item.urls].slice(0, 2).map((url) => decodeURIComponent(new URL(url).pathname)).filter(Boolean),
      suggestedTitle: `راهنمای کامل ${item.topic}`
    });
    if (opportunities.length >= 15) break;
  }
  return opportunities;
}

/* ---------- رندر صفحات SPA (یونان‌نشین و اسپانیانشین) ----------
   بستهٔ JS سایت یک بار در پوشهٔ موقت دانلود می‌شود؛ سپس هر صفحه در یک
   پروسهٔ جدا با jsdom رندر می‌شود تا ساختار محتوا و لینک‌های واقعی
   (بعد از اجرای React) در ممیزی دیده شوند. */
const SPA_WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'spa-render-worker.mjs');
const SPA_CACHE_ROOT = path.join(os.tmpdir(), 'seo-audit-spa');
const spaCaches = new Map();
function createLimiter(limit) {
  const state = { active: 0, queue: [] };
  return async function run(task) {
    if (state.active >= limit) await new Promise((resolve) => state.queue.push(resolve));
    state.active += 1;
    try {
      return await task();
    } finally {
      state.active -= 1;
      const next = state.queue.shift();
      if (next) next();
    }
  };
}

/* دو رندر هم‌زمان برای سایت‌های سبک؛ اسپانیانشین (باندل ۱٫۸ مگابایتی)
   سری می‌رود تا حافظهٔ سرور بالا نزند. */
const renderSlot = createLimiter(1);
const serialRenderSlot = createLimiter(1);

function bundleChunkRefs(code) {
  const refs = new Set();
  for (const match of code.matchAll(/(?:from|import\()\s*["'`]\.\/([^"'`]+\.js)["'`]/g)) refs.add(match[1]);
  return [...refs];
}

async function prepareSpaCache(site, pageUrl, shellHtml) {
  const script = shellHtml.match(/<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["']/i)
    || shellHtml.match(/<script[^>]+src=["']([^"']*\/assets\/[^"']+\.js)["']/i);
  if (!script) return null;
  const bundleUrl = new URL(script[1], pageUrl).href;
  if (spaCaches.has(bundleUrl)) return spaCaches.get(bundleUrl);

  const promise = (async () => {
    const dir = path.join(SPA_CACHE_ROOT, site.id + '-' + Buffer.from(bundleUrl).toString('hex').slice(-10));
    fs.mkdirSync(dir, { recursive: true });
    const bundleName = path.basename(new URL(bundleUrl).pathname);
    const bundleFile = path.join(dir, bundleName);
    const bundleCode = await (await fetch(bundleUrl, { headers: { 'User-Agent': USER_AGENT } })).text();
    fs.writeFileSync(bundleFile, bundleCode);

    /* chunkهای lazy و وابستگی‌هایشان */
    const base = new URL(bundleUrl);
    const queue = bundleChunkRefs(bundleCode);
    const seen = new Set();
    while (queue.length && seen.size < 40) {
      const name = queue.shift();
      if (seen.has(name)) continue;
      seen.add(name);
      const target = path.join(dir, name);
      try {
        const res = await fetch(new URL(name, base).href, { headers: { 'User-Agent': USER_AGENT } });
        if (!res.ok) continue;
        const code = await res.text();
        fs.writeFileSync(target, code);
        for (const ref of bundleChunkRefs(code)) if (!seen.has(ref)) queue.push(ref);
      } catch { /* chunk اختیاری */ }
    }
    return { dir, bundleFile };
  })();
  spaCaches.set(bundleUrl, promise);
  return promise;
}

async function renderSpaPage(site, url, shellHtml) {
  const cache = await prepareSpaCache(site, url, shellHtml);
  if (!cache) return null;
  const shellFile = path.join(cache.dir, 'page-' + Buffer.from(url).toString('hex').slice(-10) + '.html');
  fs.writeFileSync(shellFile, shellHtml);
  return new Promise((resolve) => {
    const started = Date.now();
    const child = fork(SPA_WORKER, [url, cache.bundleFile, shellFile], { silent: true, execArgv: ['--max-old-space-size=128'] });
    let stdout = '';
    const finish = (result) => {
      clearTimeout(timer);
      try { child.kill('SIGKILL'); } catch { /* قبلاً بسته شده */ }
      try { fs.unlinkSync(shellFile); } catch { /* پاک شد */ }
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 30_000);
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', () => {});
    child.on('error', () => finish(null));
    child.on('exit', () => {
      const marker = stdout.lastIndexOf('___RESULT___');
      if (marker === -1) return finish(null);
      try {
        const parsed = JSON.parse(stdout.slice(marker + 12).trim());
        /* فقط رندری که محتوای اصلی را آورده پذیرفته می‌شود؛ وگرنه صفحه
           «بدون رندر» می‌ماند تا یافتهٔ محتوایی نادرست ساخته نشود. */
        /* بدون H1 صفحهٔ محتوایی پذیرفته نمی‌شود؛ وگرنه H1 دیر رندر می‌شود و
           یافتهٔ «H1 ندارد» به‌اشتباه بحرانی می‌ماند. */
        const useful = parsed.h1 && parsed.words >= 80;
        finish(useful ? { html: parsed.html, elapsed: Date.now() - started } : null);
      } catch { finish(null); }
    });
  });
}

async function crawlSite(site, { maxPages = DEFAULT_MAX_PAGES, onProgress } = {}) {
  const home = site.base.replace(/\/$/, '') + '/';
  let sitemapUrls = await collectSitemapUrls(site.sitemap, { maxPages });
  if (!sitemapUrls.length) {
    /* فایروال/CDN ممکن است درخواست پیاپی را موقتاً محدود کند؛ یک بار
       دیگر با نشانی تازه تلاش می‌شود. */
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    const separator = site.sitemap.includes('?') ? '&' : '?';
    sitemapUrls = await collectSitemapUrls(`${site.sitemap}${separator}cb=${Date.now()}`, { maxPages }).catch(() => []);
  }

  /* اگر سایتمپ موقتاً در دسترس نباشد، صفحهٔ اصلی نقطهٔ شروع می‌شود و
     لینک‌های داخلی آن به‌عنوان بذر خزش استفاده می‌شوند. */
  if (!sitemapUrls.length) {
    const seed = await fetchText(home);
    if (seed.body) {
      const seedPage = parsePage(seed.body, home, seed.status, seed.elapsed);
      sitemapUrls = [...new Set(seedPage.links.filter((link) => link.internal).map((link) => link.target))]
        .filter((url) => hostOf(url) === hostOf(home) && !SKIP_PATH.test(new URL(url).pathname))
        .slice(0, maxPages - 1);
    }
  }

  /* صفحهٔ اصلی و صفحه‌های فهرست/دسته (مثل /بلاگ) باید در نمونه باشند تا
     گراف لینک داخلی از ریشه و فهرست‌ها ساخته شود و «یتیم» معنا داشته باشد. */
  const indexCandidates = new Set([home]);
  /* صفحهٔ فهرست هر بخش (مثل /blog) معمولاً در سایتمپ نیست ولی برای گراف
     لینک و یتیم‌سنجی لازم است؛ فقط وقتی به آن لینک داده شده باشد
     آزمایش می‌شود. نشانی‌های ساختگی که ۴۰۴ می‌دهند در گزارش نمی‌آیند. */
  const guessedHubs = new Set();
  const segments = new Map();
  for (const url of sitemapUrls) {
    try {
      const parts = new URL(url).pathname.split('/').filter(Boolean);
      if (parts.length >= 2) segments.set(parts[0], (segments.get(parts[0]) || 0) + 1);
    } catch { /* نشانی نامعتبر */ }
  }
  for (const [segment, count] of segments) {
    if (count < 5) continue;
    const hub = `${site.base.replace(/\/$/, '')}/${segment}`;
    if (indexCandidates.has(hub)) continue;
    indexCandidates.add(hub);
    guessedHubs.add(normalizeUrl(hub, home) || hub);
  }
  /* لینک‌های واقعی صفحه‌های فهرست (مثل /blog/<slug>) هم به بذر خزش اضافه
     می‌شوند؛ چون در نسخهٔ فارسی ممکن است به مسیر دیگری ۳۰۱ شوند. */
  const discovered = new Set();
  for (const hub of [...indexCandidates].slice(0, 6)) {
    const result = await fetchText(hub);
    if (!result.body) continue;
    const parsed = parsePage(result.body, result.url || hub, result.status, result.elapsed);
    for (const link of parsed.links) {
      if (!link.internal) continue;
      if (hostOf(link.target) !== hostOf(home)) continue;
      try { if (SKIP_PATH.test(new URL(link.target).pathname)) continue; } catch { continue; }
      discovered.add(link.target);
    }
  }
  const urls = [...new Set([...indexCandidates, ...discovered, ...sitemapUrls])]
    .slice(0, Math.max(2, Math.round(maxPages * 1.25)));
  const pages = [];
  const byUrl = new Map();
  const alias = new Map();
  const concurrency = 4;
  let cursor = 0;
  let done = 0;

  async function worker() {
    while (cursor < urls.length) {
      const url = urls[cursor];
      cursor += 1;
      const result = await fetchText(url);
      const finalUrl = normalizeUrl(result.url || url, url) || url;
      let page = parsePage(result.body, finalUrl, result.status, result.elapsed);
      if (site.spaRender && page.spaShell && result.ok && result.body) {
        const slot = site.renderSerial ? serialRenderSlot : renderSlot;
        let rendered = await slot(() => renderSpaPage(site, finalUrl, result.body));
        if (!rendered) {
          /* یک تلاش دوباره برای صفحه‌هایی که بسته یا داده‌شان دیر آماده می‌شود. */
          await new Promise((resolve) => setTimeout(resolve, 600));
          rendered = await slot(() => renderSpaPage(site, finalUrl, result.body));
        }
        if (rendered) {
          page = parsePage(rendered.html, finalUrl, result.status, rendered.elapsed);
          page.rendered = true;
          if (/پیدا نشد|not found|۴۰۴|404/i.test(page.h1)) page.soft404 = true;
        }
      }
      if (!result.ok && !result.body) {
        page.status = result.status;
        page.title = '';
      }
      if (finalUrl !== url) alias.set(url, finalUrl);
      /* نشانی حدسی فهرست که ۴۰۴ شد، یافتهٔ سایت نیست؛ از گزارش حذف می‌شود. */
      if (guessedHubs.has(finalUrl) && result.status === 404) {
        done += 1;
        if (onProgress) onProgress({ site: site.id, done, total: urls.length });
        continue;
      }
      if (result.body || !byUrl.has(finalUrl)) byUrl.set(finalUrl, page);
      done += 1;
      if (onProgress) onProgress({ site: site.id, done, total: urls.length });
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  pages.push(...byUrl.values());

  /* بعضی لینک‌های داخلی به مسیرهای قدیمی اشاره می‌کنند که ۳۰۱ می‌شوند؛
     اگر مقصد نهایی‌شان یکی از صفحات خزش‌شده باشد، همان یال شمرده می‌شود. */
  const known = new Set(pages.map((page) => page.url));
  const pendingTargets = new Set();
  for (const page of pages) {
    for (const link of page.links) {
      if (!link.internal || known.has(link.target) || alias.has(link.target)) continue;
      if (hostOf(link.target) !== hostOf(home)) continue;
      try { if (SKIP_PATH.test(new URL(link.target).pathname)) continue; } catch { continue; }
      pendingTargets.add(link.target);
    }
  }
  const toResolve = [...pendingTargets].slice(0, 60);
  let resolveCursor = 0;
  async function aliasWorker() {
    while (resolveCursor < toResolve.length) {
      const target = toResolve[resolveCursor];
      resolveCursor += 1;
      const head = await fetchText(target, { timeout: 8_000 });
      const finalUrl = normalizeUrl(head.url || target, target);
      if (finalUrl && finalUrl !== target) alias.set(target, finalUrl);
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, toResolve.length) }, aliasWorker));

  return { pages: pages.slice(0, maxPages), alias, sitemapCount: sitemapUrls.length };
}

function siteReport(site, pages, options) {
  const titleIndex = new Map();
  const descIndex = new Map();
  for (const page of pages) {
    const title = page.title.trim().toLowerCase();
    if (title) titleIndex.set(title, (titleIndex.get(title) || 0) + 1);
    const desc = page.description.trim().toLowerCase();
    if (desc) descIndex.set(desc, (descIndex.get(desc) || 0) + 1);
  }

  const urlSet = new Set(pages.map((page) => page.url));
  const brokenTargets = new Set(pages.filter((page) => page.status >= 400).map((page) => page.url));
  const context = { titleIndex, descIndex, brokenTargets };

  const internalEdges = [];
  const externalLinks = [];
  for (const page of pages) {
    for (const link of page.links) {
      if (link.internal) {
        const target = options.alias?.get(link.target) || link.target;
        if (urlSet.has(target)) internalEdges.push({ from: page.url, to: target });
      } else {
        externalLinks.push({ from: page.url, ...link });
      }
    }
  }

  for (const page of pages) {
    page.issues = detectIssues(page, context);
    page.penalty = page.issues.reduce((sum, issue) => sum + issue.weight, 0);
    page.score = Math.max(0, Math.round(100 - page.penalty));
  }

  const graph = pagerank(pages.map((page) => page.url), internalEdges);
  pages.forEach((page, index) => {
    page.pagerank = graph.rank[index] || 0;
    page.inlinks = graph.incoming[index] || 0;
  });

  const orphan = pages
    .filter((page) => !page.spaShell && page.url !== site.base + '/' && page.inlinks === 0 && !page.noindex)
    .map((page) => ({ url: page.url, title: page.title, score: page.score }))
    .slice(0, 25);

  const topAuthority = [...pages]
    .sort((a, b) => b.pagerank - a.pagerank)
    .slice(0, 10)
    .map((page) => ({ url: page.url, title: page.title, pagerank: Number(page.pagerank.toFixed(4)), inlinks: page.inlinks, score: page.score }));

  const weakAuthority = pages
    .filter((page) => page.inlinks <= 1 && !page.noindex && page.words > 500)
    .sort((a, b) => b.pagerank - a.pagerank)
    .slice(0, 12)
    .map((page) => ({ url: page.url, title: page.title, inlinks: page.inlinks, words: page.words }));

  const genericAnchorCount = pages.reduce((sum, page) => sum + page.issues.filter((issue) => issue.code === 'generic_anchor').length, 0);

  const externalsByDomain = new Map();
  let follow = 0;
  let nofollow = 0;
  for (const link of externalLinks) {
    const domain = hostOf(link.target);
    if (!domain) continue;
    if (!externalsByDomain.has(domain)) externalsByDomain.set(domain, { domain, count: 0, follow: 0, nofollow: 0 });
    const bucket = externalsByDomain.get(domain);
    bucket.count += 1;
    if (link.nofollow) { bucket.nofollow += 1; nofollow += 1; } else { bucket.follow += 1; follow += 1; }
  }
  const externalDomains = [...externalsByDomain.values()].sort((a, b) => b.count - a.count).slice(0, 15);

  const issueCounts = {};
  let critical = 0;
  let warning = 0;
  let info = 0;
  for (const page of pages) {
    for (const issue of page.issues) {
      issueCounts[issue.code] = (issueCounts[issue.code] || 0) + 1;
      if (issue.severity === 'critical') critical += 1;
      else if (issue.severity === 'warning') warning += 1;
      else info += 1;
    }
  }

  const contentIssues = [...pages]
    .filter((page) => page.issues.length)
    .sort((a, b) => a.score - b.score)
    .slice(0, 40)
    .map((page) => ({
      url: page.url, title: page.title || page.url, score: page.score,
      words: page.words, titleLength: [...page.title].length,
      descriptionLength: [...page.description].length, h1: page.h1, h2Count: page.h2Count,
      inlinks: page.inlinks, pagerank: Number(page.pagerank.toFixed(4)),
      rendered: Boolean(page.rendered), spa: Boolean(page.spaShell),
      issues: page.issues.map(({ code, label, severity, message, evidence }) => ({ code, label, severity, message, evidence }))
    }));

  const average = (list, pick) => Math.round(list.reduce((sum, item) => sum + pick(item), 0) / Math.max(1, list.length));
  const healthyPages = pages.filter((page) => page.status === 200 && !page.noindex);
  const readablePages = healthyPages.filter((page) => !page.spaShell);
  const pageAverage = healthyPages.reduce((sum, page) => sum + page.score, 0) / Math.max(1, healthyPages.length);
  /* جریمهٔ سطح سایت: نسبت صفحات یتیم و تراکم یافته‌های بحرانی */
  const orphanRatio = pages.length ? orphan.length / pages.length : 0;
  const criticalRatio = healthyPages.length ? critical / healthyPages.length : 0;
  const score = Math.max(0, Math.round(pageAverage - orphanRatio * 12 - criticalRatio * 25));

  return {
    id: site.id,
    name: site.name,
    base: site.base,
    sitemap: site.sitemap,
    pagesCrawled: pages.length,
    indexedPages: healthyPages.length,
    score,
    totalIssues: critical + warning + info,
    issues: { critical, warning, info },
    issueCounts,
    averages: {
      words: average(healthyPages, (page) => page.words),
      titleLength: average(healthyPages, (page) => [...page.title].length),
      descriptionLength: average(healthyPages, (page) => [...page.description].length),
      h2: average(healthyPages, (page) => page.h2Count),
      responseMs: average(pages, (page) => page.elapsed || 0)
    },
    contentIssues,
    spaPages: healthyPages.length - readablePages.length,
    readablePages: readablePages.length,
    renderedPages: pages.filter((page) => page.rendered).length,
    contentNote: readablePages.length < healthyPages.length * 0.6
      ? 'بیشتر صفحات این سایت با جاوااسکریپت رندر می‌شوند؛ فقط متادیتای هدر و صفحات رندرشده تحلیل شده‌اند. اگر صفحه‌ای با «بدون رندر» علامت خورده، بستهٔ آن مسیر جداگانه بارگذاری می‌شود یا رندر آن ناموفق بوده است.'
      : '',
    internal: {
      edges: internalEdges.length,
      orphan,
      orphanCount: orphan.length,
      topAuthority,
      weakAuthority,
      genericAnchorCount,
      note: 'یتیم‌بودن و اقتدار بر پایهٔ صفحات خزش‌شده در همین سایتمپ محاسبه شده است.'
    },
    external: {
      outbound: follow + nofollow,
      follow,
      nofollow,
      nofollowPct: Math.round((nofollow / Math.max(1, follow + nofollow)) * 100),
      domains: externalDomains,
      note: 'این بخش لینک‌های خروجی صفحات را می‌سنجد. پروفایل بک‌لینک ورودی به API خارجی (مثل DataForSEO) نیاز دارد.'
    },
    opportunities: options.opportunities ? options.opportunities.get(site.id) || [] : []
  };
}

/* خزش رقبا: سایتمپ یا صفحه اصلی، فقط برای ساخت مجموعه موضوعات. */
export async function crawlCompetitor(domain, { maxPages = DEFAULT_COMPETITOR_PAGES, onProgress } = {}) {
  const clean = String(domain || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (!clean || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(clean)) return null;
  const base = 'https://' + clean;
  const urls = await collectSitemapUrls(base + '/sitemap.xml', { maxPages }).catch(() => []);
  const list = urls.length ? urls : [base + '/'];
  const pages = [];
  let rendered = 0;
  for (const url of list.slice(0, maxPages)) {
    const result = await fetchText(url);
    if (!result.ok || !result.body) continue;
    let page = parsePage(result.body, url, result.status, result.elapsed);
    /* رقیب هم ممکن است SPA باشد؛ چند صفحهٔ اول را رندر می‌کنیم تا
       موضوعات از محتوای واقعی استخراج شوند. */
    if (page.spaShell && rendered < 8) {
      const fakeSite = { id: 'comp-' + clean.replace(/[^a-z0-9]/gi, ''), base, name: clean };
      const renderedPage = await serialRenderSlot(() => renderSpaPage(fakeSite, url, result.body));
      if (renderedPage) {
        page = parsePage(renderedPage.html, url, result.status, renderedPage.elapsed);
        page.rendered = true;
        rendered += 1;
      }
    }
    pages.push(page);
    if (onProgress) onProgress({ competitor: clean, done: pages.length, total: Math.min(maxPages, list.length) });
  }
  return { domain: clean, pages: pages.length, pageList: pages, topics: topicsBySite(pages) };
}

export async function runSiteAudit({ sites = SEO_AUDIT_SITES, competitors = [], maxPages = DEFAULT_MAX_PAGES, competitorPages = DEFAULT_COMPETITOR_PAGES, onProgress = () => {} } = {}) {
  const started = Date.now();
  const selected = (Array.isArray(sites) ? sites : SEO_AUDIT_SITES)
    .map((item) => {
      const match = SEO_AUDIT_SITES.find((site) => site.id === item.id || site.base === item.base);
      return match ? { ...match, ...(item.maxPages ? { maxPages: item.maxPages } : {}) } : null;
    })
    .filter(Boolean);
  const list = selected.length ? selected : SEO_AUDIT_SITES;

  onProgress({ stage: 'crawl', message: 'خواندن سایتمپ و خزش صفحات' });
  const crawled = [];
  for (const site of list) {
    onProgress({ stage: 'site', site: site.id, message: `خزش ${site.name}` });
    const result = await crawlSite(site, { maxPages: Math.min(Number(site.maxPages) || maxPages, 150), onProgress });
    crawled.push({ site, ...result });
  }

  const siteTopicMaps = new Map();
  for (const { site, pages } of crawled) siteTopicMaps.set(site.id, topicsBySite(pages.filter((p) => p.status === 200)));

  const competitorReports = [];
  for (const domain of competitors.filter(Boolean).slice(0, 4)) {
    onProgress({ stage: 'competitor', message: `خزش رقیب ${domain}` });
    const report = await crawlCompetitor(domain, { maxPages: competitorPages, onProgress }).catch(() => null);
    if (report) competitorReports.push(report);
  }

  const competitorPagesAll = competitorReports.flatMap((report) => report.pageList);
  const opportunitiesBySite = new Map();
  for (const { site, pages } of crawled) {
    const readable = pages.filter((page) => page.status === 200 && !page.spaShell).length;
    if (readable < 5) { opportunitiesBySite.set(site.id, []); continue; }
    const sourceLabel = competitorReports.length
      ? 'رقبا: ' + competitorReports.map((report) => report.domain).join('، ')
      : 'سایت‌های دیگر شما';
    const sourcePages = competitorReports.length
      ? competitorPagesAll
      : crawled.filter((item) => item.site.id !== site.id).flatMap((item) => item.pages);
    opportunitiesBySite.set(site.id, buildOpportunities(siteTopicMaps.get(site.id) || new Map(), sourcePages, sourceLabel));
  }

  const reports = crawled.map(({ site, pages, alias }) => siteReport(site, pages, { opportunities: opportunitiesBySite, alias }));
  const totals = reports.reduce((sum, report) => ({
    pages: sum.pages + report.pagesCrawled,
    issues: sum.issues + report.totalIssues,
    critical: sum.critical + report.issues.critical,
    orphans: sum.orphans + report.internal.orphanCount
  }), { pages: 0, issues: 0, critical: 0, orphans: 0 });

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    sites: reports,
    competitors: competitorReports.map((report) => ({ domain: report.domain, pages: report.pages })),
    totals,
    maxPages
  };
}

export function auditReportPath(mainDir) {
  return path.join(mainDir, 'data', 'site-audit.json');
}

export function readAuditReport(mainDir) {
  try {
    return JSON.parse(fs.readFileSync(auditReportPath(mainDir), 'utf8'));
  } catch {
    return null;
  }
}

export function writeAuditReport(mainDir, report) {
  const file = auditReportPath(mainDir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(report, null, 1));
  return file;
}

export { faNumber };
