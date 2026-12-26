/**
 * «سئو نما» — گزارش خواندنی سلامت سئوی مقالات، داخل پنل.
 *
 *   GET /panel/seo
 *
 * هیچ نوشتنی ندارد و به دیتابیس وصل نمی‌شود: فهرست مقالات سایت
 * (main-site/data/articles-index.json) را می‌خواند و همان چیزهایی را نشان
 * می‌دهد که در خزش و ایندکس مهم‌اند: عنوان و زیرعنوان، تصویر شاخص و alt،
 * کلیدواژه‌ها، طول عنوان و تکرار slug. این صفحه فقط برای کارکنان است.
 */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { can, readSession } from './auth.mjs';
import { escapeHtml, page } from './ui.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ORIGIN = 'https://otrish-iran.ir';

/* دو مسیر ممکن: مخزن (main-site در ریشه) و بستهٔ انتشار (داخل پوشهٔ دامنه). */
const INDEX_CANDIDATES = [
  path.join(__dirname, '..', 'otrish-iran.ir', 'main-site', 'data', 'articles-index.json'),
  path.join(__dirname, '..', 'main-site', 'data', 'articles-index.json'),
];

function loadArticles() {
  for (const file of INDEX_CANDIDATES) {
    try {
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(parsed) ? parsed : parsed.articles;
      if (Array.isArray(list)) return { articles: list, file };
    } catch {
      /* فایل خراب یا نیمه‌نوشته: مسیر بعدی امتحان می‌شود. */
    }
  }
  return { articles: null, file: null };
}

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/* محاسبهٔ شاخص‌ها؛ هر مقاله حداکثر یک برچسب مشکل اصلی می‌گیرد. */
function analyze(articles) {
  const titleCounts = new Map();
  const slugCounts = new Map();
  for (const article of articles) {
    titleCounts.set(normalize(article.title), (titleCounts.get(normalize(article.title)) || 0) + 1);
    slugCounts.set(normalize(article.slug), (slugCounts.get(normalize(article.slug)) || 0) + 1);
  }

  const issues = [];
  const counts = {
    total: articles.length,
    missingSubtitle: 0,
    missingImage: 0,
    missingAlt: 0,
    fewKeywords: 0,
    longTitle: 0,
    shortTitle: 0,
    duplicate: 0,
    clean: 0,
  };
  const categories = new Map();

  for (const article of articles) {
    const title = String(article.title || '').trim();
    const slug = String(article.slug || '').trim();
    const label = article.categoryLabel || article.category || 'بدون دسته';
    categories.set(label, (categories.get(label) || 0) + 1);

    const found = [];
    if (!String(article.shortSubtitle || '').trim()) { counts.missingSubtitle += 1; found.push('زیرعنوان ندارد'); }
    if (!String(article.heroImage || '').trim()) { counts.missingImage += 1; found.push('تصویر شاخص ندارد'); }
    else if (!String(article.heroImageAlt || '').trim()) { counts.missingAlt += 1; found.push('alt تصویر ندارد'); }
    if (!Array.isArray(article.keywords) || article.keywords.length < 5) { counts.fewKeywords += 1; found.push('کمتر از ۵ کلیدواژه'); }
    if (title.length > 75) { counts.longTitle += 1; found.push('عنوان بلندتر از ۷۵ نویسه'); }
    else if (title.length < 25) { counts.shortTitle += 1; found.push('عنوان کوتاه‌تر از ۲۵ نویسه'); }
    if ((titleCounts.get(normalize(title)) || 0) > 1) { counts.duplicate += 1; found.push('عنوان تکراری'); }
    else if ((slugCounts.get(normalize(slug)) || 0) > 1) { counts.duplicate += 1; found.push('slug تکراری'); }

    if (!found.length) counts.clean += 1;
    else issues.push({ title, slug, label, problems: found });
  }

  const sortedCategories = [...categories.entries()].sort((a, b) => b[1] - a[1]);
  return { counts, issues, categories: sortedCategories };
}

function stat(value, label) {
  return `<div class="stat"><b>${escapeHtml(String(value))}</b><span>${escapeHtml(label)}</span></div>`;
}

