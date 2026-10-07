import {configureStore} from '@reduxjs/toolkit';
import auth from '../src/store/slices/authSlice';
import device from '../src/store/slices/deviceSlice';
import pick, {pickActions} from '../src/store/slices/pickSlice';
import scanner, {scannerActions} from '../src/store/slices/scannerSlice';
import sim from '../src/store/slices/simSlice';
import {formatRackLabel, normalizeScanCode, scanRunner, type ScanSource} from '../src/services/scan/scanRunner';
import {bagApi, itemApi, rackApi} from '../src/services/api';
import type {HsdOrder, PickItem} from '../src/types';

jest.mock('../src/services/api', () => ({
  bagApi: {scan: jest.fn()},
  rackApi: {scan: jest.fn()},
  itemApi: {scan: jest.fn(), markNotFound: jest.fn()},
}));

const bagScan = bagApi.scan as jest.Mock;
const rackScan = rackApi.scan as jest.Mock;
const itemScan = itemApi.scan as jest.Mock;

const ORDER: HsdOrder = {
  id: 'ORD-T1',
  assignedAt: '',
  priority: 'normal',
  units: 3,
  lines: 2,
  zone: 'A',
  slaLabel: '',
  recommendedBag: '',
  status: 'received',
  bag: {code: '', size: ''},
  rack: {code: '', slot: '', rider: ''},
};

const ITEMS: PickItem[] = [
  {id: 'i1', name: 'Milk', crate: 'CR-1', sku: 'SKU-1', gram: '', mrp: '', expiry: '', bin: 'A1', qty: 2, status: 'pending'},
  {id: 'i2', name: 'Bread', crate: 'CR-2', sku: 'SKU-2', gram: '', mrp: '', expiry: '', bin: 'A2', qty: 1, status: 'pending'},
];

function setup() {
  const store = configureStore({
    reducer: {auth, device, pick, scanner, sim},
    middleware: g => g({serializableCheck: false}),
  });
  store.dispatch(pickActions.setOrder(ORDER));
  store.dispatch(pickActions.setItems(ITEMS));
  const navigate = jest.fn();
  scanRunner.bind({dispatch: store.dispatch as any, getState: store.getState as any, navigate});
  return {store, navigate};
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  scanRunner.clearTimers();
  jest.useRealTimers();
});

describe('formatRackLabel', () => {
  it('uses the same id the dashboard prints', () => {
    expect(formatRackLabel('Rack-A2-Slot1')).toBe('Rack-A2-Slot1');
    expect(formatRackLabel('RACK-DS-01-A2', 1)).toBe('Rack-A2-Slot1');
    expect(formatRackLabel('RA2 - S1')).toBe('Rack-A2-Slot1');
  });
});

describe('normalizeScanCode', () => {
  it('strips decoder CR/LF and whitespace', () => {
    expect(normalizeScanCode('pick', '  8901234567890\r\n')).toBe('8901234567890');
  });
  it('upper-cases bag codes and rack barcodes', () => {
    expect(normalizeScanCode('bag', 'bag-25-m-4471')).toBe('BAG-25-M-4471');
    expect(normalizeScanCode('rack', 'rack-d1-slot3')).toBe('RACK-D1-SLOT3');
    expect(normalizeScanCode('rack', 'rack-store-a1')).toBe('RACK-STORE-A1');
    expect(normalizeScanCode('rack', 'ra1 - s1')).toBe('RA1-S1');
    expect(normalizeScanCode('rack', 'RACK-DS-ADYAR-01-A1')).toBe('RACK-DS-ADYAR-01-A1');
    expect(normalizeScanCode('pick', 'sku-1')).toBe('sku-1');
  });
});

