/**
 * ورود پنل روی Supabase Auth (GoTrue) + خواندن نقش‌ها از Data API.
 *
 * چرا این‌طور: کاربران پنل در Supabase Auth ساخته می‌شوند و رمزشان هرگز به
 * سرور ما نمی‌رسد جز در همان درخواست ورود. نقش‌ها از جدول `user_roles` خوانده
 * می‌شوند و در کوکی امضاشده (HMAC) نگه داشته می‌شوند.
 */
import crypto from 'node:crypto';
import { createPanelDb } from './client.mjs';

export const SESSION_COOKIE = 'panel_session';
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export class PanelAuthError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'PanelAuthError';
    this.code = code;
    this.status = status || 401;
  }
}

export function panelConfig() {
  return {
    url: (process.env.SUPABASE_URL || '').replace(/\/+$/, ''),
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    secret: process.env.PANEL_SESSION_SECRET || '',
  };
}

export function missingPanelVars() {
  const config = panelConfig();
  return [
    ['SUPABASE_URL', config.url],
    ['SUPABASE_ANON_KEY', config.anonKey],
    ['SUPABASE_SERVICE_ROLE_KEY', config.serviceKey],
    ['PANEL_SESSION_SECRET', config.secret],
  ].filter(([, value]) => !value).map(([name]) => name);
}

/* نقش‌ها و کارهایی که هر نقش می‌تواند انجام دهد.
   author فقط «سئو نما» را می‌بیند و به پرونده‌های متقاضیان (دادهٔ شخصی)
   دسترسی ندارد. */
export const ROLE_CAPABILITIES = {
  super_admin: ['cases', 'seo', 'admin'],
  expert: ['cases', 'seo'],
  author: ['seo']
};

export const ROLE_LABELS = {
  super_admin: 'مدیر کل',
  expert: 'کارشناس',
  author: 'نویسنده',
  applicant: 'متقاضی'
};

/* ورود با ایمیل و رمز؛ توکن فقط برای همان درخواست استفاده می‌شود. */
export async function signInWithPassword(email, password) {
  const { url, anonKey } = panelConfig();
  if (!url || !anonKey) throw new PanelAuthError('not_configured', 503);

  let response;
  try {
    response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    throw new PanelAuthError('auth_unreachable', 502);
  }

  const text = await response.text();
  let payload = {};
  if (text) {
    try { payload = JSON.parse(text); } catch { payload = {}; }
  }

  if (!response.ok) {
    if (response.status === 400 || response.status === 401) throw new PanelAuthError('bad_credentials', 401);
    if (response.status === 429) throw new PanelAuthError('too_many_attempts', 429);
    throw new PanelAuthError('auth_error', 502);
  }

  const user = payload.user || {};
  if (!user.id) throw new PanelAuthError('auth_error', 502);
  return { userId: user.id, email: user.email || email, accessToken: payload.access_token || '' };
}

/* نقش‌های کاربر از جدول user_roles؛ اگر اسکیما اجرا نشده باشد، خطا برمی‌گردد. */
export async function rolesOf(userId) {
  const db = createPanelDb({ key: panelConfig().serviceKey });
  const links = await db.select('user_roles', { select: 'role_id', filter: { user_id: userId } });
  const roleIds = (links || []).map((row) => row.role_id).filter(Boolean);
  if (!roleIds.length) return [];
  const roles = await db.select('roles', { select: 'key', filter: { id: roleIds } });
  return (roles || []).map((row) => row.key).filter(Boolean);
}

/* همهٔ کارهایی که نقش‌های کاربر اجازه می‌دهند. */
export function capabilitiesOf(roles) {
  const caps = new Set();
  if (!Array.isArray(roles)) return caps;
  for (const role of roles) {
    for (const cap of ROLE_CAPABILITIES[role] || []) caps.add(cap);
  }
  return caps;
}

export function can(roles, capability) {
  return capabilitiesOf(roles).has(capability);
}

export function isStaff(roles) {
  return capabilitiesOf(roles).size > 0;
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

/* کوکی نشست: base64url(JSON) + امضای HMAC؛ بدون وضعیت سمت سرور. */
export function issueSessionCookie({ userId, email, roles }) {
  const { secret } = panelConfig();
  if (!secret) throw new PanelAuthError('not_configured', 503);

  const payload = Buffer.from(JSON.stringify({
    sub: userId,
    email,
    roles,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  })).toString('base64url');

  const token = `${payload}.${sign(payload, secret)}`;
  return {
    name: SESSION_COOKIE,
    value: token,
    header: `${SESSION_COOKIE}=${token}; Path=/panel; HttpOnly; SameSite=Strict; Secure; Max-Age=${SESSION_TTL_SECONDS}`,
  };
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/panel; HttpOnly; SameSite=Strict; Secure; Max-Age=0`;
}

export function readSession(cookieHeader) {
  const { secret } = panelConfig();
  const raw = String(cookieHeader || '').match(new RegExp(`(?:^|; )${SESSION_COOKIE}=([^;]*)`));
  if (!raw || !secret) return null;

  const token = decodeURIComponent(raw[1]);
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = sign(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let data;
  try { data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
  if (!data || !data.sub || !data.exp || data.exp < Date.now()) return null;
  return data;
}
