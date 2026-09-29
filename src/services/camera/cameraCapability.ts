import type {CameraDevice} from 'react-native-vision-camera';

export type CameraPermissionResult = 'granted' | 'denied' | 'unavailable';

type VisionCameraModule = typeof import('react-native-vision-camera');

/**
 * Multi-lens Android devices expose several back cameras; only the one wired to
 * the flash unit reports hasTorch. VisionCamera's default ranking prefers the
 * simplest wide-angle lens regardless of flash, so torch would silently no-op.
 * Rank torch-capable back cameras first, then fall back to the default scoring.
 */
export function pickScannerCamera(
  devices: CameraDevice[],
  rank: (candidates: CameraDevice[]) => CameraDevice | undefined,
): CameraDevice | undefined {
  const back = devices.filter(d => d.position === 'back');
  const pool = back.length > 0 ? back : devices.filter(d => d.position === 'external');
  const withTorch = pool.filter(d => d.hasTorch);
  return rank(withTorch.length > 0 ? withTorch : pool);
}

export function getCameraPermissionStatus(): CameraPermissionResult | 'not-determined' {
  const mod = getVisionCamera();
  if (!mod?.Camera) {
    return 'unavailable';
  }
  try {
    const s = mod.Camera.getCameraPermissionStatus();
    if (s === 'granted') {
      return 'granted';
    }
    return s === 'not-determined' ? 'not-determined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

let cached: VisionCameraModule | null | undefined;

export function getVisionCamera(): VisionCameraModule | null {
  if (cached !== undefined) {
    return cached;
  }
  try {
    cached = require('react-native-vision-camera') as VisionCameraModule;
    return cached;
  } catch {
    cached = null;
    return null;
  }
}

export function isCameraModuleAvailable(): boolean {
  return getVisionCamera() != null;
}

export async function requestCameraPermission(): Promise<CameraPermissionResult> {
  const mod = getVisionCamera();
  if (!mod?.Camera) {
    return 'unavailable';
  }
  try {
    const current = mod.Camera.getCameraPermissionStatus();
    if (current === 'granted') {
      return 'granted';
    }
    const next = await mod.Camera.requestCameraPermission();
    return next === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}
