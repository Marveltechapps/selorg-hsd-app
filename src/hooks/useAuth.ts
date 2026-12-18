import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import type {AppDispatch} from '../store';
import {authActions} from '../store/slices/authSlice';
import {deviceActions} from '../store/slices/deviceSlice';
import {pickActions} from '../store/slices/pickSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {authApi} from '../services/api';
import {isNetworkLikeError} from '../services/api/mappers';
import {storageService} from '../services/storage/storageService';
import {socketService} from '../services/socket/socketService';
import {replayPendingScans} from '../services/scan/offlineQueue';
import {isValidEmail, isValidMobile, isValidOtp, validateLoginIdentity} from '../utils';
import type {ApiError, Operator} from '../types';

interface OtpNav {
  navigate: (screen: 'Otp') => void;
}

async function persistSession(session: {
  token: string;
  refreshToken?: string | null;
  operator: Operator;
}): Promise<void> {
  await storageService.setItem(storageService.KEYS.token, session.token);
  if (session.refreshToken) {
    await storageService.setItem(storageService.KEYS.refreshToken, session.refreshToken);
  } else {
    await storageService.removeItem(storageService.KEYS.refreshToken);
  }
  await storageService.setItem(storageService.KEYS.operator, session.operator);
}

/** Drop every piece of another account's work state (pick run, scanner, offline scans). */
async function clearUserScopedState(dispatch: AppDispatch): Promise<void> {
  await storageService.clearUserData();
  dispatch(pickActions.resetPick());
  dispatch(scannerActions.resetScanner());
  dispatch(deviceActions.setPendingCount(0));
}

/**
 * Pick progress and queued scans survive a session expiry so the same picker
 * can resume. When a different account signs in, they are discarded.
 */
async function claimDeviceForOperator(dispatch: AppDispatch, operatorId: string): Promise<void> {
  const owner = await storageService.getItem<string>(storageService.KEYS.sessionOwner);
  if (owner !== operatorId) {
    await clearUserScopedState(dispatch);
  }
  await storageService.setItem(storageService.KEYS.sessionOwner, operatorId);
}

function isAuthRejection(e: unknown): boolean {
  const status = (e as ApiError | undefined)?.status;
  return status === 401 || status === 403 || status === 404;
}

function apiMessage(e: unknown, fallback: string): string {
  const err = e as ApiError | undefined;
  if (isNetworkLikeError(err)) {
    return 'Cannot reach the server. Check your connection and try again.';
  }
  if (err?.status != null && err.status >= 500) {
    return fallback;
  }
  return err?.message ?? fallback;
}

