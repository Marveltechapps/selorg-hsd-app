import {NativeModules} from 'react-native';

type BatteryNative = {getLevel: () => Promise<number | null>};

const native: BatteryNative | undefined = NativeModules.HsdBattery;

/** Battery percentage 0–100, or null when the native module is unavailable (iOS / tests). */
export async function readBatteryLevel(): Promise<number | null> {
  if (!native?.getLevel) {
    return null;
  }
  try {
    const level = await native.getLevel();
    return typeof level === 'number' && Number.isFinite(level) ? level : null;
  } catch {
    return null;
  }
}
