import {NativeModules, Platform} from 'react-native';
import {
  APP_MODE,
  IS_PRODUCTION,
  PROD_API_BASE_URL,
  PROD_API_ORIGIN,
} from './env';
import {DEV_API_HOST as LOCAL_DEV_HOST} from './dev-host.local';
import {brand} from '../brand';

/**
 * Dev API host:
 * - Explicit DEV_API_HOST env wins
 * - Else the address in dev-host.local.ts
 * - Else Metro packager host when it is a LAN address
 * - Else localhost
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

const localDevHost = typeof LOCAL_DEV_HOST === 'string' ? LOCAL_DEV_HOST.trim() : '';

const resolveDevApiHost = (): string => {
  const metroHost = getMetroHost();
  const fromEnv = typeof envHost === 'string' ? envHost.trim() : '';
  if (fromEnv) return fromEnv;
  if (localDevHost) return localDevHost;

  // Metro on a real LAN address means the phone already reached this PC that way.
  if (metroHost && !isLoopbackHost(metroHost) && metroHost !== '10.0.2.2' && metroHost !== '10.0.3.2') {
    return metroHost;
  }

  // Android emulator loopback is 10.0.2.2. A physical device that loaded Metro
  // from localhost is using adb reverse and should keep 127.0.0.1.
  if (Platform.OS === 'android' && (metroHost === '10.0.2.2' || metroHost === '10.0.3.2' || !metroHost)) {
    return metroHost === '10.0.3.2' ? '10.0.3.2' : '10.0.2.2';
  }

  return '127.0.0.1';
};

const DEV_API_HOST = resolveDevApiHost();
const DEV_API_PORT = envPort || '3333';

let activeApiHost = DEV_API_HOST;
const fallbackApiHost = !IS_PRODUCTION && Platform.OS === 'android'
  ? isLoopbackHost(DEV_API_HOST)
    ? '10.0.2.2'
    : '127.0.0.1'
  : null;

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
  console.log(`[${brand.logTag}] APP_MODE:`, APP_MODE, 'API base URL:', apiHost.baseUrl());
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