export function useAuth() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(s => s.auth);

  const canSend =
    auth.method === 'phone' ? isValidMobile(auth.mobile) : isValidEmail(auth.email);

  const bootstrap = useCallback(async () => {
    try {
      const token = await storageService.getItem<string>(storageService.KEYS.token);
      const refreshToken = await storageService.getItem<string>(
        storageService.KEYS.refreshToken,
      );
      const stored = await storageService.getItem<Operator>(storageService.KEYS.operator);

      if (token) {
        // Validate the stored session against the backend before showing any
        // identity; the stored operator is only an offline fallback.
        try {
          const me = await authApi.me();
          const liveToken =
            (await storageService.getItem<string>(storageService.KEYS.token)) ?? token;
          await storageService.setItem(storageService.KEYS.operator, me);
          await claimDeviceForOperator(dispatch, me.id);
          dispatch(authActions.hydrated({token: liveToken, operator: me}));
          socketService.connect(liveToken);
          return;
        } catch (e) {
          const status = (e as ApiError | undefined)?.status ?? 0;
          // Backend restarts and 5xx must not wipe a still-valid refresh session.
          if (isNetworkLikeError(e as ApiError) || status >= 500) {
            if (stored?.id) {
              dispatch(authActions.hydrated({token, operator: stored}));
              socketService.connect(token);
            } else {
              dispatch(authActions.bootstrapDone());
            }
            return;
          }
          if (!refreshToken || !isAuthRejection(e)) {
            await storageService.clearAuth();
            socketService.disconnect();
            if (isAuthRejection(e) && status !== 401) {
              dispatch(authActions.setError(apiMessage(e, 'Please sign in again.')));
            }
            dispatch(authActions.bootstrapDone());
            return;
          }
          // Access rejected but a refresh token remains — rotate below.
        }
      }

      if (refreshToken) {
        try {
          const rotated = await authApi.refresh(
            refreshToken,
            stored?.deviceId && stored.deviceId !== 'N/A' ? stored.deviceId : undefined,
          );
          await storageService.setItem(storageService.KEYS.token, rotated.token);
          await storageService.setItem(storageService.KEYS.refreshToken, rotated.refreshToken);
          const me = await authApi.me();
          await persistSession({
            token: rotated.token,
            refreshToken: rotated.refreshToken,
            operator: me,
          });
          await claimDeviceForOperator(dispatch, me.id);
          dispatch(authActions.hydrated({token: rotated.token, operator: me}));
          socketService.connect(rotated.token);
          return;
        } catch (e) {
          const status = (e as ApiError | undefined)?.status ?? 0;
          if (isNetworkLikeError(e as ApiError) || status >= 500) {
            if (stored?.id) {
              dispatch(authActions.hydrated({token: token || '', operator: stored}));
            } else {
              dispatch(authActions.bootstrapDone());
            }
            return;
          }
          await storageService.clearAuth();
          dispatch(authActions.bootstrapDone());
          return;
        }
      }

      if (stored) {
        await storageService.clearAuth();
      }
    } catch {
      // fall through to Login
    }
    dispatch(authActions.bootstrapDone());
  }, [dispatch]);

  const sendOtp = useCallback(
    async (navigation: OtpNav): Promise<boolean> => {
      if (auth.sendingOtp) {
        return false;
      }
      const fieldErrors = validateLoginIdentity({
        method: auth.method,
        mobile: auth.mobile,
        email: auth.email,
      });
      if (fieldErrors) {
        dispatch(
          authActions.setError(
            fieldErrors.mobile || fieldErrors.email || fieldErrors.form || 'Check your details',
          ),
        );
        return false;
      }
      dispatch(authActions.setSendingOtp(true));
      try {
        await authApi.sendOtp({
          method: auth.method,
          mobile: auth.mobile,
          email: auth.email,
        });
        dispatch(authActions.otpSent());
        navigation.navigate('Otp');
        return true;
      } catch (e) {
        dispatch(authActions.setError(apiMessage(e, 'Could not send OTP. Please try again.')));
        return false;
      }
    },
    [dispatch, auth.method, auth.mobile, auth.email, auth.sendingOtp],
  );

  const verify = useCallback(async (): Promise<boolean> => {
    if (auth.verifying) {
      return false;
    }
    if (!isValidOtp(auth.otp)) {
      dispatch(authActions.setError('Enter the 4-digit OTP.'));
      return false;
    }
    dispatch(authActions.setVerifying(true));
    try {
      const session = await authApi.verifyOtp({
        method: auth.method,
        mobile: auth.mobile,
        email: auth.email,
        otp: auth.otp,
      });
      // Replace any previous account's credentials before the new session is used.
      socketService.disconnect();
      await storageService.clearAuth();
      await persistSession(session);
      await claimDeviceForOperator(dispatch, session.operator.id);
      dispatch(deviceActions.clearExpiredSession());
      socketService.connect(session.token);
      dispatch(authActions.authenticated({token: session.token, operator: session.operator}));
      return true;
    } catch (e) {
      dispatch(authActions.setError(apiMessage(e, 'Verification failed. Please try again.')));
      return false;
    }
  }, [auth.otp, auth.method, auth.mobile, auth.email, auth.verifying, dispatch]);

  const resendOtp = useCallback(async () => {
    if (auth.sendingOtp) {
      return false;
    }
    dispatch(authActions.setSendingOtp(true));
    try {
      await authApi.resendOtp({
        method: auth.method,
        mobile: auth.mobile,
        email: auth.email,
      });
      dispatch(authActions.otpResent());
      return true;
    } catch (e) {
      dispatch(authActions.setError(apiMessage(e, 'Could not resend OTP. Please try again.')));
      return false;
    }
  }, [dispatch, auth.method, auth.mobile, auth.email, auth.sendingOtp]);

  /** Explicit sign-out: this operator is done on this device. */
  const signOut = useCallback(async () => {
    try {
      // Flush queued scans while this operator's session is still valid.
      await replayPendingScans();
    } catch {
      // unsynced scans are discarded with the session below
    }
    const refreshToken = await storageService.getItem<string>(storageService.KEYS.refreshToken);
    try {
      await authApi.logout(refreshToken);
    } catch {
      // ignore — local session is cleared regardless
    }
    await storageService.clearAuth();
    await clearUserScopedState(dispatch);
    socketService.disconnect();
    dispatch(authActions.signedOut());
    dispatch(deviceActions.resetDevice());
  }, [dispatch]);

  /** session-expiry: keep pick progress for the same operator, drop credentials only */
  const forceSignOut = useCallback(async () => {
    const refreshToken = await storageService.getItem<string>(storageService.KEYS.refreshToken);
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // ignore — still clear local session
    }
    await storageService.clearAuth();
    socketService.disconnect();
    dispatch(deviceActions.clearExpiredSession());
    dispatch(authActions.sessionCleared());
    dispatch(scannerActions.dismissFeedback());
  }, [dispatch]);

  return {auth, canSend, bootstrap, sendOtp, resendOtp, verify, signOut, forceSignOut};
}
