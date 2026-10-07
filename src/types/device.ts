export type NetworkStatus = 'online' | 'offline';

export interface DeviceState {
  network: NetworkStatus;
  /** Simulator "Go offline" — NetInfo events must not flip it back. */
  simOffline: boolean;
  pendingSync: number;
  syncing: boolean;
  syncFailed: boolean;
  battery: number;
  batteryLow: boolean;
  scannerAvailable: boolean;
  sessionExpired: boolean;
  /** Set when the backend ended the session for an access reason (role / inactive). */
  sessionEndReason: string | null;
}

export interface DeviceInfo {
  deviceId: string;
  darkstore: string;
  shift: string;
}
