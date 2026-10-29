/**
 * Build-time environment selection.
 *
 * This app has no dotenv babel plugin (`babel.config.js` loads only the RN
 * preset), so the mode is resolved here instead of from `.env`:
 *   - 'production'   → https://api.selorg.com
 *   - 'development'  → local selorg-service (host resolution in `./config`)
 *   - override ''    → release uses production, debug uses local
 *
 * Keep `APP_MODE_OVERRIDE` empty in committed source. Pointing a Metro build
 * at production must be an explicit, local-only decision (do not commit it).
 */
export type AppMode = 'development' | 'production';

/** Committed override must stay empty so `__DEV__` selects development. */
const APP_MODE_OVERRIDE: AppMode | '' = '';

/** Pure resolver — exported for regression tests. */
export function resolveAppMode(
  isDev: boolean,
  override: AppMode | '' = APP_MODE_OVERRIDE,
): AppMode {
  if (override === 'development' || override === 'production') {
    return override;
  }
  return isDev ? 'development' : 'production';
}

export const APP_MODE: AppMode = resolveAppMode(typeof __DEV__ !== 'undefined' ? __DEV__ : false);

export const IS_PRODUCTION = APP_MODE === 'production';

/** Production backend origin (selorg-service behind https://api.selorg.com). */
export const PROD_API_ORIGIN = 'https://api.selorg.com';

/** HSD/HHD routes are mounted at /api/v1/hhd. */
export const PROD_API_BASE_URL = `${PROD_API_ORIGIN}/api/v1/hhd`;
