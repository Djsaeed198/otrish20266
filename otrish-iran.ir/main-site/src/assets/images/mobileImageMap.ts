import heroVienna from './hero_vienna_skyline_1794833632801.webp';
import heroViennaMobile from './hero_vienna_skyline_1794833632801-mobile.webp';
import viennaTram from './vienna_tram_street_1794833632831.webp';
import viennaTramMobile from './vienna_tram_street_1794833632831-mobile.webp';
import viennaUniversity from './vienna_university_arch_1794833632374.webp';
import viennaUniversityMobile from './vienna_university_arch_1794833632374-mobile.webp';
import grazSkyline from './austria_graz_skyline_1794833632938.webp';
import grazSkylineMobile from './austria_graz_skyline_1794833632938-mobile.webp';

const MOBILE_IMAGE_BY_SRC: Record<string, string> = {
  [heroVienna]: heroViennaMobile,
  [viennaTram]: viennaTramMobile,
  [viennaUniversity]: viennaUniversityMobile,
  [grazSkyline]: grazSkylineMobile,
};

/** نسخهٔ سبک موبایل تصاویر شاخص صفحهٔ اصلی؛ در صورت نبود، تصویر اصلی برگردانده می‌شود. */
export function getMobileImageSrc(src: string): string {
  return MOBILE_IMAGE_BY_SRC[src] ?? src;
}
