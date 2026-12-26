/**
 * قطعات مشترک ظاهری پنل: escape، قالب صفحه، هدرهای امنیتی و CSS.
 * جدا شد تا مسیرهای ورود، پرونده و سئو بدون import چرخه‌ای از یک قالب استفاده کنند.
 */

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

const BASE_CSS = `
  :root{color-scheme:light}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;font-family:Vazirmatn,Tahoma,system-ui,sans-serif;background:#f4f1ea;color:#102a2e;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{width:100%;max-width:420px;background:#fff;border:1px solid #e3ddd3;border-radius:20px;padding:28px;box-shadow:0 10px 30px rgba(16,42,46,.06)}
  h1{margin:0 0 6px;font-size:20px}
  h2{margin:26px 0 8px;font-size:15px}
  p.lead{margin:0 0 22px;font-size:13px;line-height:1.9;color:#5a6c70}
  label{display:block;margin:14px 0 6px;font-size:12.5px;font-weight:700}
  input,select,textarea{width:100%;padding:11px 13px;border:1px solid #d9d2c6;border-radius:12px;font:inherit;background:#fbfaf7}
  input:focus,select:focus,textarea:focus{outline:2px solid #c8102e33;border-color:#c8102e}
  textarea{min-height:90px;resize:vertical}
  button{margin-top:20px;width:100%;padding:12px;border:0;border-radius:12px;background:#c8102e;color:#fff;font:inherit;font-weight:800;cursor:pointer}
  button:hover{background:#a50d26}
  .alert{margin:0 0 16px;padding:11px 13px;border-radius:12px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:12.5px;line-height:1.8}
  .ok{margin:0 0 16px;padding:12px 14px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13px;line-height:1.9}
  .muted{margin-top:18px;font-size:11.5px;color:#5a6c70;line-height:1.9}
  code{background:#f1efe9;padding:1px 5px;border-radius:6px;font-size:11px}
  .wide{max-width:860px}
  .row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
  .badge{display:inline-block;padding:2px 9px;border-radius:999px;background:#eef6f4;color:#0f766e;font-size:11px;font-weight:800}
  .grid{display:grid;gap:12px;margin-top:18px}
  .cols{display:grid;gap:0 14px;grid-template-columns:1fr 1fr}
  @media(max-width:560px){.cols{grid-template-columns:1fr}}
  .tile{display:block;border:1px solid #e3ddd3;border-radius:14px;padding:16px;background:#fbfaf7;text-decoration:none;color:inherit}
  .tile strong{display:block;font-size:14px;margin-bottom:4px}
  .tile span{font-size:12px;color:#5a6c70;line-height:1.8}
  .ghost{margin:0;width:auto;padding:8px 14px;background:#fff;color:#102a2e;border:1px solid #d9d2c6;font-size:12px}
  .err{display:block;margin-top:5px;color:#b91c1c;font-size:11.5px;font-weight:600}
  .stats{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0 4px}
  .stat{flex:1 1 130px;border:1px solid #e3ddd3;border-radius:14px;padding:13px 14px;background:#fbfaf7}
  .stat b{display:block;font-size:20px;line-height:1.4}
  .stat span{font-size:11.5px;color:#5a6c70}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}
  th,td{text-align:right;padding:8px 6px;border-bottom:1px solid #eee7dc;vertical-align:top}
  th{font-size:11px;color:#5a6c70}
  td a{color:#0f766e}
  .tag{display:inline-block;padding:1px 8px;border-radius:999px;background:#fff1f2;color:#9f1239;font-size:10.5px;font-weight:700}
  .filters{display:grid;gap:10px 12px;grid-template-columns:1fr 190px auto;align-items:end;margin:16px 0 8px}
  @media(max-width:640px){.filters{grid-template-columns:1fr}}
  .filters label{margin:0 0 5px}
  .filters button{margin:0;width:auto;padding:11px 20px}
  .chips{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 6px}
  .chip{display:inline-block;padding:5px 11px;border:1px solid #d9d2c6;border-radius:999px;background:#fff;color:#102a2e;font-size:11.5px;font-weight:600;text-decoration:none}
  .chip.on{background:#c8102e;border-color:#c8102e;color:#fff}
  .st{display:inline-block;padding:2px 9px;border-radius:999px;background:#eef2f7;color:#334155;font-size:10.5px;font-weight:700;white-space:nowrap}
  .st-draft{background:#f1efe9;color:#5a6c70}
  .st-submitted{background:#eff6ff;color:#1d4ed8}
  .st-in_review{background:#fef9c3;color:#854d0e}
  .st-awaiting_documents{background:#fff7ed;color:#9a3412}
  .st-approved{background:#ecfdf5;color:#065f46}
  .st-rejected{background:#fff1f2;color:#9f1239}
  .st-withdrawn,.st-closed{background:#f3f4f6;color:#4b5563}
  .tbl-wrap{overflow-x:auto}
  .kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}
  .kv div{border:1px solid #eee7dc;border-radius:12px;padding:10px 12px;background:#fbfaf7}
  .kv b{display:block;font-size:10.5px;color:#5a6c70;font-weight:700;margin-bottom:3px}
  .kv span{font-size:12.5px;line-height:1.8}
  td.num,th.num{font-variant-numeric:tabular-nums;white-space:nowrap}
  .empty{padding:20px;border:1px dashed #d9d2c6;border-radius:14px;text-align:center;color:#5a6c70;font-size:12.5px;line-height:1.9}
`;

export function page({ title, body, wide = false }) {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escapeHtml(title)} | پنل اتریش‌نشین</title>
<style>${BASE_CSS}</style></head>
<body><main class="card${wide ? ' wide' : ''}">${body}</main></body></html>`;
}

export function panelHeaders(res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  /* لایهٔ کش لبهٔ عمومی نباید هیچ صفحهٔ پنل را ذخیره کند. */
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
  res.setHeader('Vary', 'Cookie');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
}

export function alertBox(message, kind = 'error') {
  if (!message) return '';
  return `<p class="${kind === 'ok' ? 'ok' : 'alert'}" role="alert">${escapeHtml(message)}</p>`;
}
