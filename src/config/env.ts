/**
 * Build-time environment selection.
 *
 * Values come from `.env` via react-native-dotenv (`@env`):
 *   - APP_MODE=production   → PROD_API_BASE_URL (live API, even in a Metro debug build)
 *   - APP_MODE=development  → local selorg-service (host resolution in `./config`)
 *   - APP_MODE unset        → release uses production, debug uses local
 */
import {
  API_BASE_URL as ENV_API_BASE_URL,
  APP_MODE as ENV_APP_MODE,
  PROD_API_BASE_URL as ENV_PROD_API_BASE_URL,
} from '@env';
import {brand} from '../brand';

export type AppMode = 'development' | 'production';

/** Source default stays empty so tests keep the __DEV__ fallback. `.env` supplies the override. */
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

function readEnvMode(value: string | undefined): AppMode | '' {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'development' || raw === 'production') {
    return raw;
  }
  return '';
}

function trimUrl(value: string | undefined): string {
  return typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
}

export const APP_MODE: AppMode = resolveAppMode(
  typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  readEnvMode(ENV_APP_MODE),
);

export const IS_PRODUCTION = APP_MODE === 'production';

// Selorg: https://api.selorg.com (unchanged). Other brands use their own host.
const PROD_ORIGIN_FALLBACK = brand.api.prodOriginFallback;

/**
 * A non-Selorg build must never call Selorg servers, even if its env file is
 * wrong. Exported for tests; returns the URL unchanged when it is allowed.
 */
export function assertBrandApiIsolation(url: string, brandId: string = brand.id): string {
  if (brandId !== 'selorg' && /(^|[/.@])selorg\.com\b/i.test(url)) {
    throw new Error(`${brandId} build refused a Selorg host: ${url}`);
  }
  return url;
}
const PROD_BASE_FALLBACK = `${PROD_ORIGIN_FALLBACK}/api/v1/hhd`;

/**
 * HHD auth is mounted at /api/v1/hhd. A base that stops at /api/v1 posts to
 * /api/v1/auth/send-otp, which the API answers with
 * "Route #/api/v1/auth/send-otp not found".
 */
export function ensureHhdApiBase(url: string): string {
  const trimmed = trimUrl(url);
  if (!trimmed) {
    return PROD_BASE_FALLBACK;
  }
  if (/\/api\/v1\/hhd$/i.test(trimmed)) {
    return trimmed;
  }
  if (/\/api\/v1$/i.test(trimmed)) {
    return `${trimmed}/hhd`;
  }
  return trimmed;
}

/** HSD/HHD routes are mounted at /api/v1/hhd. */
export const PROD_API_BASE_URL = assertBrandApiIsolation(
  ensureHhdApiBase(
    trimUrl(ENV_PROD_API_BASE_URL) || trimUrl(ENV_API_BASE_URL) || PROD_BASE_FALLBACK,
  ),
);

/** Production backend origin (selorg-service behind https://api.selorg.com). */
export const PROD_API_ORIGIN = (() => {
  const match = PROD_API_BASE_URL.match(/^(https?:\/\/[^/]+)/i);
  return match?.[1] || PROD_ORIGIN_FALLBACK;
})();
