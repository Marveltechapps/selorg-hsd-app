import {store} from '../../store';
import {deviceActions} from '../../store/slices/deviceSlice';

/** Auth endpoints that can return 401 without an expired session. */
const PUBLIC_AUTH_PATHS = [
  '/auth/send-otp',
  '/auth/resend-otp',
  '/auth/verify-otp',
  '/auth/refresh',
];

/**
 * Surface the existing SessionExpiredModal when an authenticated API call
 * receives 401. Does not clear credentials — forceSignOut on the modal does.
 */
export function notifyUnauthorized(path: string): void {
  if (PUBLIC_AUTH_PATHS.some(p => path.startsWith(p))) {
    return;
  }
  const {auth, device} = store.getState();
  if (auth.status !== 'authenticated' || device.sessionExpired) {
    return;
  }
  store.dispatch(deviceActions.expireSession());
}
