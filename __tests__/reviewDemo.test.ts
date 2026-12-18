import {REVIEW_DEMO_OTP, REVIEW_DEMO_PHONE, reviewDemoCode} from '../src/demo/reviewDemo';
import {
  apiClient,
  authApi,
  availabilityApi,
  bagApi,
  dashboardApi,
  itemApi,
  notificationApi,
  orderApi,
  photoApi,
  pickApi,
  rackApi,
  taskApi,
  userApi,
} from '../src/services/api';
import {resolveResumePickRoute} from '../src/navigation/resumePickRoute';
import {socketService} from '../src/services/socket/socketService';
import {storageService} from '../src/services/storage/storageService';
import {io} from 'socket.io-client';

jest.mock('socket.io-client', () => ({io: jest.fn()}));
jest.mock('../src/services/location/shiftLocation', () => ({
  // A reviewer is nowhere near Chennai.
  readShiftLocation: jest.fn(async () => ({latitude: 37.33, longitude: -122.01, mocked: false})),
}));
jest.mock('../src/services/camera/readPhotoDataUrl', () => ({
  readPhotoDataUrl: jest.fn(async () => 'data:image/jpeg;base64,AAAA'),
}));

const fetchMock = jest.fn();
const identity = (mobile: string) => ({method: 'phone' as const, mobile, email: ''});

async function login() {
  await authApi.sendOtp(identity(REVIEW_DEMO_PHONE));
  const session = await authApi.verifyOtp({
    ...identity(REVIEW_DEMO_PHONE),
    otp: REVIEW_DEMO_OTP,
  });
  await storageService.setItem(storageService.KEYS.token, session.token);
  return session;
}

async function stepRoute(id: string) {
  const {order, items} = await orderApi.get(id);
  return resolveResumePickRoute({
    order: order!,
    pickComplete: items.every(i => i.status !== 'pending'),
    photoTaken: false,
  });
}

