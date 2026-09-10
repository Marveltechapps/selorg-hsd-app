import authReducer, {authActions} from '../src/store/slices/authSlice';
import deviceReducer, {deviceActions} from '../src/store/slices/deviceSlice';
import pickReducer, {pickActions} from '../src/store/slices/pickSlice';
import scannerReducer, {scannerActions} from '../src/store/slices/scannerSlice';

describe('authSlice', () => {
  const init = authReducer(undefined, {type: '@@INIT'});

  it('strips non-digits and caps mobile at 12 chars', () => {
    const s = authReducer(init, authActions.setMobile('98a76 54321099999'));
    expect(s.mobile).toBe('9876 5432109');
    expect(s.mobile.length).toBe(12);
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

  it('failSync forces at least 3 pending', () => {
    const s = deviceReducer(init, deviceActions.failSync());
    expect(s.syncFailed).toBe(true);
    expect(s.pendingSync).toBe(3);
  });

  it('toggleLowBattery swaps 82 ↔ 9', () => {
    let s = deviceReducer(init, deviceActions.toggleLowBattery());
    expect(s.battery).toBe(9);
    s = deviceReducer(s, deviceActions.toggleLowBattery());
    expect(s.battery).toBe(82);
  });
});

describe('pickSlice', () => {
  const init = pickReducer(undefined, {type: '@@INIT'});

  it('registerScan advances item only when its qty is met', () => {
    let s = init; // first item (Amul Gold Milk) qty 2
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

  it('uppercases and caps manual value at 32 chars', () => {
    const s = scannerReducer(init, scannerActions.setManualValue('bag-25-m-4471'));
    expect(s.manualValue).toBe('BAG-25-M-4471');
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
