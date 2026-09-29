import type {RootState} from '../src/store';
import {store} from '../src/store';
import {
  selectSyncChip,
  selectNetChip,
  selectProgressPercent,
  selectQtyLabel,
  selectScannerBand,
} from '../src/store/selectors';
import {deviceActions} from '../src/store/slices/deviceSlice';
import {pickActions} from '../src/store/slices/pickSlice';

const state = () => store.getState() as RootState;

describe('selectors mirror the prototype renderVals()', () => {
  it('sync chip: SYNCED by default, N PENDING after queue', () => {
    expect(selectSyncChip(state()).label).toBe('SYNCED');
    store.dispatch(deviceActions.addPending());
    expect(selectSyncChip(state()).label).toBe('1 PENDING');
  });

  it('net chip flips with network', () => {
    expect(selectNetChip(state()).label).toBe('ONLINE');
    store.dispatch(deviceActions.toggleNetwork());
    expect(selectNetChip(state()).label).toBe('OFFLINE');
    store.dispatch(deviceActions.toggleNetwork());
  });

  it('scanner band reflects scanner availability', () => {
    expect(selectScannerBand(state()).label).toBe('SCANNER READY');
    store.dispatch(deviceActions.toggleScanner());
    expect(selectScannerBand(state()).label).toBe('SCANNER UNAVAILABLE');
    store.dispatch(deviceActions.toggleScanner());
  });

  it('progress + qty labels', () => {
    store.dispatch(pickActions.resetRun());
    expect(selectProgressPercent(state())).toBe('0%');
    expect(selectQtyLabel(state())).toBe('(0/2)');
    store.dispatch(pickActions.registerScan());
    expect(selectProgressPercent(state())).toBe('17%');
    expect(selectQtyLabel(state())).toBe('(1/2)');
  });
});
