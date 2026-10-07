import {NativeModules, Platform} from 'react-native';
import {
  APP_MODE,
  IS_PRODUCTION,
  PROD_API_BASE_URL,
  PROD_API_ORIGIN,
} from './env';

/**
 * Dev API host:
 * - Explicit DEV_API_HOST env wins
 * - Else Metro packager host when it is a LAN address
 * - Android physical device → PC Wi-Fi address (loopback reverse is unreliable)
 * - iOS simulator → localhost
 */
const envHost =
  typeof globalThis !== 'undefined' &&
  (globalThis as {process?: {env?: Record<string, string | undefined>}}).process?.env
    ?.DEV_API_HOST;

const envPort =
  typeof globalThis !== 'undefined' &&
  (globalThis as {process?: {env?: Record<string, string | undefined>}}).process?.env
    ?.DEV_API_PORT;

const isLoopbackHost = (host: string) => {
  const h = host.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0';
};

const getMetroHost = (): string => {
  try {
    const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
    if (!scriptURL) return '';
    const match = scriptURL.match(/^https?:\/\/([^/:?#]+)/i);
    return (match?.[1] || '').trim();
  } catch {
    return '';
  }
};

const LAN_FALLBACK_HOST = '192.168.0.14';

const resolveDevApiHost = (): string => {
  const metroHost = getMetroHost();
  const fromEnv = typeof envHost === 'string' ? envHost.trim() : '';
  if (fromEnv) return fromEnv;

  // Metro on a real LAN address means the phone already reached this PC that way.
  if (metroHost && !isLoopbackHost(metroHost)) {
    return metroHost;
  }

  // Wireless ADB often loads Metro via localhost reverse, but that same reverse
  // does not deliver API traffic to port 3333. Use the PC's Wi-Fi address.
  if (Platform.OS === 'android') {
    return LAN_FALLBACK_HOST;
  }
  return 'localhost';
};

const DEV_API_HOST = resolveDevApiHost();
const DEV_API_PORT = envPort || '3333';

/**
 * On a network failure the client tries the other host once: LAN first, then
 * 127.0.0.1 while `adb reverse tcp:3333` is active.
 */
export type AppMode = 'development' | 'production';

/** 'production' hits the live API from a debug build; 'development' keeps local hosts in release. */
const APP_MODE_OVERRIDE: AppMode | '' = '';

export const APP_MODE: AppMode = APP_MODE_OVERRIDE || (__DEV__ ? 'development' : 'production');
export const IS_PRODUCTION = APP_MODE === 'production';

/** Same selorg-service origin the Picker app uses in release builds. */
export const PROD_API_ORIGIN = 'https://api.selorg.com';

let activeApiHost = DEV_API_HOST;
const fallbackApiHost = !IS_PRODUCTION && Platform.OS === 'android'
  ? isLoopbackHost(DEV_API_HOST)
    ? LAN_FALLBACK_HOST
    : '127.0.0.1'
  : null;

const devOrigin = () => `http://${activeApiHost}:${DEV_API_PORT}`;

if (__DEV__) {
  console.log('[HSD] API', `${devOrigin()}/api/v1/hhd`);
}

export const apiHost = {
  baseUrl: () =>
    IS_PRODUCTION
      ? PROD_API_BASE_URL
      : `http://${activeApiHost}:${DEV_API_PORT}/api/v1/hhd`,
  wsUrl: () =>
    IS_PRODUCTION
      ? PROD_API_ORIGIN
      : `http://${activeApiHost}:${DEV_API_PORT}`,
  /** Returns true when the host changed and the request should be retried. */
  useFallback: (): boolean => {
    // Production has a single fixed HTTPS origin — no LAN fallback to switch to.
    if (IS_PRODUCTION) {
      return false;
    }
    if (!fallbackApiHost || activeApiHost === fallbackApiHost) {
      return false;
    }
    activeApiHost = fallbackApiHost;
    return true;
  },
};

if (__DEV__) {
  // eslint-disable-next-line no-console
  console.log('[SelorgHSD] APP_MODE:', APP_MODE, 'API base URL:', apiHost.baseUrl());
}

/**
 * Environment configuration. Flip USE_MOCK to true for offline UI work.
 * Live OTP uses the same SMS providers as the Picker app via /api/v1/hhd/auth/*.
 */
export const config = {
  WS_PATH: '/hhd-socket.io',
  USE_MOCK: false,
  /**
   * When true, bag/rack/pick scans submit known-good SEED QR strings
   * (camera may read anything). Keep false for real warehouse scans.
   */
  USE_DUMMY_QR: false,
  REQUEST_TIMEOUT_MS: 15000,
  MOCK_LATENCY_MS: 450,
  HEARTBEAT_INTERVAL_MS: 30000,
} as const;

export type AppConfig = typeof config;
