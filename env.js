/**
 * خواندن فایل‌های تنظیمات در کنار سرور (بدون وابستگی خارجی)
 * متغیرهایی که از قبل توسط هاست تعریف شده باشند، بازنویسی نمی‌شوند.
 *
 * دو نام خوانده می‌شود: «.env» برای اجرای محلی و «admin.env» برای سرورهایی که
 * فایل‌های نقطه‌دار را در بستهٔ انتشار نگه نمی‌دارند (مثل چابکان).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

for (const name of ['.env', 'admin.env']) {
  const file = path.join(here, name);
  if (!fs.existsSync(file)) continue;

  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