describe('app review demo account', () => {
  beforeEach(async () => {
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    (globalThis as {fetch: typeof fetch}).fetch = fetchMock as unknown as typeof fetch;
    await storageService.clearAuth();
  });

  it('signs in with the fixed number and OTP, without the network', async () => {
    const session = await login();
    expect(session.operator.role).toBe('Picker');
    expect((await authApi.me()).id).toBe(session.operator.id);
    socketService.connect(session.token);
    expect(io).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a wrong OTP on the demo number', async () => {
    await expect(
      authApi.verifyOtp({...identity(REVIEW_DEMO_PHONE), otp: '0000'}),
    ).rejects.toMatchObject({code: 'INCORRECT_OTP'});
  });

  it('keeps every other number and session on the backend', async () => {
    await expect(authApi.sendOtp(identity('9811100101'))).rejects.toMatchObject({code: 'network'});
    await expect(
      authApi.verifyOtp({...identity('9811100101'), otp: REVIEW_DEMO_OTP}),
    ).rejects.toMatchObject({code: 'network'});
    await storageService.setItem(storageService.KEYS.token, 'real-jwt');
    await expect(orderApi.queue()).rejects.toMatchObject({code: 'network'});
    expect(fetchMock).toHaveBeenCalled();
    expect(reviewDemoCode('real-jwt', 'rack')).toBeNull();
  });

  it('takes an order from assignment to the rack', async () => {
    const {token} = await login();
    const queue = await orderApi.queue();
    expect(queue.orders).toHaveLength(3);
    expect(queue.availability?.eligible).toBe(true);
    const id = queue.orders[0].id;
    expect(await stepRoute(id)).toBe('OrderReceived');

    const accepted = await orderApi.accept(id);
    expect(accepted.items).toHaveLength(2);
    expect(await stepRoute(id)).toBe('OrderOverview');
    await expect(orderApi.accept(queue.orders[1].id)).rejects.toMatchObject({
      code: 'ANOTHER_ORDER_IN_PROGRESS',
    });
    await expect(availabilityApi.endShift()).rejects.toMatchObject({
      code: 'ACTIVE_ORDER_IN_PROGRESS',
    });
    await orderApi.setStatus(id, 'picking');
    expect(await stepRoute(id)).toBe('ActivePick');

    const rack = reviewDemoCode(token, 'rack')!.toUpperCase();
    await expect(rackApi.scan({qrCode: rack, orderId: id})).rejects.toMatchObject({
      code: 'ITEMS_NOT_SCANNED',
    });
    expect((await itemApi.scan({barcodeData: 'nope', orderId: id})).verdict).toBe('reject');
    for (const item of await itemApi.listForOrder(id)) {
      const code = reviewDemoCode(token, 'pick', item.sku)!;
      for (let n = 1; n <= item.qty; n += 1) {
        const res = await itemApi.scan({barcodeData: code, orderId: id});
        expect(res).toMatchObject({verdict: 'success', item: {id: item.id, scannedQty: n}});
      }
      expect((await itemApi.scan({barcodeData: code, orderId: id})).verdict).toBe('duplicate');
    }
    expect(await stepRoute(id)).toBe('Photo');
    await expect(rackApi.scan({qrCode: rack, orderId: id})).rejects.toMatchObject({
      code: 'PHOTO_NOT_VERIFIED',
    });

    const photo = await photoApi.uploadAndConfirm({uri: 'file:///bag.jpg', orderId: id});
    expect(photo.verified).toBe(true);
    await expect(rackApi.scan({qrCode: 'HELLO', orderId: id})).rejects.toMatchObject({
      code: 'INVALID_RACK_QR',
    });
    expect(await rackApi.scan({qrCode: rack, orderId: id})).toMatchObject({
      rack: {code: 'Rack-A1-Slot1'},
    });

    expect((await orderApi.queue()).orders).toHaveLength(2);
    expect((await orderApi.completed()).orders).toMatchObject([{id, units: 3, scannedUnits: 3}]);
    expect((await dashboardApi.get()).statistics.todayCompleted).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('covers exceptions, shift, tasks, notifications and profile offline', async () => {
    await login();
    const id = (await orderApi.queue()).orders[0].id;
    const {items} = await orderApi.accept(id);
    await orderApi.setStatus(id, 'picking');
    await itemApi.scan({barcodeData: items[1].sku!, orderId: id});
    expect(await itemApi.unscan(items[1].id)).toMatchObject({scannedQty: 0});
    await itemApi.markNotFound(items[0].id);
    await pickApi.reportIssue({
      orderId: id,
      sku: items[1].sku!,
      binId: items[1].bin,
      issueType: 'ITEM_MISSING',
    });
    expect(await stepRoute(id)).toBe('Photo');
    await photoApi.uploadAndConfirm({uri: 'file:///bag.jpg', orderId: id});
    await rackApi.scan({qrCode: 'RA1-S2', orderId: id});

    expect((await availabilityApi.endShift()).eligible).toBe(false);
    expect((await orderApi.queue()).orders).toHaveLength(0);
    expect((await availabilityApi.startShift()).eligible).toBe(true);

    const [task] = await taskApi.list();
    await taskApi.update(task.id, {done: true});
    expect((await taskApi.list())[0].done).toBe(true);
    expect((await notificationApi.list()).unreadCount).toBe(1);
    await notificationApi.markAllRead();
    expect((await notificationApi.list()).unreadCount).toBe(0);
    await userApi.updateProfile({deviceId: 'HSD-9'});
    expect((await userApi.getProfile({sync: true})).deviceId).toBe('HSD-9');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses unknown calls instead of using the network, and resets on sign-out', async () => {
    await login();
    await expect(apiClient.get('/anything-new')).rejects.toMatchObject({code: 'DEMO_UNAVAILABLE'});
    await expect(bagApi.scan({qrCode: 'BAG-1', orderId: 'DEMO-1001'})).rejects.toMatchObject({
      code: 'DEMO_UNAVAILABLE',
    });
    await orderApi.accept('DEMO-1001');
    await authApi.logout(null);
    await login();
    expect((await orderApi.queue()).inProgressOrderId).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
