import authReducer, {authActions} from '../src/store/slices/authSlice';
import deviceReducer, {deviceActions} from '../src/store/slices/deviceSlice';
import pickReducer, {pickActions} from '../src/store/slices/pickSlice';
import scannerReducer, {scannerActions} from '../src/store/slices/scannerSlice';

describe('authSlice', () => {
  const init = authReducer(undefined, {type: '@@INIT'});

  it('keeps digits only and caps mobile at 10', () => {
    const s = authReducer(init, authActions.setMobile('98a76 54321099999'));
    expect(s.mobile).toBe('9876543210');
    expect(s.mobile.length).toBe(10);
  });

  it('caps OTP at 4 digits and deletes from the end', () => {
    let s = init;
    ['1', '2', '3', '4', '5'].forEach(d => {
      s = authReducer(s, authActions.appendOtp(d));
    });
    expect(s.otp).toBe('1234');
    s = authReducer(s, authActions.deleteOtp());
    expect(s.otp).toBe('123');
  });

  it('keeps pick progress on sessionCleared (status only drops)', () => {
    let s = authReducer(init, authActions.authenticated({token: 't', operator: {} as any}));
    s = authReducer(s, authActions.sessionCleared());
    expect(s.status).toBe('idle');
    expect(s.token).toBeNull();
  });
});

describe('deviceSlice', () => {
  const init = deviceReducer(undefined, {type: '@@INIT'});

  it('failSync never invents pending scans', () => {
    let s = deviceReducer(init, deviceActions.failSync());
    expect(s.syncFailed).toBe(false);
    expect(s.pendingSync).toBe(0);
    s = deviceReducer(s, deviceActions.addPending());
    s = deviceReducer(s, deviceActions.failSync());
    expect(s.syncFailed).toBe(true);
    expect(s.pendingSync).toBe(1);
  });

  it('simulator offline is not flipped back by NetInfo', () => {
    let s = deviceReducer(init, deviceActions.toggleNetwork());
    s = deviceReducer(s, deviceActions.setNetwork('online'));
    expect(s.network).toBe('offline');
    s = deviceReducer(s, deviceActions.toggleNetwork());
    s = deviceReducer(s, deviceActions.setNetwork('offline'));
    expect(s.network).toBe('offline');
  });

  it('setBattery clamps and flags low battery', () => {
    let s = deviceReducer(init, deviceActions.setBattery(12.4));
    expect(s.battery).toBe(12);
    expect(s.batteryLow).toBe(true);
    s = deviceReducer(s, deviceActions.setBattery(140));
    expect(s.battery).toBe(100);
    expect(s.batteryLow).toBe(false);
  });

  it('toggleLowBattery swaps 82 ↔ 9', () => {
    let s = deviceReducer(init, deviceActions.toggleLowBattery());
    expect(s.battery).toBe(9);
    s = deviceReducer(s, deviceActions.toggleLowBattery());
    expect(s.battery).toBe(82);
  });
});

