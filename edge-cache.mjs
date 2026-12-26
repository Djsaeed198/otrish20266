import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { lscache, pageCache, gzipCompress, precompressed, purgePageCache, getPageCacheStats } = require('./edge-cache.cjs');
export { lscache, pageCache, gzipCompress, precompressed, purgePageCache, getPageCacheStats };
