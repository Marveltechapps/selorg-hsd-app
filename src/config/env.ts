/**
 * Build-time environment selection.
 *
 * This app has no dotenv babel plugin (`babel.config.js` loads only the RN
 * preset), so the mode is resolved here instead of from `.env`:
 *   - release build  → production API at https://api.selorg.com
 *   - debug build    → local selorg-service (host resolution in `./config`)
 *
 * Set `APP_MODE_OVERRIDE` to 'production' to hit the production API from a
 * debug/Metro build, or to 'development' to keep local hosts in a release build.
 */
import * as active from '../brands/active.generated';

const ACTIVE_BRAND_KEY: string = active.ACTIVE_BRAND_KEY;
const ACTIVE_BRAND_API_ORIGIN: string | undefined = (active as {ACTIVE_BRAND_API_ORIGIN?: string}).ACTIVE_BRAND_API_ORIGIN;

export type AppMode = 'development' | 'production';

const APP_MODE_OVERRIDE: AppMode | '' = '';

export const APP_MODE: AppMode =
  APP_MODE_OVERRIDE || (__DEV__ ? 'development' : 'production');

export const IS_PRODUCTION = APP_MODE === 'production';

const SELORG_PROD_API_ORIGIN = 'https://api.selorg.com';

/**
 * Production backend origin. Selorg: https://api.selorg.com. A partner brand: the origin
 * scripts/select-brand.js read from env/<brand>/.env — never Selorg's.
 */
export const PROD_API_ORIGIN = partnerOriginOrThrow(ACTIVE_BRAND_KEY, ACTIVE_BRAND_API_ORIGIN);

export function partnerOriginOrThrow(brandKey: string, origin: string | undefined): string {
  if (brandKey === 'selorg') {
    return SELORG_PROD_API_ORIGIN;
  }
  const value = (origin || '').trim();
  if (!/^https:\/\//i.test(value) || /(^|\.)selorg\.(com|in)$/i.test(value.replace(/^https:\/\//i, '').split(/[/:]/)[0])) {
    throw new Error(`[env] No valid API origin for brand "${brandKey}". Run: npm run brand:${brandKey}`);
  }
  return value;
}

/** HSD/HHD routes are mounted at /api/v1/hhd. */
export const PROD_API_BASE_URL = `${PROD_API_ORIGIN}/api/v1/hhd`;