describe.each<ScanSource>(['camera', 'manual'])('%s path uses the same validation', source => {
  it('bag: validates via POST /bags/scan and advances to overview', async () => {
    const {store, navigate} = setup();
    bagScan.mockResolvedValue({code: 'BAG-25-M-4471', size: 'M', sizeLabel: '25L Medium'});

    const res = await scanRunner.submitCode(' bag-25-m-4471\n', 'bag', {source});

    expect(res.ok).toBe(true);
    expect(bagScan).toHaveBeenCalledWith(
      {qrCode: 'BAG-25-M-4471', orderId: 'ORD-T1'},
      {idempotencyKey: expect.stringMatching(/^bag:ORD-T1:/)},
    );
    expect(store.getState().pick.order.status).toBe('bag_scanned');
    jest.advanceTimersByTime(1000);
    expect(navigate).toHaveBeenCalledWith('OrderOverview', {orderId: 'ORD-T1'});
  });

  it('product: every unit is confirmed by POST /scanned-items, then the pick summary', async () => {
    const {store, navigate} = setup();
    itemScan
      .mockResolvedValueOnce({verdict: 'success', item: {id: 'i1', scannedQty: 1}})
      .mockResolvedValueOnce({verdict: 'success', item: {id: 'i1', scannedQty: 2}})
      .mockResolvedValueOnce({verdict: 'success', item: {id: 'i2', scannedQty: 1}});

    for (const code of ['SKU-1', 'SKU-1', 'SKU-2']) {
      store.dispatch(scannerActions.dismissFeedback());
      const res = await scanRunner.submitCode(code, 'pick', {source});
      expect(res.ok).toBe(true);
    }

    expect(itemScan).toHaveBeenCalledTimes(3);
    expect(itemScan.mock.calls[0][0]).toMatchObject({barcodeData: 'SKU-1', orderId: 'ORD-T1'});
    expect(store.getState().pick.pickComplete).toBe(true);
    jest.advanceTimersByTime(1000);
    expect(navigate).toHaveBeenCalledWith('Completion', {orderId: 'ORD-T1'});
  });

  it('rack: validates via POST /racks/scan, completes the order', async () => {
    const {store, navigate} = setup();
    rackScan.mockResolvedValue({
      rack: {code: 'Rack-D1-Slot3', slot: 'D1·S3', rider: 'Ravi Kumar'},
      order: {id: 'ORD-T1', pickTimeSeconds: 120},
    });

    const res = await scanRunner.submitCode('Rack-D1-Slot3', 'rack', {source});

    expect(res.ok).toBe(true);
    expect(rackScan.mock.calls[0][0]).toEqual({qrCode: 'RACK-D1-SLOT3', orderId: 'ORD-T1'});
    expect(store.getState().pick.order.status).toBe('completed');
    expect(store.getState().pick.order.rack.code).toBe('Rack-D1-Slot3');
    jest.advanceTimersByTime(1000);
    expect(navigate).toHaveBeenCalledWith('OrderComplete', {orderId: 'ORD-T1'});
  });

  it('invalid code rejected by backend never advances', async () => {
    const {store, navigate} = setup();
    bagScan.mockRejectedValue({status: 400, code: 'INVALID_BAG_QR', message: 'Invalid bag QR'});

    const res = await scanRunner.submitCode('NOT-A-BAG', 'bag', {source});

    expect(res).toMatchObject({ok: false, kind: 'error', title: 'Invalid code'});
    expect(store.getState().pick.order.status).toBe('received');
    // Camera shows the overlay; manual keeps the error inline in the sheet.
    expect(store.getState().scanner.feedback?.kind ?? null).toBe(source === 'camera' ? 'error' : null);
    jest.advanceTimersByTime(2000);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('network failure shows retryable error and does not queue/advance', async () => {
    const {store, navigate} = setup();
    rackScan.mockRejectedValue({status: 0, code: 'network', message: 'Network unavailable.'});

    const res = await scanRunner.submitCode('Rack-D1-Slot3', 'rack', {source});

    expect(res).toMatchObject({ok: false, title: 'No connection'});
    expect(store.getState().pick.order.status).toBe('received');
    expect(store.getState().scanner.processing).toBe(false);
    jest.advanceTimersByTime(2000);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('backend order-state change is reported, not swallowed', async () => {
    setup();
    rackScan.mockRejectedValue({status: 409, code: 'PHOTO_NOT_VERIFIED', message: 'Proof photo must be verified'});
    const res = await scanRunner.submitCode('Rack-D1-Slot3', 'rack', {source});
    expect(res).toMatchObject({ok: false, kind: 'reject', title: expect.stringMatching(/photo/i)});
  });

  it('wrong product of the same order is blocked without counting it', async () => {
    const {store} = setup();
    const res = await scanRunner.submitCode('SKU-2', 'pick', {source});
    expect(res).toMatchObject({ok: false, kind: 'reject', title: 'Wrong item'});
    expect(itemScan).not.toHaveBeenCalled();
    expect(store.getState().pick.scannedCount).toBe(0);
  });
});

describe('scan guards', () => {
  it('accepts the compact slot barcode and the store rack barcode', async () => {
    const {store} = setup();
    store.dispatch(pickActions.patchRack({code: 'Rack-A1-Slot1', slot: 'A1·S1', rider: 'Ravi'}));
    rackScan.mockResolvedValue({rack: {code: 'Rack-A1-Slot1', slot: 'A1·S1', rider: 'Ravi'}});

    const slot = await scanRunner.submitCode('RA1 - S1', 'rack', {source: 'manual'});
    expect(slot.ok).toBe(true);
    expect(rackScan.mock.calls[0][0].qrCode).toBe('RA1-S1');

    store.dispatch(scannerActions.dismissFeedback());
    rackScan.mockClear();
    rackScan.mockResolvedValue({rack: {code: 'Rack-A1-Slot1', slot: 'A1·S1', rider: 'Ravi'}});
    const storeBarcode = await scanRunner.submitCode('RACK-DS-ADYAR-01-A1', 'rack', {source: 'manual'});
    expect(storeBarcode.ok).toBe(true);
    expect(rackScan.mock.calls[0][0].qrCode).toBe('RACK-DS-ADYAR-01-A1');
  });

  it('lets the picker place the bag on any rack', async () => {
    const {store} = setup();
    store.dispatch(
      pickActions.patchRack({code: 'Rack-A1-Slot2', slot: 'A1·S2', rider: 'Ravi'}),
    );
    rackScan.mockResolvedValue({rack: {code: 'Rack-B9-Slot1', slot: 'B9·S1', rider: 'Ravi'}});
    const res = await scanRunner.submitCode('Rack-B9-Slot1', 'rack', {source: 'manual'});
    expect(res.ok).toBe(true);
    expect(rackScan).toHaveBeenCalled();
  });

  it('empty manual input never reaches the API', async () => {
    setup();
    const res = await scanRunner.submitManual('   ', 'bag');
    expect(res).toMatchObject({ok: false, message: 'Code is required.'});
    expect(bagScan).not.toHaveBeenCalled();
  });

  it('burst of camera frames for one code triggers a single request', async () => {
    setup();
    let resolve: (v: unknown) => void = () => undefined;
    bagScan.mockReturnValue(new Promise(r => (resolve = r)));

    const first = scanRunner.submitCode('BAG-25-M-4471', 'bag', {source: 'camera'});
    const second = await scanRunner.submitCode('BAG-25-M-4471', 'bag', {source: 'camera'});
    expect(second).toMatchObject({ok: false, ignored: true});

    resolve({code: 'BAG-25-M-4471', size: 'M'});
    await first;
    expect(bagScan).toHaveBeenCalledTimes(1);
  });

  it('retry after a lost response reuses the idempotency key', async () => {
    setup();
    rackScan.mockRejectedValue({status: 0, code: 'timeout', message: 'timeout'});
    await scanRunner.submitCode('Rack-D1-Slot3', 'rack', {source: 'manual'});
    await scanRunner.submitCode('Rack-D1-Slot3', 'rack', {source: 'manual'});
    expect(rackScan.mock.calls[0][1].idempotencyKey).toBe(rackScan.mock.calls[1][1].idempotencyKey);
  });

  it('pick units get distinct keys so qty > 1 is not replayed as one', async () => {
    setup();
    itemScan
      .mockResolvedValueOnce({verdict: 'success', item: {id: 'i1', scannedQty: 1}})
      .mockResolvedValueOnce({verdict: 'success', item: {id: 'i1', scannedQty: 2}});
    await scanRunner.submitCode('SKU-1', 'pick', {source: 'manual'});
    await scanRunner.submitCode('SKU-1', 'pick', {source: 'manual'});
    expect(itemScan.mock.calls[0][1].idempotencyKey).not.toBe(itemScan.mock.calls[1][1].idempotencyKey);
  });

  it('a finished pick moves to the pick summary instead of stopping on pick complete', async () => {
    const {store, navigate} = setup();
    store.dispatch(
      pickActions.restoreItems([
        {...ITEMS[0], qty: 1, status: 'scanned', scannedQty: 1},
        {...ITEMS[1], status: 'scanned', scannedQty: 1},
      ]),
    );

    const res = await scanRunner.submitCode('SKU-1', 'pick', {source: 'camera'});

    expect(res.ok).toBe(true);
    expect(itemScan).not.toHaveBeenCalled();
    expect(store.getState().scanner.feedback?.title ?? '').not.toBe('Pick complete');
    jest.advanceTimersByTime(1000);
    expect(navigate).toHaveBeenCalledWith('Completion', {orderId: 'ORD-T1'});
  });

  it('server duplicate for a fully-scanned line advances instead of looping', async () => {
    const {store} = setup();
    itemScan.mockResolvedValue({verdict: 'duplicate', item: {id: 'i1', scannedQty: 2}});
    const res = await scanRunner.submitCode('SKU-1', 'pick', {source: 'camera'});
    expect(res.ok).toBe(true);
    expect(store.getState().pick.itemIndex).toBe(1);
  });

  it('camera frames are dropped while a result is on screen; manual submit replaces it', async () => {
    const {store} = setup();
    store.dispatch(scannerActions.showFeedback({kind: 'error', title: 'x', detail: 'y'}));
    const cam = await scanRunner.submitCode('BAG-25-M-4471', 'bag', {source: 'camera'});
    expect(cam).toMatchObject({ignored: true});

    bagScan.mockResolvedValue({code: 'BAG-25-M-4471', size: 'M'});
    const manual = await scanRunner.submitCode('BAG-25-M-4471', 'bag', {source: 'manual'});
    expect(manual.ok).toBe(true);
  });
});
