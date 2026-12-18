import { PermissionsAndroid, Platform } from 'react-native';

export interface ShiftLocation {
  latitude: number;
  longitude: number;
  mocked: boolean;
}

interface GeoPosition {
  coords: { latitude: number; longitude: number };
  mocked?: boolean;
}

interface GeoModule {
  getCurrentPosition: (
    success: (position: GeoPosition) => void,
    error: (err: { message?: string }) => void,
    options: { enableHighAccuracy: boolean; timeout: number; maximumAge: number },
  ) => void;
}

function loadGeolocation(): GeoModule {
  try {
    const mod = require('@react-native-community/geolocation') as { default?: GeoModule };
    const geo = mod.default || (mod as unknown as GeoModule);
    if (typeof geo.getCurrentPosition === 'function') {
      return geo;
    }
  } catch {
    // Native module is missing until the app is rebuilt with the dependency.
  }
  throw new Error('Location is required to start your shift.');
}

async function ensurePermission(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
  const granted = await PermissionsAndroid.requestMultiple([fine, coarse]);
  const ok =
    granted[fine] === PermissionsAndroid.RESULTS.GRANTED ||
    granted[coarse] === PermissionsAndroid.RESULTS.GRANTED;
  if (!ok) {
    throw new Error('Allow location so the shift can start at the store.');
  }
}

/** GPS for the store geofence. A missing or mocked fix is rejected by the server. */
export async function readShiftLocation(): Promise<ShiftLocation> {
  await ensurePermission();
  const Geolocation = loadGeolocation();
  const position = await new Promise<GeoPosition>((resolve, reject) => {
    Geolocation.getCurrentPosition(resolve, err => {
      reject(new Error(err?.message || 'Could not read this handheld’s location.'));
    }, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 5000,
    });
  });
  const latitude = position.coords?.latitude;
  const longitude = position.coords?.longitude;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) {
    throw new Error('Could not read this handheld’s location.');
  }
  return { latitude, longitude, mocked: position.mocked === true };
}
