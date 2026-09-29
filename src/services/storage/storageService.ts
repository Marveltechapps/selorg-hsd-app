import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../../constants/config';

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

async function getItem<T>(key: StorageKey): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setItem<T>(key: StorageKey, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // swallow — storage is a convenience, never load-bearing
  }
}

async function removeItem(key: StorageKey): Promise<void> {
  try {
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