describe('pickSlice', () => {
  const line = (id: string, qty: number) => ({
    id,
    name: id,
    crate: `CR-${id}`,
    sku: `SKU-${id}`,
    gram: '',
    mrp: '',
    expiry: '',
    bin: '',
    qty,
    status: 'pending' as const,
  });
  // 6 total units across 5 lines; first line qty 2
  const init = pickReducer(
    undefined,
    pickActions.setItems([line('a', 2), line('b', 1), line('c', 1), line('d', 1), line('e', 1)]),
  );

  it('registerScan advances item only when its qty is met', () => {
    let s = init;
    s = pickReducer(s, pickActions.registerScan());
    expect(s.itemIndex).toBe(0);
    expect(s.scannedCount).toBe(1);
    s = pickReducer(s, pickActions.registerScan());
    expect(s.itemIndex).toBe(1);
    expect(s.scannedCount).toBe(0);
    expect(s.scannedUnits).toBe(2);
  });

  it('marks pickComplete after the last line', () => {
    let s = init;
    // 6 total units across 5 lines
    for (let i = 0; i < 6; i++) {
      s = pickReducer(s, pickActions.registerScan());
    }
    expect(s.pickComplete).toBe(true);
  });

  it('syncCurrentItemProgress adopts the server count and advances a finished line', () => {
    let s = pickReducer(init, pickActions.syncCurrentItemProgress({itemId: 'a', scannedQty: 1}));
    expect(s.scannedCount).toBe(1);
    // Stale / lower server counts never roll local progress back.
    s = pickReducer(s, pickActions.syncCurrentItemProgress({itemId: 'a', scannedQty: 0}));
    expect(s.scannedCount).toBe(1);
    // Server reports more than qty (replayed request): clamp and advance.
    s = pickReducer(s, pickActions.syncCurrentItemProgress({itemId: 'a', scannedQty: 5}));
    expect(s.itemIndex).toBe(1);
    expect(s.scannedUnits).toBe(2);
    // Other lines are ignored.
    s = pickReducer(s, pickActions.syncCurrentItemProgress({itemId: 'e', scannedQty: 1}));
    expect(s.itemIndex).toBe(1);
  });

  it('undoScan removes one unit from the open line only', () => {
    let s = pickReducer(init, pickActions.undoScan());
    expect(s.scannedCount).toBe(0);
    s = pickReducer(s, pickActions.registerScan());
    s = pickReducer(s, pickActions.undoScan());
    expect(s.scannedCount).toBe(0);
    expect(s.scannedUnits).toBe(0);
    expect(s.itemIndex).toBe(0);
  });

  it('markNotFound on the last line completes the pick', () => {
    let s = init;
    for (let i = 0; i < 5; i++) {
      s = pickReducer(s, pickActions.markNotFound());
    }
    expect(s.pickComplete).toBe(true);
  });

  it('patchCurrentItemBin moves the open line to the alternate bin', () => {
    const s = pickReducer(init, pickActions.patchCurrentItemBin('B-07'));
    expect(s.items[0].bin).toBe('B-07');
    expect(s.items[1].bin).toBe('');
  });

  it('resetRun clears counters and item statuses', () => {
    let s = pickReducer(init, pickActions.registerScan());
    s = pickReducer(s, pickActions.resetRun());
    expect(s.scannedUnits).toBe(0);
    expect(s.itemIndex).toBe(0);
    expect(s.items.every(i => i.status === 'pending')).toBe(true);
  });
});

describe('scannerSlice', () => {
  const init = scannerReducer(undefined, {type: '@@INIT'});

  it('keeps manual value case (rack rider names) and caps at 128 chars', () => {
    const s = scannerReducer(init, scannerActions.setManualValue('Rack-D1-Slot3 (Ravi Kumar)'));
    expect(s.manualValue).toBe('Rack-D1-Slot3 (Ravi Kumar)');
    const long = scannerReducer(init, scannerActions.setManualValue('x'.repeat(200)));
    expect(long.manualValue.length).toBe(128);
  });

  it('openManual records the scan step and resets the value', () => {
    let s = scannerReducer(init, scannerActions.setManualValue('old'));
    s = scannerReducer(s, scannerActions.openManual('rack'));
    expect(s.manualOpen).toBe(true);
    expect(s.manualScreen).toBe('rack');
    expect(s.manualValue).toBe('');
    s = scannerReducer(s, scannerActions.closeManual());
    expect(s.manualScreen).toBeNull();
  });

  it('showFeedback stops scanning', () => {
    let s = scannerReducer(init, scannerActions.scanStart());
    s = scannerReducer(s, scannerActions.showFeedback({kind: 'success', title: 't', detail: 'd'}));
    expect(s.scanning).toBe(false);
    expect(s.feedback?.kind).toBe('success');
  });

  it('toggles torch', () => {
    const s = scannerReducer(init, scannerActions.toggleTorch());
    expect(s.torchOn).toBe(true);
  });
});
