import {mapCurrentOrderPayload, mapPickItem, createIdempotencyKey, mapBarcodeType} from '../src/services/api/mappers';
import {validateProfileFields, validatePickIssue, isValidOtp} from '../src/utils/validators';
import {
  enqueuePendingScan,
  loadPendingScans,
  removePendingScan,
  savePendingScans,
} from '../src/services/scan/offlineQueue';

describe('mappers', () => {
  it('maps a current-order payload into HSD order + items', () => {
    const mapped = mapCurrentOrderPayload({
      order: {
        id: 'ORD-9',
        status: 'received',
        priority: 'high',
        units: 3,
        lines: 2,
        zone: 'Zone A',
        assignedAt: '2026-09-07T07:11:00.000Z',
        recommendedBagSize: 'M',
        bag: {code: 'BAG-25-M-4471', sizeLabel: '25L Medium'},
        rack: {code: 'Rack-D1-Slot3', slot: 'D1·S3', rider: 'Ravi'},
      },
      items: [
        {
          id: 'itm-1',
          name: 'Milk',
          itemCode: 'SKU-1',
          crate: 'CR-1',
          packSize: '500 ml',
          mrp: 34,
          bin: 'A3-04',
          qty: 2,
          status: 'pending',
        },
      ],
    });
    expect(mapped.order?.id).toBe('ORD-9');
    expect(mapped.order?.bag.code).toBe('BAG-25-M-4471');
    expect(mapped.items[0].sku).toBe('SKU-1');
    expect(mapped.items[0].mrp).toBe('₹34');
  });

  it('returns null order when payload is empty', () => {
    expect(mapCurrentOrderPayload({order: null, items: []}).order).toBeNull();
  });

  it('maps barcode types from the camera scanner', () => {
    expect(mapBarcodeType('qr')).toBe('qr');
    expect(mapBarcodeType('ean-13')).toBe('ean13');
    expect(mapBarcodeType('code-128')).toBe('code128');
  });

  it('creates bounded idempotency keys', () => {
    const key = createIdempotencyKey('pick:ORD-1:SKU');
    expect(key.startsWith('pick:ORD-1:SKU-')).toBe(true);
    expect(key.length).toBeLessThanOrEqual(200);
  });

  it('falls back sku to crate', () => {
    const item = mapPickItem({id: '1', name: 'X', crate: 'CR-9', qty: 1});
    expect(item.sku).toBe('CR-9');
  });
});

describe('validators', () => {
  it('accepts a complete 4-digit OTP and rejects others', () => {
    expect(isValidOtp('4821')).toBe(true);
    expect(isValidOtp('12')).toBe(false);
    expect(isValidOtp('abcd')).toBe(false);
  });

  it('validates profile fields against the API contract', () => {
    expect(
      validateProfileFields({
        name: 'Ravi Kumar',
        email: 'ravi@selorg.in',
        mobile: '9876543210',
        warehouse: 'DS-1',
        darkstore: 'DS-BLR-04',
        deviceId: 'HHD-07',
      }),
    ).toBeNull();
    expect(
      validateProfileFields({
        name: 'A',
        email: '',
        mobile: '',
        warehouse: '',
        darkstore: '',
        deviceId: '',
      }),
    ).toMatch(/name/i);
  });

  it('validates pick issue payloads', () => {
    expect(
      validatePickIssue({
        orderId: 'ORD-1',
        sku: 'SKU-1',
        binId: 'A3-04',
        issueType: 'ITEM_MISSING',
        notes: '',
      }),
    ).toBeNull();
    expect(
      validatePickIssue({
        orderId: 'ORD-1',
        sku: 'SKU-1',
        binId: 'A3-04',
        issueType: 'NOPE',
        notes: '',
      }),
    ).toMatch(/issue type/i);
  });
});

describe('offline scan queue', () => {
  beforeEach(async () => {
    await savePendingScans([]);
  });

  it('enqueues unique operations and removes after success', async () => {
    const op = {
      id: 'pick-1',
      kind: 'pick' as const,
      orderId: 'ORD-1',
      code: 'SKU-1',
      createdAt: Date.now(),
    };
    expect(await enqueuePendingScan(op)).toBe(1);
    expect(await enqueuePendingScan(op)).toBe(1);
    expect((await loadPendingScans()).map(r => r.id)).toEqual(['pick-1']);
    expect(await removePendingScan('pick-1')).toBe(0);
  });
});
