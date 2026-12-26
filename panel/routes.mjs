/**
 * مسیرهای پنل (فاز ۱): ورود، داشبورد، پرونده و سئو نما.
 *
 *   GET  /panel/login   فرم ورود
 *   POST /panel/login   بررسی ایمیل/رمز با Supabase Auth و ساخت کوکی نشست
 *   GET  /panel         داشبورد (بدون نشست → بازگشت به فرم ورود)
 *   POST /panel/logout  پاک‌کردن نشست
 *   /panel/cases        ساخت پروندهٔ متقاضی (panel/cases.mjs)
 *   /panel/seo          سئو نما (panel/seo.mjs)
 *
 * همهٔ صفحه‌ها noindex هستند و هیچ‌کدام کش نمی‌شوند.
 */
import express from 'express';
import {
  can, clearSessionCookie, isStaff, issueSessionCookie, missingPanelVars,
  PanelAuthError, readSession, ROLE_LABELS, rolesOf, signInWithPassword,
} from './auth.mjs';
import { createCasesRouter } from './cases.mjs';
import { createSeoRouter } from './seo.mjs';
import { alertBox, escapeHtml, page, panelHeaders } from './ui.mjs';

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map();

/* هدر CF-Connecting-IP فقط پشت Cloudflare معتبر است؛ وگرنه سقف تلاش دور زده می‌شود. */
function clientIp(req) {
  const cf = process.env.TRUST_CF_IP === '1' ? req.headers['cf-connecting-ip'] : '';
  return String(cf || req.ip || 'local').slice(0, 60);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  return origin === `${proto}://${host}`;
}

function rateLimited(ip) {
  const now = Date.now();
  const slot = attempts.get(ip);
  if (!slot) return false;
  if (slot.until <= now) {
    attempts.delete(ip);
    return false;
  }
  return slot.count >= MAX_ATTEMPTS;
}

function noteAttempt(ip) {
  const now = Date.now();
  const slot = attempts.get(ip);
  if (slot && slot.until > now) slot.count += 1;
  else attempts.set(ip, { count: 1, until: now + WINDOW_MS });
  if (attempts.size > 5000) attempts.clear();
}

function clearAttempts(ip) {
  attempts.delete(ip);
}

function loginPage({ error = '', notice = '', email = '' } = {}) {
  const alert = error ? alertBox(error) : '';
  const hint = notice ? alertBox(notice, 'ok') : '';
  return page({
    title: 'ورود',
    body: `<h1>ورود به پنل پرونده‌ها</h1>
<p class="lead">این پنل برای مدیران، کارشناسان و نویسندگان اتریش‌نشین است. با همان ایمیلی وارد شوید که در سامانه ثبت شده است.</p>
${alert}${hint}
<form method="post" action="/panel/login" autocomplete="on">
  <label for="email">ایمیل</label>
  <input id="email" name="email" type="email" dir="ltr" required value="${escapeHtml(email)}" autocomplete="username">
  <label for="password">رمز عبور</label>
  <input id="password" name="password" type="password" dir="ltr" required autocomplete="current-password">
  <button type="submit">ورود</button>
</form>
<p class="muted">ورود با رمز حساب Supabase انجام می‌شود. اگر رمزتان را فراموش کرده‌اید، از پنل Supabase → Authentication → Users رمز را بازنشانی کنید.</p>`,
  });
}

function notConfiguredPage(missing) {
  return page({
    title: 'پنل تنظیم نشده',
    body: `<h1>پنل هنوز وصل نشده است</h1>
<p class="lead">صفحه‌های پنل ساخته شده‌اند، ولی متغیرهای محیطی سرویس هنوز کامل نیستند.</p>
<p class="alert">این متغیرها تنظیم نشده‌اند: ${missing.map((name) => `<code>${escapeHtml(name)}</code>`).join('، ')}</p>
<p class="muted">در چابکان → Environment این‌ها را اضافه کنید (مقادیر را هرگز در چت یا مخزن نگذارید):
<code>SUPABASE_URL</code>، <code>SUPABASE_ANON_KEY</code>، <code>SUPABASE_SERVICE_ROLE_KEY</code> و یک رشتهٔ تصادفی بلند برای <code>PANEL_SESSION_SECRET</code>.
همچنین فایل <code>panel/schema.sql</code> باید یک‌بار در Supabase → SQL Editor اجرا شده باشد.</p>`,
  });
}

function dashboardPage(session) {
  const roles = (session.roles || [])
    .map((role) => `<span class="badge">${escapeHtml(ROLE_LABELS[role] || role)}</span>`)
    .join(' ');

  /* هر نقش فقط کارت‌های کاری را می‌بیند که اجازه دارد. */
  const tiles = [];
  if (can(session.roles, 'cases')) {
    tiles.push('<a class="tile" href="/panel/cases"><strong>فهرست پرونده‌ها</strong><span>همهٔ پرونده‌ها با فیلتر وضعیت و جست‌وجوی کد، نام، ایمیل یا تلفن.</span></a>');
    tiles.push('<a class="tile" href="/panel/cases/new"><strong>ساخت پروندهٔ متقاضی</strong><span>ثبت متقاضی، مسیر مهاجرتی و پروندهٔ اولیه در یک صفحه.</span></a>');
  }
  if (can(session.roles, 'seo')) {
    tiles.push('<a class="tile" href="/panel/seo"><strong>سئو نما</strong><span>وضعیت عنوان، تصویر، کلیدواژه و تکرار مقاله‌ها از فهرست واقعی سایت.</span></a>');
  }

  return page({
    title: 'داشبورد',
    wide: true,
    body: `<div class="row"><h1>پنل اتریش‌نشین</h1>
<form method="post" action="/panel/logout"><button class="ghost" type="submit">خروج</button></form></div>
<p class="lead">${escapeHtml(session.email || '')} ${roles}</p>
<div class="grid">${tiles.join('\n')}</div>
<p class="muted">این پنل روی Supabase Data API کار می‌کند و از سایت عمومی جداست. تمام درخواست‌های نوشتن فقط از سمت سرور انجام می‌شود.</p>`,
  });
}

