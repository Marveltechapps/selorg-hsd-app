export type NetworkStatus = 'online' | 'offline';

export interface DeviceState {
  network: NetworkStatus;
  pendingSync: number;
  syncing: boolean;
  syncFailed: boolean;
  battery: number;
  batteryLow: boolean;
  scannerAvailable: boolean;
  sessionExpired: boolean;
}

export interface DeviceInfo {
  deviceId: string;
  darkstore: string;
  shift: string;
}
