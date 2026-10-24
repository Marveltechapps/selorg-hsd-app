import AsyncStorage from '@react-native-async-storage/async-storage';
import {store} from '../src/store';
import pickReducer, {pickActions} from '../src/store/slices/pickSlice';
import {authActions} from '../src/store/slices/authSlice';
import {resolveResumePickRoute} from '../src/navigation/resumePickRoute';
import {mapCompletedOrder, mapHsdOrder, mapOrderQueue} from '../src/services/api/mappers';
import {orderApi} from '../src/services/api/orderApi';
import {resetToMainTabs} from '../src/navigation/navigationRef';
import type {AssignmentStep, HsdOrder, Operator, PickItem} from '../src/types';

jest.mock('../src/services/socket/socketService', () => ({
  socketService: {connect: jest.fn(), disconnect: jest.fn(), reconnect: jest.fn(), on: jest.fn(() => () => {})},
}));
jest.mock('../src/navigation/navigationRef', () => ({
  resetToMainTabs: jest.fn(),
  navigate: jest.fn(),
  navigationRef: {isReady: () => false},
}));

const rawOrder = (over: Record<string, unknown> = {}) => ({
  id: 'ORD-1',
  status: 'received',
  currentStep: 'bag_scan',
  lines: 2,
  units: 3,
  assignmentExpiresAt: '2026-09-28T10:20:00.000Z',
  ...over,
});

const item = (id: string, qty: number, status: PickItem['status'], scannedQty = 0): PickItem => ({
  id,
  name: id,
  crate: id,
  sku: id,
  gram: '—',
  mrp: '—',
  expiry: '—',
  bin: '',
  qty,
  status,
  scannedQty,
});

describe('resolveResumePickRoute (backend step is authoritative)', () => {
  const route = (currentStep: AssignmentStep, status: HsdOrder['status'], pickComplete = false) =>
    resolveResumePickRoute({order: {...mapHsdOrder(rawOrder({status})), currentStep}, pickComplete, photoTaken: false});

  it.each([
    ['assigned', 'pending', 'OrderReceived'],
    ['bag_scan', 'received', 'OrderOverview'],
    ['product_scan', 'bag_scanned', 'OrderOverview'],
    ['product_scan', 'picking', 'ActivePick'],
    ['photo', 'picking', 'Photo'],
    ['rack_scan', 'completed', 'RackScan'],
    ['completed', 'completed', 'OrderComplete'],
  ] as const)('%s / %s → %s', (step, status, expected) => {
    expect(route(step, status)).toBe(expected);
  });

  it('opens the photo screen when every line is resolved and no photo is taken', () => {
    expect(route('product_scan', 'picking', true)).toBe('Photo');
    expect(route('rack_scan', 'picking', true)).toBe('Photo');
  });

  it('falls back to status routing for payloads without a step', () => {
    const order = {...mapHsdOrder(rawOrder({status: 'bag_scanned', currentStep: undefined}))};
    expect(order.currentStep).toBeNull();
    expect(resolveResumePickRoute({order, pickComplete: false, photoTaken: false})).toBe('OrderOverview');
  });

  it('resumes an accepted order on the pick route, then handover after the pick', () => {
    const accepted = {...mapHsdOrder(rawOrder({status: 'received', currentStep: undefined}))};
    expect(resolveResumePickRoute({order: accepted, pickComplete: false, photoTaken: false})).toBe(
      'OrderOverview',
    );
    const picking = {...mapHsdOrder(rawOrder({status: 'picking', currentStep: undefined}))};
    expect(resolveResumePickRoute({order: picking, pickComplete: false, photoTaken: false})).toBe(
      'ActivePick',
    );
    expect(resolveResumePickRoute({order: picking, pickComplete: true, photoTaken: false})).toBe(
      'Photo',
    );
    expect(resolveResumePickRoute({order: picking, pickComplete: true, photoTaken: true})).toBe(
      'RackScan',
    );
    const bagged = {
      ...picking,
      bag: {code: 'BIN-0382', size: 'M'},
    };
    expect(resolveResumePickRoute({order: bagged, pickComplete: true, photoTaken: false})).toBe(
      'Photo',
    );
  });
});

