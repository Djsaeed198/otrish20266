/* رندر یک مسیر SPA برای خزندهٔ سئو.
   بستهٔ ESM اپ از پوشهٔ کش import می‌شود تا chunkهای lazy هم با Node
   حل شوند؛ DOM با jsdom ساخته می‌شود و HTML نهایی برگردانده می‌شود. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const [, , pageUrl, bundleFile, shellFile] = process.argv;
const nodeFetch = globalThis.fetch;
if (process.env.SEO_RENDER_DEBUG) {
  process.on('unhandledRejection', (error) => console.error('[rej]', error?.stack || error));
  process.on('uncaughtException', (error) => console.error('[exc]', error?.stack || error));
}
const shell = fs.readFileSync(shellFile, 'utf8');
const virtualConsole = new VirtualConsole();
if (process.env.SEO_RENDER_DEBUG) {
  virtualConsole.on('error', (...args) => console.error('[c]', ...args));
  virtualConsole.on('jsdomError', (error) => console.error('[j]', error.message));
}

const dom = new JSDOM(shell, { url: pageUrl, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
const { window } = dom;
window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
window.scrollTo = () => {};
window.alert = () => {};
window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
window.navigator.serviceWorker = { register: () => Promise.resolve({ scope: '/' }) };
window.navigator.clipboard = { writeText: () => Promise.resolve() };
window.requestIdleCallback = (fn) => setTimeout(fn, 0);
window.fetch = async (input, init) => {
  try {
    const target = typeof input === 'string' ? new URL(input, pageUrl).href : input;
    if (process.env.SEO_RENDER_DEBUG) console.error('[f]', String(target).slice(0, 160));
    return await nodeFetch(target, init);
  } catch {
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  }
};

/* اپ در سطح ماژول به این‌ها تکیه می‌کند؛ پیش از import ست می‌شوند. */
const globals = ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'IntersectionObserver', 'ResizeObserver', 'DOMParser', 'Image', 'XMLHttpRequest', 'FormData', 'Blob', 'FileReader', 'CSS'];
for (const key of globals) {
  if (window[key] === undefined) continue;
  try {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
  } catch { /* فقط خواندنی */ }
}
globalThis.self = window;
globalThis.fetch = window.fetch;

try {
  await import(pathToFileURL(bundleFile).href);
} catch (error) {
  console.error('[import]', error.message);
}

/* تا پایدارشدن محتوای اصلی صبر می‌کنیم؛ تا ۹ ثانیه. محتوای بعضی
   مسیرها بعد از یک fetch کوتاه می‌آید و پوستهٔ ناوبری زودتر از آن
   پایدار می‌شود؛ پس وجود H1 هم شرط پایان است. */
const started = Date.now();
let lastLength = -1;
let stable = 0;
while (Date.now() - started < 6_000) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const text = (window.document.body?.textContent || '').replace(/\s+/g, ' ').trim();
  const length = text.length;
  const hasH1 = Boolean(window.document.querySelector('h1'));
  if (length > 1_200 && hasH1 && length === lastLength) stable += 1;
  else stable = 0;
  lastLength = length;
  /* با رسیدن به محتوای پایدار زودتر تمام می‌شود (کوتاه‌ترین زمان ~۵۰۰ms). */
  if (stable >= 2 && Date.now() - started > 350) break;
}
const text = (window.document.body?.textContent || '').replace(/\s+/g, ' ').trim();
process.stdout.write('___RESULT___' + JSON.stringify({
  words: text ? text.split(' ').length : 0,
  h1: (window.document.querySelector('h1')?.textContent || '').trim(),
  html: window.document.documentElement.outerHTML
}) + '\n');
window.close();
process.exit(0);
