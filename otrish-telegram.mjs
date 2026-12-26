/* ربات ساده و اختصاصی تلگرام اتریش‌نشین (otrish-iran.ir)
   -----------------------------------------------------------------
   پاسخ خودکار به پیام‌های خصوصی ربات با محتوای همان صفحه‌های سایت.

   متغیرهای محیطی (در .secrets/telegram.env یا پنل سرور):
     TELEGRAM_BOT_TOKEN       توکن ربات از @BotFather (الزامی)
     TELEGRAM_ADMIN_CHAT_ID   شناسهٔ چت عددی مدیر برای دریافت پیام‌های ناشناس (اختیاری)
     TELEGRAM_WEBHOOK_SECRET  رمز هدر وبهوک (اختیاری؛ پیش‌فرض از توکن ساخته می‌شود)
     TELEGRAM_WEBHOOK_URL     نشانی وبهوک (اختیاری؛ پیش‌فرض https://otrish-iran.ir/api/telegram/webhook)

   نکته: ربات فقط پیام‌های خصوصیِ خودِ ربات را می‌بیند. برای پاسخ خودکار به
   پیام‌های حساب شخصی، همان ربات را در Telegram Business به حساب وصل کنید.
*/
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://otrish-iran.ir';
const WEBHOOK_PATH = '/api/telegram/webhook';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadServices() {
  const candidates = [
    path.join(__dirname, 'otrish-iran.ir', 'telegram-services.json'),
    path.join(__dirname, 'telegram-services.json'),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')) || [];
    } catch (error) {
      console.warn('[telegram] خواندن خدمات ناموفق بود:', error.message);
    }
  }
  return [];
}
const SERVICES = loadServices();

const MENU = {
  paths: '🛂 مسیرهای اقامت',
  settle: '📄 خدمات استقرار',
  tools: '🧮 ابزارهای محاسبه',
  assess: '✅ ارزیابی رایگان',
  contact: '💬 تماس با ما',
};