describe('pickSlice.restoreItems', () => {
  const base = pickReducer(undefined, pickActions.resetPick());

  it('lands on the first open line with its counted units', () => {
    const s = pickReducer(
      base,
      pickActions.restoreItems([item('a', 2, 'scanned', 2), item('b', 3, 'pending', 1), item('c', 1, 'pending')]),
    );
    expect(s.itemIndex).toBe(1);
    expect(s.scannedCount).toBe(1);
    expect(s.scannedUnits).toBe(3);
    expect(s.totalUnits).toBe(6);
    expect(s.pickComplete).toBe(false);
    expect(s.items[0].status).toBe('scanned');
  });

  it('marks the pick complete when nothing is open', () => {
    const s = pickReducer(base, pickActions.restoreItems([item('a', 1, 'scanned', 1), item('b', 2, 'not_found')]));
    expect(s.pickComplete).toBe(true);
    expect(s.itemIndex).toBe(1);
  });
});

describe('queue / history mapping', () => {
  it('maps the backend queue', () => {
    const q = mapOrderQueue({
      orders: [rawOrder(), rawOrder({id: 'ORD-2', status: 'pending', currentStep: 'assigned'})],
      inProgressOrderId: 'ORD-1',
      activeCount: 2,
      maxActive: 10,
      assignmentTtlMinutes: 20,
      recentlyExpired: [{orderId: 'ORD-0', expiredAt: '2026-09-28T09:00:00.000Z', step: 'product_scan'}],
      availability: {eligible: true, code: null, message: null, isOnline: true, onBreak: false, activeShift: null, startableShift: null},
    });
    expect(q.orders.map(o => o.currentStep)).toEqual(['bag_scan', 'assigned']);
    expect(q.orders[0].assignmentExpiresAt).toBe('2026-09-28T10:20:00.000Z');
    expect(q).toMatchObject({inProgressOrderId: 'ORD-1', activeCount: 2, maxActive: 10});
    expect(q.recentlyExpired[0].orderId).toBe('ORD-0');
    expect(q.availability?.eligible).toBe(true);
  });

  it('maps a completed history row', () => {
    const c = mapCompletedOrder({
      id: 'ORD-9',
      completedAt: '2026-09-28T09:30:00.000Z',
      rack: {code: 'Rack-A1-Slot2', rider: 'Ravi'},
      scanSummary: {lines: 2, units: 3, scannedUnits: 3, notFoundLines: 0, substitutedLines: 1},
    });
    expect(c).toMatchObject({id: 'ORD-9', rackCode: 'Rack-A1-Slot2', rider: 'Ravi', units: 3, scannedUnits: 3, substitutedLines: 1});
  });
});

describe('server-side expiry reaches the client', () => {
  const fetchMock = jest.fn();
  beforeAll(() => {
    (globalThis as any).fetch = fetchMock;
  });
  beforeEach(async () => {
    await AsyncStorage.setItem('hsd_token', JSON.stringify('tok'));
    store.dispatch(authActions.authenticated({token: 'tok', operator: {id: 'hsd-A'} as Operator}));
    store.dispatch(pickActions.setOrder(mapHsdOrder(rawOrder())));
    (resetToMainTabs as jest.Mock).mockClear();
  });

  it('ASSIGNMENT_EXPIRED drops the local order and returns to Home', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 409,
      text: () =>
        Promise.resolve(
          JSON.stringify({success: false, message: 'expired', error: {appCode: 'ASSIGNMENT_EXPIRED', message: 'expired'}}),
        ),
    });
    await expect(orderApi.get('ORD-1')).rejects.toMatchObject({code: 'ASSIGNMENT_EXPIRED'});
    expect(store.getState().pick.order.id).toBe('');
    expect(store.getState().pick.error).toMatch(/expired/i);
    expect(resetToMainTabs).toHaveBeenCalled();
  });

  it('a network failure keeps the order (never treated as completion or expiry)', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(orderApi.completePick('ORD-1')).rejects.toMatchObject({code: 'network'});
    expect(store.getState().pick.order.id).toBe('ORD-1');
    expect(resetToMainTabs).not.toHaveBeenCalled();
  });
});
