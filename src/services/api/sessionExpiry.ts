import {store} from '../../store';
import {deviceActions} from '../../store/slices/deviceSlice';

/** Auth endpoints that can return 401 without an expired session. */
const PUBLIC_AUTH_PATHS = [
  '/auth/send-otp',
  '/auth/resend-otp',
  '/auth/verify-otp',
  '/auth/refresh',
  '/auth/logout',
];

/**
 * Backend codes meaning this account may no longer use HSD at all (not just
 * an expired token). They end the session instead of surfacing as a
 * per-screen error.
 */
export const HSD_ACCESS_REVOKED_CODES = [
  'HSD_ROLE_FORBIDDEN',
  'HSD_ACCOUNT_NOT_FOUND',
  'HSD_IDENTITY_CONFLICT',
  'USER_INACTIVE',
  'AUTH_WRONG_AUDIENCE',
];

export function isAccessRevokedCode(code?: string | null): boolean {
  return !!code && HSD_ACCESS_REVOKED_CODES.includes(code);
}

/**
 * Surface the existing SessionExpiredModal when an authenticated API call
 * receives 401 (or an access-revoked 403). Does not clear credentials —
 * forceSignOut on the modal does.
 */
export function notifyUnauthorized(path: string, reason?: string): void {
  if (PUBLIC_AUTH_PATHS.some(p => path.startsWith(p))) {
    return;
  }
  const {auth, device} = store.getState();
  if (auth.status !== 'authenticated' || device.sessionExpired) {
    return;
  }
  store.dispatch(deviceActions.expireSession(reason));
}
