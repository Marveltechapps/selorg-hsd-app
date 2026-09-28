export {config} from '../config/config';

/** Seed identifiers from the prototype / backend QR parsers. */
export const SEED = {
  deviceId: 'HHD-07',
  darkstore: 'DS-BLR-04',
  orderId: 'ORD-2048',
  bagCode: 'BAG-25-M-4471',
  bagSize: '25L Medium',
  rackCode: 'Rack-D1-Slot3',
  rider: 'Ravi Kumar',
  /** Full rack QR accepted by POST /racks/scan */
  rackQr: 'Rack-D1-Slot3 (Ravi Kumar)',
} as const;

export const STORAGE_KEYS = {
  token: '@hsd/token',
  refreshToken: '@hsd/refreshToken',
  operator: '@hsd/operator',
  scanMode: '@hsd/scanMode',
  pendingScans: '@hsd/pendingScans',
  /** HSD account id that owns the pick progress / pending scans on this device. */
  sessionOwner: '@hsd/sessionOwner',
} as const;

export const CURRENT_ORDER_POLL_MS = 60000;
export const OTP_RESEND_COOLDOWN_MS = 30000;
