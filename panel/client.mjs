/**
 * کلاینت پنل روی Supabase Data API (REST) — بدون درایور Postgres.
 *
 * چرا REST و نه اتصال مستقیم؟ تست فاز ۱ نشان داد DNS سرور چابکان هر نام
 * خارجی را به IP خودش نگاشت می‌کند و پورت ۶۵۴۳ با نام هاست جواب نمی‌دهد؛
 * در حالی که HTTPS کامل کار می‌کند. پس تنها مسیر پایدار از چابکان همین است.
 *
 * کلید service_role فقط سمت سرور خوانده می‌شود و هرگز لاگ یا به مرورگر فرستاده
 * نمی‌شود. همهٔ توابع خطاها را به شکل DataApiError برمی‌گردانند.
 */

const DEFAULT_TIMEOUT = 12000;

export class DataApiError extends Error {
  constructor(message, { status, code, details, hint, cause } = {}) {
    super(message);
    this.name = 'DataApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.hint = hint;
    if (cause) this.cause = cause;
  }
}

function encodeFilter(filter = {}) {
  const params = [];
  for (const [column, raw] of Object.entries(filter)) {
    if (raw === undefined) continue;
    if (raw === null) {
      params.push(`${column}=is.null`);
    } else if (Array.isArray(raw)) {
      const list = raw.map((value) => String(value).replace(/[(),]/g, '')).join(',');
      params.push(`${column}=in.(${list})`);
    } else if (typeof raw === 'object') {
      for (const [operator, value] of Object.entries(raw)) {
        if (value === undefined) continue;
        const safe = operator === 'like' || operator === 'ilike' ? value : String(value).replace(/[(),]/g, '');
        params.push(`${column}=${operator}.${safe}`);
      }
    } else {
      params.push(`${column}=eq.${String(raw).replace(/[(),]/g, '')}`);
    }
  }
  return params;
}

export function createPanelDb(options = {}) {
  const baseUrl = (options.url || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const apiKey = options.key || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT;
  const retries = options.retries ?? 2;

  if (!baseUrl || !apiKey) {
    throw new DataApiError('SUPABASE_URL یا SUPABASE_SERVICE_ROLE_KEY تنظیم نشده است');
  }

  async function request(path, { method = 'GET', body, headers = {}, prefer, retry = retries } = {}) {
    const url = baseUrl + path;
    const attempt = async (left) => {
      let response;
      try {
        response = await fetch(url, {
          method,
          headers: {
            apikey: apiKey,
            Authorization: `Bearer ${apiKey}`,
            Accept: 'application/json',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(prefer ? { Prefer: prefer } : {}),
            ...headers,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (left > 0) return attempt(left - 1);
        throw new DataApiError(`دسترسی به Data API ممکن نشد: ${error.name}`, { cause: error });
      }

      const text = await response.text();
      let payload = null;
      if (text) {
        try { payload = JSON.parse(text); } catch { payload = text; }
      }

      if (response.ok) return payload;

      const serverError = response.status >= 500 || response.status === 429;
      if (serverError && left > 0) {
        await new Promise((resolve) => setTimeout(resolve, 250 * (retries - left + 1)));
        return attempt(left - 1);
      }

      const message = (payload && payload.message) || response.statusText || 'Data API error';
      throw new DataApiError(message, {
        status: response.status,
        code: payload && payload.code,
        details: payload && payload.details,
        hint: payload && payload.hint,
      });
    };

    return attempt(retry);
  }

  function query(table, { select = '*', filter, order, limit, offset, single } = {}) {
    const params = [`select=${encodeURIComponent(select)}`, ...encodeFilter(filter)];
    if (order) params.push(`order=${encodeURIComponent(order)}`);
    if (limit !== undefined) params.push(`limit=${Number(limit)}`);
    if (offset !== undefined) params.push(`offset=${Number(offset)}`);
    const path = `/rest/v1/${table}?${params.join('&')}`;
    const prefer = single ? 'application/vnd.pgrst.object+json' : undefined;
    return request(path, { prefer });
  }

  return {
    url: baseUrl,

    /* خواندن؛ filter نمونه: { status: 'open', priority: { gte: 1 }, id: ['a','b'] } */
    select: (table, options = {}) => query(table, options),

    async count(table, filter = {}) {
      const params = ['select=id', ...encodeFilter(filter)];
      const response = await fetch(`${baseUrl}/rest/v1/${table}?${params.join('&')}`, {
        method: 'HEAD',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          Prefer: 'count=exact',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        throw new DataApiError('count failed', { status: response.status });
      }
      const range = response.headers.get('content-range') || '';
      const total = Number(range.split('/')[1]);
      return Number.isFinite(total) ? total : 0;
    },

    insert: (table, rows, { onConflict, returning = true } = {}) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const suffix = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
      const prefer = [returning ? 'return=representation' : 'return=minimal', onConflict ? 'resolution=merge-duplicates' : '']
        .filter(Boolean)
        .join(',');
      return request(`/rest/v1/${table}${suffix}`, { method: 'POST', body: list, prefer });
    },

    update: (table, filter, patch, { returning = true } = {}) =>
      request(`/rest/v1/${table}?${encodeFilter(filter).join('&')}`, {
        method: 'PATCH',
        body: patch,
        prefer: returning ? 'return=representation' : 'return=minimal',
      }),

    remove: (table, filter) =>
      request(`/rest/v1/${table}?${encodeFilter(filter).join('&')}`, { method: 'DELETE', prefer: 'return=minimal' }),

    rpc: (fn, args = {}) => request(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args }),

    /* سلامت: Data API پاسخ می‌دهد؟ اسکیما اجرا شده؟ */
    async health() {
      const result = { api: false, schema: false, tables: null };
      try {
        await request('/rest/v1/', { retry: 0 });
        result.api = true;
      } catch (error) {
        if (error.status === 401 || error.status === 404) result.api = true;
        else throw error;
      }
      try {
        const rows = await query('roles', { select: 'key' });
        result.schema = true;
        result.tables = Array.isArray(rows) ? rows.length : null;
      } catch (error) {
        if (!(error.status === 404 || error.code === '42P01' || error.code === 'PGRST205')) throw error;
        result.schemaError = error.message;
      }
      return result;
    },
  };
}

/* نمونهٔ پیکربندی درست env برای سرور:
     SUPABASE_URL=https://ocaatstntgitehlfcodm.supabase.co
     SUPABASE_SERVICE_ROLE_KEY=...   ← فقط در Environment چابکان
*/
