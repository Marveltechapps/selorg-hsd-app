import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {authActions} from '../store/slices/authSlice';
import {deviceActions} from '../store/slices/deviceSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {authApi} from '../services/api';
import {storageService} from '../services/storage/storageService';
import {socketService} from '../services/socket/socketService';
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
  }
  await storageService.setItem(storageService.KEYS.operator, session.operator);
}

function apiMessage(e: unknown, fallback: string): string {
  const err = e as ApiError | undefined;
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
      const operator = await storageService.getItem<Operator>(storageService.KEYS.operator);

      if (token && operator) {
        dispatch(authActions.hydrated({token, operator}));
        socketService.connect(token);
        try {
          const me = await authApi.me();
          dispatch(authActions.setOperator(me));
          await storageService.setItem(storageService.KEYS.operator, me);
        } catch (e) {
          const err = e as ApiError;
          if (err?.status === 401) {
            await storageService.clearAuth();
            socketService.disconnect();
            dispatch(authActions.bootstrapDone());
          }
        }
        return;
      }

      if (refreshToken && !token) {
        try {
          const rotated = await authApi.refresh(
            refreshToken,
            operator?.deviceId && operator.deviceId !== 'N/A' ? operator.deviceId : undefined,
          );
          await storageService.setItem(storageService.KEYS.token, rotated.token);
          await storageService.setItem(storageService.KEYS.refreshToken, rotated.refreshToken);
          const me = await authApi.me();
          await persistSession({
            token: rotated.token,
            refreshToken: rotated.refreshToken,
            operator: me,
          });
          dispatch(authActions.hydrated({token: rotated.token, operator: me}));
          socketService.connect(rotated.token);
          return;
        } catch {
          await storageService.clearAuth();
        }
      }

      if (token || operator || refreshToken) {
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
        dispatch(authActions.setError(apiMessage(e, 'Could not send OTP')));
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
      await persistSession(session);
      socketService.connect(session.token);
      dispatch(authActions.authenticated({token: session.token, operator: session.operator}));
      return true;
    } catch (e) {
      dispatch(authActions.setError(apiMessage(e, 'Verification failed')));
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
      dispatch(authActions.setError(apiMessage(e, 'Could not resend OTP')));
      return false;
    }
  }, [dispatch, auth.method, auth.mobile, auth.email, auth.sendingOtp]);

  const signOut = useCallback(async () => {
    const refreshToken = await storageService.getItem<string>(storageService.KEYS.refreshToken);
    try {
      await authApi.logout(refreshToken);
    } catch {
      // ignore
    }
    await storageService.clearAuth();
    socketService.disconnect();
    dispatch(authActions.signedOut());
    dispatch(deviceActions.resetDevice());
    dispatch(scannerActions.resetScanner());
  }, [dispatch]);

  /** session-expiry: keep pick progress, drop credentials only */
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