/* صفحهٔ «دسترسی ندارید» برای وقتی که نقش کاربر این بخش را نمی‌بیند. */
function forbiddenPage(session) {
  const links = [];
  if (can(session.roles, 'cases')) links.push('<a class="tile" href="/panel/cases"><strong>پرونده‌ها</strong><span>فهرست متقاضیان</span></a>');
  if (can(session.roles, 'seo')) links.push('<a class="tile" href="/panel/seo"><strong>سئو نما</strong><span>وضعیت سئوی مقاله‌ها</span></a>');
  return page({
    title: 'دسترسی ندارید',
    body: `<h1>این بخش برای نقش شما باز نیست</h1>
<p class="lead">حساب شما وارد شده است، ولی اجازهٔ دیدن این صفحه را ندارد.</p>
<div class="grid">${links.join('\n')}</div>
<p class="muted"><a href="/panel">بازگشت به داشبورد</a></p>`,
  });
}

/* نگهبان بخش‌ها: نقش کاربر باید همان کار را داشته باشد. */
function requireCapability(capability) {
  return (req, res, next) => {
    const session = readSession(req.headers.cookie);
    if (!session) return res.redirect(303, '/panel/login');
    if (!can(session.roles, capability)) return res.status(403).send(forbiddenPage(session));
    return next();
  };
}

export function createPanelRouter() {
  const router = express.Router();
  router.use(express.urlencoded({ extended: false, limit: '10kb' }));
  router.use((req, res, next) => {
    panelHeaders(res);
    next();
  });

  router.get('/login', (req, res) => {
    if (readSession(req.headers.cookie)) return res.redirect(303, '/panel');
    const missing = missingPanelVars();
    if (missing.length) return res.status(503).send(notConfiguredPage(missing));
    res.send(loginPage());
  });

  router.post('/login', async (req, res) => {
    if (!isSameOrigin(req)) return res.status(403).send(loginPage({ error: 'درخواست از مبدأ نامعتبر رد شد.' }));

    const missing = missingPanelVars();
    if (missing.length) return res.status(503).send(notConfiguredPage(missing));

    const ip = clientIp(req);
    if (rateLimited(ip)) {
      res.setHeader('Retry-After', '900');
      return res.status(429).send(loginPage({ error: 'تلاش‌های ناموفق زیاد بوده است. ۱۵ دقیقه بعد دوباره امتحان کنید.' }));
    }

    const email = String(req.body?.email || '').trim().slice(0, 160).toLowerCase();
    const password = String(req.body?.password || '').slice(0, 200);
    if (!email || !password) {
      return res.status(400).send(loginPage({ error: 'ایمیل و رمز عبور لازم است.', email }));
    }

    try {
      const user = await signInWithPassword(email, password);
      const roles = await rolesOf(user.userId);
      if (!isStaff(roles)) {
        noteAttempt(ip);
        return res.status(403).send(loginPage({ error: 'این حساب نقش مدیر، کارشناس یا نویسنده ندارد.', email }));
      }

      clearAttempts(ip);
      const cookie = issueSessionCookie({ userId: user.userId, email: user.email, roles });
      res.setHeader('Set-Cookie', cookie.header);
      return res.redirect(303, '/panel');
    } catch (error) {
      if (error instanceof PanelAuthError) {
        const message = error.code === 'bad_credentials'
          ? 'ایمیل یا رمز عبور درست نیست.'
          : error.code === 'too_many_attempts'
            ? 'سرویس ورود موقتاً درخواست‌ها را محدود کرده است. کمی بعد امتحان کنید.'
            : error.code === 'auth_unreachable'
              ? 'ارتباط با سرویس ورود برقرار نشد. چند لحظه بعد دوباره امتحان کنید.'
              : 'ورود انجام نشد. اگر اسکیما هنوز اجرا نشده، ابتدا آن را اجرا کنید.';
        noteAttempt(ip);
        return res.status(error.status).send(loginPage({ error: message, email }));
      }
      noteAttempt(ip);
      console.error('[panel] login failed:', error && error.message);
      return res.status(500).send(loginPage({ error: 'خطای غیرمنتظره در ورود. دوباره تلاش کنید.', email }));
    }
  });

  router.post('/logout', (req, res) => {
    res.setHeader('Set-Cookie', clearSessionCookie());
    res.redirect(303, '/panel/login');
  });

  router.get('/', (req, res) => {
    const session = readSession(req.headers.cookie);
    if (!session) return res.redirect(303, '/panel/login');
    if (missingPanelVars().length) return res.status(503).send(notConfiguredPage(missingPanelVars()));
    res.send(dashboardPage(session));
  });

  router.use('/cases', requireCapability('cases'), createCasesRouter());
  router.use('/seo', requireCapability('seo'), createSeoRouter());

  return router;
}