const MAIN_KEYBOARD = {
  keyboard: [
    [{ text: MENU.paths }, { text: MENU.settle }],
    [{ text: MENU.tools }, { text: MENU.assess }],
    [{ text: MENU.contact }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'پیام یا پرسش خود را بنویسید…',
};

const COMMANDS = [
  { command: 'start', description: 'شروع و منوی اصلی' },
  { command: 'services', description: 'مسیرهای اقامت و خدمات استقرار' },
  { command: 'tools', description: 'ابزارها و ماشین‌حساب‌های رایگان' },
  { command: 'assessment', description: 'ارزیابی رایگان شرایط اقامت' },
  { command: 'contact', description: 'راه‌های ارتباط با ما' },
  { command: 'help', description: 'راهنما' },
];

const TOOLS = [
  ['امتیاز کارت RWR', '/tools/امتیاز-کارت-rwr'],
  ['حقوق ناخالص به خالص ۲۰۲۶', '/tools/حقوق-ناخالص-به-خالص'],
  ['تمکن مالی ۲۰۲۶', '/tools/تمکن-مالی'],
  ['سقف اجاره', '/tools/سقف-اجاره'],
  ['چک‌لیست مدارک اقامت', '/tools/چک‌لیست-مدارک-اقامت'],
];

function botToken() { return String(process.env.TELEGRAM_BOT_TOKEN || '').trim(); }
function adminChatId() { return String(process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim(); }
function webhookSecret() {
  const custom = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  if (custom) return custom;
  const token = botToken();
  if (!token) return '';
  return crypto.createHash('sha256').update('otrish-telegram:' + token).digest('hex').slice(0, 48);
}
function webhookUrl() {
  const custom = String(process.env.TELEGRAM_WEBHOOK_URL || '').trim();
  return custom || (SITE + WEBHOOK_PATH);
}

export function telegramConfigured() { return !!botToken(); }

function escHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function normalize(text) {
  return String(text || '')
    .replace(/[يى]/g, 'ی').replace(/[ك]/g, 'ک')
    .replace(/[\u200c\u200e\u200f\u202a-\u202e]/g, ' ')
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function abs(linkPath) {
  try { return new URL(linkPath, SITE + '/').href; } catch { return SITE + linkPath; }
}

function link(url, label) {
  return '<a href="' + escHtml(url) + '">' + escHtml(label) + '</a>';
}

function toFa(value) {
  const digits = '۰۱۲۳۴۵۶۷۸۹';
  return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}

function welcomeText(name) {
  const hi = name ? ('سلام ' + escHtml(name) + ' عزیز 👋') : 'سلام 👋';
  return hi + '\n' +
    'به ربات رسمی اتریش‌نشین خوش آمدید.\n\n' +
    'اینجا می‌توانید پاسخ پرسش‌های خود را دربارهٔ اقامت، کار و زندگی در اتریش بگیرید.\n\n' +
    'از دکمه‌های پایین استفاده کنید یا نام موضوع را بنویسید (مثلاً «کارت آبی» یا «تمکن مالی»).';
}

function servicesText(kind) {
  const list = SERVICES.filter((s) => s.kind === kind);
  const title = kind === 'immigration' ? '🛂 مسیرهای اقامت و کار در اتریش' : '📄 خدمات استقرار در اتریش';
  return '<b>' + title + '</b> (' + toFa(list.length) + ' مورد)\n\n' +
    list.map((s) => '• ' + link(s.url, s.title)).join('\n') +
    '\n\nبرای توضیح هر مسیر، نام آن را بنویسید یا روی عنوان بزنید.';
}

function toolsText() {
  return '<b>🧮 ابزارهای محاسبهٔ رایگان اتریش‌نشین</b>\n\n' +
    TOOLS.map(([label, toolPath]) => '• ' + link(abs(toolPath), label)).join('\n') +
    '\n\nهمهٔ ابزارها بدون ثبت‌نام: ' + link(SITE + '/tools', 'جعبه‌ابزار اتریش') + '\n' +
    'شرایط خود را هم می‌توانید رایگان بسنجید: ' + link(SITE + '/assessment/', 'ارزیابی رایگان اقامت');
}

function assessText() {
  return '<b>✅ ارزیابی رایگان شرایط اقامت</b>\n\n' +
    'در حدود ۲ دقیقه چند پرسش کوتاه را پاسخ دهید تا مسیر مناسب و وضعیت تقریبی پروندهٔ خود را ببینید.\n\n' +
    link(SITE + '/assessment/', 'شروع ارزیابی رایگان ←');
}

function contactText() {
  return '<b>💬 راه‌های ارتباط با اتریش‌نشین</b>\n\n' +
    '• فرم تماس سایت: ' + link(SITE + '/contact', 'otrish-iran.ir/contact') + '\n' +
    '• تلگرام: @OTRISH_IRAN\n' +
    '• اینستاگرام: @otrish__iran\n' +
    '• ایمیل: otrish.neshin@gmail.com\n' +
    '• واتساپ: +43 688 9763 256\n\n' +
    'اگر پرسش شما دربارهٔ پروندهٔ شخصی است، همین‌جا بنویسید تا مشاور بررسی کند.';
}

function serviceReply(s) {
  return '<b>' + link(s.url, s.title) + '</b>\n\n' +
    escHtml(s.summary) + '\n\n' +
    '⏱ مدت زمان معمول بررسی: ' + escHtml(s.time) + '\n' +
    '🔑 شرط کلیدی: ' + escHtml(s.min) + '\n\n' +
    'مراحل، چک‌لیست مدارک و پرسش‌های پرتکرار را در همین صفحه ببینید. ' +
    'برای سنجش شرایط خود هم ' + link(SITE + '/assessment/', 'ارزیابی رایگان') + ' را پر کنید.';
}

function matchService(text) {
  const t = normalize(text);
  if (!t) return null;
  let best = null;
  let bestScore = 0;
  for (const s of SERVICES) {
    let score = 0;
    for (const key of s.keys || []) {
      const k = normalize(key);
      if (k && t.includes(k)) score = Math.max(score, k.length);
    }
    if (score > bestScore) { best = s; bestScore = score; }
  }
  return best;
}

function isGreeting(t) {
  return /^(سلام|درود|سلم|hi|hello|hey|وقت بخیر|روز بخیر|شب بخیر|صبح بخیر)[\s!.,،؟?]*$/i.test(t) ||
    /^(سلام|درود|hi|hello)\s+(دوست|عزیز|خانم|آقا)/i.test(t);
}

function isThanks(t) {
  return /^(ممنون|ممنونم|مرسی|سپاس|سپاسگزارم|تشکر|متشکرم|دمت گرم|thanks|thank you)[\s!.,،؟?]*$/i.test(t);
}

function listReply(kind) {
  return {
    text: servicesText(kind),
    inline: [
      [{ text: '✅ ارزیابی رایگان شرایط', url: SITE + '/assessment/' }],
      [{ text: '📋 همهٔ خدمات و مهاجرت', url: abs('/service') }],
    ],
  };
}

/* پاسخ متنی یک پیام؛ خروجی شیء است تا در تست هم بدون شبکه قابل بررسی باشد. */
export function buildReply(rawText, opts = {}) {
  const text = String(rawText || '').trim();
  const t = normalize(text);
  const name = String(opts.name || '').trim();
  const adminConfigured = !!opts.adminConfigured;
  const menuMap = {
    [normalize(MENU.paths)]: 'paths',
    [normalize(MENU.settle)]: 'settle',
    [normalize(MENU.tools)]: 'tools',
    [normalize(MENU.assess)]: 'assess',
    [normalize(MENU.contact)]: 'contact',
  };

  if (!text) return { text: welcomeText(name), keyboard: true };

  if (menuMap[t]) {
    const action = menuMap[t];
    if (action === 'paths') return listReply('immigration');
    if (action === 'settle') return listReply('service');
    if (action === 'tools') return { text: toolsText(), inline: [[{ text: '🧮 جعبه‌ابزار اتریش', url: SITE + '/tools' }]] };
    if (action === 'assess') return { text: assessText(), inline: [[{ text: 'شروع ارزیابی رایگان', url: SITE + '/assessment/' }]] };
    return { text: contactText(), inline: [[{ text: 'فرم تماس سایت', url: SITE + '/contact' }]] };
  }

  const cmd = t.split(' ')[0].replace(/@[\w_]+$/, '');
  if (cmd === '/start') return { text: welcomeText(name), keyboard: true };
  if (cmd === '/help') {
    return {
      text: '<b>راهنمای ربات اتریش‌نشین</b>\n\n' +
        '• نام هر موضوع را بنویسید تا راهنمای همان را بفرستم (مثلاً «کارت آبی»، «تمکن مالی»، «بیمه»).\n' +
        '• با دکمه‌های پایین فهرست مسیرها، ابزارها و راه‌های تماس را ببینید.\n' +
        '• دستورها: /services ، /tools ، /assessment ، /contact\n\n' +
        'پاسخ‌های این ربات عمومی است، نه مشاورهٔ حقوقی؛ شرایط هر پرونده متفاوت است.',
      keyboard: true,
    };
  }
  if (cmd === '/services') {
    return {
      text: servicesText('immigration') + '\n\n' + servicesText('service'),
      inline: [[{ text: '✅ ارزیابی رایگان شرایط', url: SITE + '/assessment/' }]],
    };
  }
  if (cmd === '/tools') return { text: toolsText(), inline: [[{ text: '🧮 جعبه‌ابزار اتریش', url: SITE + '/tools' }]] };
  if (cmd === '/assessment') return { text: assessText(), inline: [[{ text: 'شروع ارزیابی رایگان', url: SITE + '/assessment/' }]] };
  if (cmd === '/contact') return { text: contactText(), inline: [[{ text: 'فرم تماس سایت', url: SITE + '/contact' }]] };

  if (isGreeting(t)) return { text: welcomeText(name), keyboard: true };
  if (isThanks(t)) {
    return { text: 'خواهش می‌کنم 🙏 اگر پرسش دیگری دربارهٔ اقامت، کار یا زندگی در اتریش داشتید، همین‌جا بنویسید.', keyboard: true };
  }

  const svc = matchService(text);
  if (svc) {
    return {
      text: serviceReply(svc),
      inline: [
        [{ text: 'مشاهدهٔ صفحهٔ کامل', url: svc.url }],
        [{ text: '✅ ارزیابی رایگان شرایط', url: SITE + '/assessment/' }],
      ],
    };
  }

  const tail = adminConfigured
    ? 'پیام شما برای مشاور ارسال شد؛ در اولین فرصت پاسخ داده می‌شود.'
    : 'برای پاسخ مشاور، از فرم تماس یا ارزیابی رایگان استفاده کنید.';
  return {
    text: 'پیام شما دریافت شد ✅\n\n' +
      'اگر پرسش شما دربارهٔ اقامت، کار یا زندگی در اتریش است، نام موضوع را بنویسید (مثلاً «کارت آبی»، «تمکن مالی»، «بیمه»).\n\n' +
      'راه‌های ارتباط مستقیم:\n' +
      '• ' + link(SITE + '/assessment/', 'ارزیابی رایگان شرایط') + '\n' +
      '• ' + link(SITE + '/contact', 'فرم تماس') + '\n' +
      '• تلگرام: @OTRISH_IRAN\n\n' + tail,
    forwardToAdmin: true,
  };
}

/* ---------- ارتباط با API تلگرام ---------- */
async function tg(method, payload) {
  const token = botToken();
  if (!token) return { ok: false, description: 'TELEGRAM_BOT_TOKEN تنظیم نشده است' };
  try {
    const res = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload || {}),
      signal: AbortSignal.timeout(15000),
    });
    let data = null;
    try { data = await res.json(); } catch { /* پاسخ غیر JSON */ }
    if (!res.ok || !data || data.ok === false) {
      console.warn('[telegram] ' + method + ' failed:', res.status, data && data.description ? data.description : '');
      return data || { ok: false, status: res.status };
    }
    return data;
  } catch (error) {
    console.warn('[telegram] ' + method + ' error:', error && error.message ? error.message : String(error));
    return { ok: false };
  }
}

export async function processTelegramUpdate(update) {
  const msg = update && (update.message || update.edited_message);
  if (!msg || !msg.chat || msg.chat.type !== 'private' || typeof msg.text !== 'string') return;
  const chatId = msg.chat.id;
  const from = msg.from || {};
  const text = msg.text.trim();
  const admin = adminChatId();
  const adminTarget = /^-?\d+$/.test(admin) ? Number(admin) : admin;

  /* دستور مدیر برای پاسخ دستی به یک کاربر: /reply <chatId> <متن> */
  if (admin && String(chatId) === admin) {
    const m = text.match(/^\/reply\s+(-?\d+)\s+([\s\S]+)$/i);
    if (m) {
      const sent = await tg('sendMessage', { chat_id: Number(m[1]), text: '💬 پاسخ مشاور اتریش‌نشین:\n\n' + m[2].trim() });
      await tg('sendMessage', { chat_id: chatId, text: sent && sent.ok ? '✅ پاسخ برای کاربر ارسال شد.' : '⚠️ ارسال پاسخ ناموفق بود.' });
      return;
    }
  }

  const reply = buildReply(text, { name: from.first_name || '', adminConfigured: !!admin });
  const payload = {
    chat_id: chatId,
    text: reply.text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (reply.keyboard) payload.reply_markup = MAIN_KEYBOARD;
  else if (reply.inline) payload.reply_markup = { inline_keyboard: reply.inline };
  await tg('sendMessage', payload);

  if (reply.forwardToAdmin && admin) {
    const who = [from.first_name, from.last_name].filter(Boolean).join(' ') || 'کاربر';
    const uname = from.username ? '@' + from.username : 'بدون نام کاربری';
    await tg('sendMessage', {
      chat_id: adminTarget,
      text: '📩 پیام تازهٔ ربات\n' +
        'از: ' + who + ' (' + uname + ')\n' +
        'شناسهٔ چت: ' + chatId + '\n\n' +
        text.slice(0, 1500) + '\n\n' +
        'برای پاسخ همین‌جا بنویسید:\n/reply ' + chatId + ' متن پاسخ',
      disable_web_page_preview: true,
    });
  }
}

/* مسیر Express: POST /api/telegram/webhook */
export function handleTelegramWebhook(req, res) {
  if (!botToken()) return res.status(503).json({ ok: false, error: 'telegram_not_configured' });
  const secret = webhookSecret();
  const got = String(req.headers['x-telegram-bot-api-secret-token'] || '');
  if (secret && got !== secret) return res.status(401).json({ ok: false, error: 'bad_secret' });
  res.status(200).json({ ok: true });
  const update = req.body && typeof req.body === 'object' ? req.body : null;
  if (update) {
    setImmediate(() => {
      processTelegramUpdate(update).catch((error) => console.warn('[telegram] update failed:', error && error.message));
    });
  }
}

/* ثبت وبهوک و منوی دستورها هنگام بالا آمدن سرور */
export async function initTelegramBot() {
  if (!botToken()) {
    console.log('[telegram] خاموش: TELEGRAM_BOT_TOKEN تنظیم نشده است');
    return { ok: false, skipped: 'not_configured' };
  }
  const url = webhookUrl();
  const hook = await tg('setWebhook', {
    url,
    secret_token: webhookSecret(),
    allowed_updates: ['message', 'edited_message'],
    drop_pending_updates: false,
  });
  await tg('setMyCommands', { commands: COMMANDS });
  if (hook && hook.ok) console.log('[telegram] ربات فعال شد؛ وبهوک: ' + url);
  else console.warn('[telegram] ثبت وبهوک ناموفق بود:', hook && hook.description ? hook.description : '');
  return hook;
}

/* فقط برای تست/عیب‌یابی: /api/telegram/health */
export function telegramStatus() {
  return {
    configured: !!botToken(),
    adminForward: !!adminChatId(),
    webhook: webhookUrl(),
  };
}
