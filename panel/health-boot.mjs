/**
 * تأیید اتصال پنل در زمان راه‌اندازی سرور.
 * یک خط در لاگ چابکان می‌نویسد: کلیدها هستند؟ Data API جواب می‌دهد؟ اسکیما اجرا شده؟
 * اگر متغیرها تنظیم نشده باشند، فقط یک خط اطلاع می‌دهد و هیچ خطایی بالا نمی‌آورد.
 */
import { createPanelDb } from './client.mjs';

export async function bootPanelHealth() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log('[panel] data api not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing)');
    return null;
  }

  try {
    const db = createPanelDb();
    const health = await db.health();
    console.log('[panel] data api ' + JSON.stringify(health));
    return health;
  } catch (error) {
    console.log(`[panel] data api failed: ${error.message}${error.status ? ' status=' + error.status : ''}`);
    return null;
  }
}