function seoPage({ articles, counts, issues, categories }) {
  const percent = counts.total ? Math.round((counts.clean / counts.total) * 100) : 0;
  const rows = issues.slice(0, 40).map((item) => {
    const url = `${SITE_ORIGIN}/article/${encodeURIComponent(item.slug)}`;
    return `<tr>
      <td><a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(item.title || item.slug)}</a>
        <div class="muted" style="margin-top:2px">${escapeHtml(item.label)}</div></td>
      <td>${item.problems.map((problem) => `<span class="tag">${escapeHtml(problem)}</span>`).join(' ')}</td>
    </tr>`;
  }).join('');

  const categoryRows = categories.slice(0, 12).map(([label, total]) => (
    `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(String(total))}</td></tr>`
  )).join('');

  return page({
    title: 'سئو نما',
    wide: true,
    body: `<div class="row"><h1>سئو نما</h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="lead">وضعیت آمادگی ${escapeHtml(String(counts.total))} مقاله برای جست‌وجو و هوش مصنوعی، از فهرست واقعی مقالات سایت. این گزارش فقط می‌خواند و چیزی را تغییر نمی‌دهد.</p>

<div class="stats">
  ${stat(`${percent}%`, 'مقالات کامل')}
  ${stat(counts.clean, 'بدون مشکل')}
  ${stat(issues.length, 'نیازمند اصلاح')}
  ${stat(counts.total, 'کل مقالات')}
</div>

<h2>چه چیزی کم است</h2>
<div class="stats">
  ${stat(counts.missingSubtitle, 'بدون زیرعنوان')}
  ${stat(counts.missingImage, 'بدون تصویر شاخص')}
  ${stat(counts.missingAlt, 'بدون alt تصویر')}
  ${stat(counts.fewKeywords, 'کلیدواژهٔ کم')}
  ${stat(counts.longTitle, 'عنوان بلند')}
  ${stat(counts.shortTitle, 'عنوان کوتاه')}
  ${stat(counts.duplicate, 'عنوان/slug تکراری')}
</div>

<h2>مقاله‌های نیازمند اصلاح</h2>
${issues.length
    ? `<table><thead><tr><th>مقاله</th><th>مشکل</th></tr></thead><tbody>${rows}</tbody></table>
       ${issues.length > 40 ? `<p class="muted">۴۰ مورد اول از ${escapeHtml(String(issues.length))} مورد نشان داده شده است.</p>` : ''}`
    : '<p class="ok">هیچ مقاله‌ای مشکل عنوان، تصویر یا کلیدواژه ندارد.</p>'}

<h2>توزیع دسته‌ها</h2>
<table><thead><tr><th>دسته</th><th>تعداد</th></tr></thead><tbody>${categoryRows}</tbody></table>
<p class="muted">مبنای این گزارش فیلدهای <code>articles-index.json</code> است؛ متن کامل مقاله بررسی نمی‌شود. <a href="/panel">بازگشت به داشبورد</a></p>`,
  });
}

function unavailablePage() {
  return page({
    title: 'سئو نما',
    wide: true,
    body: `<div class="row"><h1>سئو نما</h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="alert">فهرست مقالات پیدا نشد. این صفحه <code>main-site/data/articles-index.json</code> را از بستهٔ منتشرشده می‌خواند؛ اگر فایل جابه‌جا شده باشد این پیام را می‌بینید.</p>
<p class="muted"><a href="/panel">بازگشت به داشبورد</a></p>`,
  });
}

export function createSeoRouter() {
  const router = express.Router();

  router.get('/', (req, res) => {
    const session = readSession(req.headers.cookie);
    if (!session) return res.redirect(303, '/panel/login');
    /* نویسنده هم به این گزارش خواندنی دسترسی دارد. */
    if (!can(session.roles, 'seo')) {
      return res.status(403).send(page({ title: 'دسترسی', body: '<h1>دسترسی ندارید</h1><p class="lead">این بخش فقط برای کارشناسان، نویسندگان و مدیران است.</p>' }));
    }

    const { articles } = loadArticles();
    if (!articles) return res.status(503).send(unavailablePage());
    return res.send(seoPage({ articles, ...analyze(articles) }));
  });

  return router;
}
