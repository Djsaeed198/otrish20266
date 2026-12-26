/* تنظیم مرکزی دامنهٔ اتریش‌نشین: تنها منبع حقیقت برای میزبان رسمی.
   همهٔ canonical، og:url، داده‌های ساختاری و نقشهٔ سایت باید از SITE_ORIGIN
   (بدون www) ساخته شوند. دامنهٔ www فقط با ۳۰۱ به همین میزبان می‌رود. */
export const SITE_HOST = 'otrish-iran.ir';
export const SITE_ORIGIN = `https://${SITE_HOST}`;
export const WWW_HOST = `www.${SITE_HOST}`;
export const WWW_ORIGIN = `https://${WWW_HOST}`;

/* نام قدیمی که در کد اخبار استفاده می‌شد؛ همان دامنهٔ رسمی. */
export const NEWS_SITE = SITE_ORIGIN;
