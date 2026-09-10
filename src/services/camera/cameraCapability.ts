export type CameraPermissionResult = 'granted' | 'denied' | 'unavailable';

type VisionCameraModule = typeof import('react-native-vision-camera');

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
