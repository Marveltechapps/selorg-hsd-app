import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../../constants/config';

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const SECURE_KEYS = new Set<string>([STORAGE_KEYS.token, STORAGE_KEYS.refreshToken]);

type KeychainModule = {
  ACCESSIBLE?: {AFTER_FIRST_UNLOCK?: string};
  getGenericPassword: (options: {service: string}) => Promise<false | {password: string}>;
  setGenericPassword: (
    username: string,
    password: string,
    options: {service: string; accessible?: string},
  ) => Promise<unknown>;
  resetGenericPassword: (options: {service: string}) => Promise<unknown>;
};

function keychainOptions(key: string): {service: string; accessible?: string} {
  const service = secureService(key);
  const accessible = loadKeychain()?.ACCESSIBLE?.AFTER_FIRST_UNLOCK;
  return accessible ? {service, accessible} : {service};
}

let installChecked = false;

/** Reinstall wipes AsyncStorage but iOS can keep Keychain. An upgrade still has app keys. */
async function respectInstallBoundary(): Promise<void> {
  if (installChecked) {
    return;
  }
  installChecked = true;
  const marker = '@hsd/installMarker';
  const existing = await AsyncStorage.getItem(marker);
  if (existing) {
    return;
  }
  const keys = await AsyncStorage.getAllKeys();
  const hasAppData = keys.some(key => key.startsWith('@hsd/'));
  await AsyncStorage.setItem(marker, '1');
  if (!hasAppData) {
    await clearSecure(STORAGE_KEYS.token);
    await clearSecure(STORAGE_KEYS.refreshToken);
  }
}

function loadKeychain(): KeychainModule | null {
  try {
    return require('react-native-keychain') as KeychainModule;
  } catch {
    return null;
  }
}

function secureService(key: string): string {
  return key === STORAGE_KEYS.refreshToken ? 'selorg.hsd.refresh' : 'selorg.hsd.token';
}

async function readSecure(key: string): Promise<string | null> {
  const keychain = loadKeychain();
  if (!keychain) {
    return null;
  }
  try {
    const creds = await keychain.getGenericPassword({service: secureService(key)});
    return creds && creds.password ? creds.password : null;
  } catch {
    return null;
  }
}

async function writeSecure(key: string, value: string): Promise<boolean> {
  const keychain = loadKeychain();
  if (!keychain) {
    return false;
  }
  try {
    await keychain.setGenericPassword('session', value, keychainOptions(key));
    return true;
  } catch {
    return false;
  }
}

async function clearSecure(key: string): Promise<void> {
  const keychain = loadKeychain();
  if (!keychain) {
    return;
  }
  try {
    await keychain.resetGenericPassword({service: secureService(key)});
  } catch {
    // A missing native module must not block logout.
  }
}

async function getItem<T>(key: StorageKey): Promise<T | null> {
  try {
    if (SECURE_KEYS.has(key)) {
      await respectInstallBoundary();
      const secure = await readSecure(key);
      if (secure) {
        return secure as T;
      }
      const legacy = await AsyncStorage.getItem(key);
      if (!legacy) {
        return null;
      }
      const parsed = JSON.parse(legacy) as T;
      if (typeof parsed === 'string') {
        await writeSecure(key, parsed);
      }
      return parsed;
    }
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setItem<T>(key: StorageKey, value: T): Promise<void> {
  try {
    if (SECURE_KEYS.has(key) && typeof value === 'string') {
      await writeSecure(key, value);
    }
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // swallow — storage is a convenience, never load-bearing
  }
}

async function removeItem(key: StorageKey): Promise<void> {
  try {
    if (SECURE_KEYS.has(key)) {
      await clearSecure(key);
    }
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}

async function clearAuth(): Promise<void> {
  await Promise.all([
    removeItem(STORAGE_KEYS.token),
    removeItem(STORAGE_KEYS.refreshToken),
    removeItem(STORAGE_KEYS.operator),
  ]);
}

/** Account-scoped work data (offline scan queue + its owner). Device prefs such as scanMode stay. */
async function clearUserData(): Promise<void> {
  await Promise.all([
    removeItem(STORAGE_KEYS.pendingScans),
    removeItem(STORAGE_KEYS.sessionOwner),
  ]);
}

export const storageService = {
  getItem,
  setItem,
  removeItem,
  clearAuth,
  clearUserData,
  KEYS: STORAGE_KEYS,
};
