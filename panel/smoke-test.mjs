/**
 * تست دودی پنل: Data API زیر و اسکیما اجرا شده؟
 *
 * اجرا (روی ماشینی که به Supabase دسترسی دارد یا روی چابکان):
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node panel/smoke-test.mjs
 *
 * خروجی: یک خط JSON. کد خروج ۰ یعنی هم API هم اسکیما سالم‌اند.
 */
import { createPanelDb } from './client.mjs';

const db = createPanelDb();
const health = await db.health();

console.log(JSON.stringify(health));

if (!health.api || !health.schema) {
  console.error('panel not ready: api=' + health.api + ' schema=' + health.schema);
  process.exit(1);
}

const roles = await db.select('roles', { select: 'key,label', order: 'key' });
console.log(JSON.stringify({ roles }));
