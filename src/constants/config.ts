export {config} from '../config/config';

/** Seed identifiers from the prototype. */
export const SEED = {
  deviceId: 'HHD-07',
  darkstore: 'DS-BLR-04',
  orderId: 'ORD-2048',
  bagCode: 'BAG-25-M-4471',
  bagSize: '25L Medium',
  rackCode: 'Rack-D1-Slot3',
  rider: 'Ravi Kumar',
} as const;

export const STORAGE_KEYS = {
  token: '@hsd/token',
  operator: '@hsd/operator',
  scanMode: '@hsd/scanMode',
} as const;
