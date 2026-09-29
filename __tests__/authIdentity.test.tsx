import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Provider} from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {store} from '../src/store';
import {useAuth} from '../src/hooks/useAuth';
import {useProfile} from '../src/hooks/useProfile';
import {authActions} from '../src/store/slices/authSlice';
import {pickActions} from '../src/store/slices/pickSlice';
import {STORAGE_KEYS} from '../src/constants/config';
import {mapOperatorFromProfile} from '../src/services/api/mappers';
import {userApi} from '../src/services/api/userApi';
import type {HsdOrder} from '../src/types';

jest.mock('../src/services/socket/socketService', () => ({
  socketService: {
    connect: jest.fn(),
    disconnect: jest.fn(),
    reconnect: jest.fn(),
    on: jest.fn(() => () => {}),
  },
}));

type Profile = {
  id: string;
  pickerId: string;
  name: string;
  mobile: string;
  phone: string;
  email: string;
  role: string;
};

/** Fake backend: identity is resolved only from the Bearer token, like the real API. */
const ACCOUNTS: Record<string, {token: string; refresh: string; user: Profile}> = {
  '9000000001': {
    token: 'tok-A',
    refresh: 'ref-A',
    user: {id: 'hsd-A', pickerId: 'pk-A', name: 'Picker Alpha', mobile: '9000000001', phone: '9000000001', email: 'alpha@picker.test', role: 'picker'},
  },
  '9000000002': {
    token: 'tok-B',
    refresh: 'ref-B',
    user: {id: 'hsd-B', pickerId: 'pk-B', name: 'Picker Beta', mobile: '9000000002', phone: '9000000002', email: 'beta@picker.test', role: 'picker'},
  },
  // Backend misbehaving: returns a non-picker profile. Client must still refuse.
  '9000000004': {
    token: 'tok-ADM',
    refresh: 'ref-ADM',
    user: {id: 'hsd-ADM', pickerId: 'pk-ADM', name: 'Some Admin', mobile: '9000000004', phone: '9000000004', email: 'admin@x.test', role: 'admin'},
  },
};
const RIDER_PHONE = '9000000003';
const ROLE_DENIED = 'Access denied. HSD is available only for Picker users.';

let tokenOverride: Record<string, {status: number; code: string; message: string}> = {};
const calls: Array<{path: string; auth?: string; body?: any}> = [];

function json(status: number, body: unknown) {
  return Promise.resolve({ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(body))});
}
function fail(status: number, appCode: string, message: string) {
  return json(status, {success: false, message, data: null, error: {code: status, appCode, message}});
}
function ok(data: unknown) {
  return json(200, {success: true, data});
}

(globalThis as any).fetch = jest.fn((url: string, init: any = {}) => {
  const path = url.replace(/^.*\/api\/v1\/hhd/, '');
  const auth: string | undefined = init.headers?.Authorization;
  const body = init.body ? JSON.parse(init.body) : undefined;
  calls.push({path, auth, body});
  const token = auth?.replace('Bearer ', '');
  const byToken = Object.values(ACCOUNTS).find(a => a.token === token);

  if (path === '/auth/send-otp') {
    if (body.phone === RIDER_PHONE) {return fail(403, 'HSD_ROLE_FORBIDDEN', ROLE_DENIED);}
    return ok({channel: 'sms'});
  }
  if (path === '/auth/verify-otp') {
    const acct = ACCOUNTS[body.phone];
    if (!acct) {return fail(404, 'HSD_ACCOUNT_NOT_FOUND', 'No Picker account is registered with these details.');}
    if (body.otp !== '1234') {return fail(400, 'OTP_INVALID', 'Invalid or expired OTP. Please try again.');}
    return ok({token: acct.token, refreshToken: acct.refresh, expiresInSeconds: 3600, user: acct.user});
  }
  if (path === '/auth/refresh') {return fail(401, 'REFRESH_TOKEN_INVALID', 'Invalid or expired refresh token');}
  if (path === '/auth/logout') {return ok(null);}
  if (token && tokenOverride[token]) {
    const o = tokenOverride[token];
    return fail(o.status, o.code, o.message);
  }
  if (!byToken) {return fail(401, 'AUTH_REQUIRED', 'Not authorized to access this route');}
  if (path === '/auth/me' || path.startsWith('/users/profile')) {return ok(byToken.user);}
  return ok({});
});

