import {NativeModules, Platform} from 'react-native';

/**
 * Dev API host:
 * - Explicit DEV_API_HOST env wins
 * - Else Metro packager host (physical device LAN IP)
 * - Android emulator → 10.0.2.2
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

const LAN_FALLBACK_HOST = '192.168.0.5';

const resolveDevApiHost = (): string => {
  const metroHost = getMetroHost();
  // Wireless ADB + adb reverse tcp:3333 → phone localhost tunnels to PC.
  if (metroHost && isLoopbackHost(metroHost)) {
    return '127.0.0.1';
  }

  const fromEnv = typeof envHost === 'string' ? envHost.trim() : '';
  if (fromEnv) return fromEnv;

  if (metroHost && !isLoopbackHost(metroHost)) {
    return metroHost;
  }

  // Physical phone without Metro host yet: LAN, not emulator-only 10.0.2.2.
  if (Platform.OS === 'android') {
    return LAN_FALLBACK_HOST;
  }
  return 'localhost';
};

const DEV_API_HOST = resolveDevApiHost();
const DEV_API_PORT = envPort || '3333';

/**
 * Loopback only works while `adb reverse tcp:3333` is active, and reinstalls /
 * ADB reconnects drop it. On a network failure the client switches to the LAN host.
 */
export type AppMode = 'development' | 'production';

/** 'production' hits the live API from a debug build; 'development' keeps local hosts in release. */
const APP_MODE_OVERRIDE: AppMode | '' = '';

export const APP_MODE: AppMode = APP_MODE_OVERRIDE || (__DEV__ ? 'development' : 'production');
export const IS_PRODUCTION = APP_MODE === 'production';

/** Same selorg-service origin the Picker app uses in release builds. */
export const PROD_API_ORIGIN = 'https://api.selorg.com';

let activeApiHost = DEV_API_HOST;
const fallbackApiHost =
  !IS_PRODUCTION && Platform.OS === 'android' && isLoopbackHost(DEV_API_HOST)
    ? LAN_FALLBACK_HOST
    : null;

const devOrigin = () => `http://${activeApiHost}:${DEV_API_PORT}`;

export const apiHost = {
  baseUrl: () => `${IS_PRODUCTION ? PROD_API_ORIGIN : devOrigin()}/api/v1/hhd`,
  wsUrl: () => (IS_PRODUCTION ? PROD_API_ORIGIN : devOrigin()),
  /** Returns true when the host changed and the request should be retried. */
  useFallback: (): boolean => {
    if (!fallbackApiHost || activeApiHost === fallbackApiHost) {
      return false;
    }
    activeApiHost = fallbackApiHost;
    return true;
  },
};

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