let api: ReturnType<typeof useAuth> & {profile: ReturnType<typeof useProfile>};
function Harness() {
  const a = useAuth();
  const p = useProfile();
  api = {...a, profile: p};
  return null;
}

async function login(phone: string, otp = '1234') {
  await act(async () => {
    store.dispatch(authActions.setLoginMethod('phone'));
    store.dispatch(authActions.setMobile(phone));
  });
  let sent = false;
  await act(async () => {
    sent = await api.sendOtp({navigate: jest.fn()});
  });
  if (!sent) {return false;}
  await act(async () => {
    otp.split('').forEach(d => store.dispatch(authActions.appendOtp(d)));
  });
  let verified = false;
  await act(async () => {
    verified = await api.verify();
  });
  return verified;
}

const order = (id: string): HsdOrder => ({
  id,
  assignedAt: '',
  priority: 'normal',
  units: 1,
  lines: 1,
  zone: 'A',
  slaLabel: '',
  recommendedBag: '',
  status: 'picking',
  bag: {code: '', size: ''},
  rack: {code: '', slot: '', rider: ''},
});

describe('HSD auth identity (client)', () => {
  beforeAll(async () => {
    await AsyncStorage.clear();
    await act(async () => {
      TestRenderer.create(
        <Provider store={store}>
          <Harness />
        </Provider>,
      );
    });
    await act(async () => {
      await api.bootstrap();
    });
  });

  beforeEach(() => {
    calls.length = 0;
    tokenOverride = {};
  });

  it('TEST 1: Picker A login → session, profile and storage are Picker A', async () => {
    expect(await login('9000000001')).toBe(true);
    const {auth} = store.getState();
    expect(auth.status).toBe('authenticated');
    expect(auth.token).toBe('tok-A');
    expect(auth.operator).toMatchObject({id: 'hsd-A', pickerId: 'pk-A', name: 'Picker Alpha', email: 'alpha@picker.test', phone: '+91 90000 00001', role: 'Picker'});

    await act(async () => {
      await api.profile.refresh();
    });
    const profileCall = calls.find(c => c.path.startsWith('/users/profile'));
    expect(profileCall?.auth).toBe('Bearer tok-A');
    const rows = Object.fromEntries(api.profile.viewRows.map(r => [r.label, r.value]));
    expect(rows).toMatchObject({Name: 'Picker Alpha', Email: 'alpha@picker.test', Mobile: '+91 90000 00001', Role: 'Picker'});
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.sessionOwner))!)).toBe('hsd-A');
  });

  it('TEST 2a: session expiry keeps Picker A progress only for Picker A', async () => {
    await act(async () => {
      store.dispatch(pickActions.setOrder(order('ORD-A')));
      await api.forceSignOut();
    });
    expect(store.getState().auth.operator).toBeNull();
    expect(await AsyncStorage.getItem(STORAGE_KEYS.token)).toBeNull();
    expect(store.getState().pick.order.id).toBe('ORD-A');

    expect(await login('9000000001')).toBe(true);
    expect(store.getState().pick.order.id).toBe('ORD-A');
  });

  it('TEST 2b: Picker B after Picker A never sees A’s identity, order or scans', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.pendingScans,
      JSON.stringify([{id: 'scan-A', kind: 'bag', orderId: 'ORD-A', code: 'BAG-1', createdAt: 1}]),
    );
    await act(async () => {
      await api.forceSignOut();
    });
    calls.length = 0;
    expect(await login('9000000002')).toBe(true);
    const s = store.getState();
    expect(s.auth.operator).toMatchObject({id: 'hsd-B', name: 'Picker Beta', email: 'beta@picker.test', phone: '+91 90000 00002'});
    expect(s.pick.order.id).toBe('');
    expect(await AsyncStorage.getItem(STORAGE_KEYS.pendingScans)).toBeNull();

    await act(async () => {
      await api.profile.refresh();
    });
    const rows = Object.fromEntries(api.profile.viewRows.map(r => [r.label, r.value]));
    expect(rows).toMatchObject({Name: 'Picker Beta', Email: 'beta@picker.test', Mobile: '+91 90000 00002'});
    expect(JSON.stringify(s.auth)).not.toMatch(/Alpha|alpha@|9000000001|tok-A/);
    expect(calls.filter(c => c.auth).every(c => c.auth === 'Bearer tok-B')).toBe(true);
  });

  it('TEST 2c: explicit sign-out clears credentials, identity and work state', async () => {
    await act(async () => {
      store.dispatch(pickActions.setOrder(order('ORD-B')));
      await api.signOut();
    });
    const s = store.getState();
    expect(s.auth.operator).toBeNull();
    expect(s.auth.token).toBeNull();
    expect(s.pick.order.id).toBe('');
    for (const key of [STORAGE_KEYS.token, STORAGE_KEYS.refreshToken, STORAGE_KEYS.operator, STORAGE_KEYS.sessionOwner, STORAGE_KEYS.pendingScans]) {
      expect(await AsyncStorage.getItem(key)).toBeNull();
    }
    expect(calls.find(c => c.path === '/auth/logout')?.body).toEqual({refreshToken: 'ref-B'});
  });

  it('TEST 3: Rider is refused with the Picker-only message', async () => {
    expect(await login(RIDER_PHONE)).toBe(false);
    const {auth} = store.getState();
    expect(auth.status).not.toBe('authenticated');
    expect(auth.error).toBe(ROLE_DENIED);
    expect(calls.some(c => c.path === '/auth/verify-otp')).toBe(false);
  });

  it('TEST 4/5: a non-picker profile is never turned into a session', async () => {
    expect(await login('9000000004')).toBe(false);
    const {auth} = store.getState();
    expect(auth.status).not.toBe('authenticated');
    expect(auth.error).toBe(ROLE_DENIED);
    expect(await AsyncStorage.getItem(STORAGE_KEYS.token)).toBeNull();
  });

  it('invalid OTP shows the backend message and does not sign in', async () => {
    expect(await login('9000000001', '9999')).toBe(false);
    expect(store.getState().auth.error).toBe('Invalid or expired OTP. Please try again.');
  });

  it('TEST 6: expired token (refresh refused) raises the session-expired flow', async () => {
    expect(await login('9000000001')).toBe(true);
    tokenOverride['tok-A'] = {status: 401, code: 'AUTH_SESSION_EXPIRED', message: 'Session expired. Please log in again.'};
    await act(async () => {
      await api.profile.refresh();
    });
    expect(calls.some(c => c.path === '/auth/refresh')).toBe(true);
    expect(store.getState().device.sessionExpired).toBe(true);
    expect(store.getState().device.sessionEndReason).toBeNull();
    await act(async () => {
      await api.forceSignOut();
    });
    expect(store.getState().device.sessionExpired).toBe(false);
  });

  it('access revoked mid-session (e.g. made inactive) ends the session with the reason', async () => {
    expect(await login('9000000001')).toBe(true);
    const reason = 'Your Picker account is not active. Please contact your supervisor.';
    tokenOverride['tok-A'] = {status: 403, code: 'USER_INACTIVE', message: reason};
    await act(async () => {
      await userApi.getProfile().catch(() => null);
    });
    expect(store.getState().device.sessionExpired).toBe(true);
    expect(store.getState().device.sessionEndReason).toBe(reason);
    await act(async () => {
      await api.forceSignOut();
    });
  });
});

describe('mapOperatorFromProfile', () => {
  it('never inherits identity from a previous account', () => {
    const a = mapOperatorFromProfile({id: 'hsd-A', name: 'Picker Alpha', mobile: '9000000001', email: 'alpha@picker.test', role: 'picker'});
    const b = mapOperatorFromProfile({id: 'hsd-B', role: 'picker'}, {...a, todayComplete: 9});
    expect(b.name).toBe('');
    expect(b.email).toBe('');
    expect(b.phone).toBe('');
    expect(b.todayComplete).toBe(0);
  });

  it('keeps stats only for the same account', () => {
    const a = mapOperatorFromProfile({id: 'hsd-A', name: 'Picker Alpha', role: 'picker'});
    const again = mapOperatorFromProfile({id: 'hsd-A', name: 'Picker Alpha', role: 'picker'}, {...a, todayComplete: 7});
    expect(again.todayComplete).toBe(7);
  });
});
