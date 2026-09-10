import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {authActions} from '../store/slices/authSlice';
import {deviceActions} from '../store/slices/deviceSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {authApi} from '../services/api';
import {storageService} from '../services/storage/storageService';
import {socketService} from '../services/socket/socketService';
import {isValidEmail, isValidMobile} from '../utils';
import type {Operator} from '../types';

interface OtpNav {
  navigate: (screen: 'Otp') => void;
}

export function useAuth() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(s => s.auth);

  const canSend =
    auth.method === 'phone' ? isValidMobile(auth.mobile) : isValidEmail(auth.email);

  const bootstrap = useCallback(async () => {
    try {
      const token = await storageService.getItem<string>(storageService.KEYS.token);
      const operator = await storageService.getItem<Operator>(storageService.KEYS.operator);
      if (token && operator) {
        dispatch(authActions.hydrated({token, operator}));
        socketService.connect(token);
        return;
      }
      // Orphan token or operator alone — clear so Login is not stuck mid-session
      if (token || operator) {
        await storageService.clearAuth();
      }
    } catch {
      // fall through to Login
    }
    dispatch(authActions.bootstrapDone());
  }, [dispatch]);

  const sendOtp = useCallback(
    async (navigation: OtpNav) => {
      if (!canSend) {
        return;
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
      } catch (e: any) {
        dispatch(authActions.setError(e?.message ?? 'Could not send OTP'));
      }
    },
    [canSend, dispatch, auth.method, auth.mobile, auth.email],
  );

  const verify = useCallback(async () => {
    if (auth.otp.length < 4) {
      return;
    }
    dispatch(authActions.setVerifying(true));
    try {
      const session = await authApi.verifyOtp({
        method: auth.method,
        mobile: auth.mobile,
        email: auth.email,
        otp: auth.otp,
      });
      await storageService.setItem(storageService.KEYS.token, session.token);
      await storageService.setItem(storageService.KEYS.operator, session.operator);
      socketService.connect(session.token);
      dispatch(authActions.authenticated(session));
    } catch (e: any) {
      dispatch(authActions.setError(e?.message ?? 'Verification failed'));
    }
  }, [auth.otp, auth.method, auth.mobile, auth.email, dispatch]);

  const resendOtp = useCallback(async () => {
    dispatch(authActions.setSendingOtp(true));
    try {
      await authApi.resendOtp({
        method: auth.method,
        mobile: auth.mobile,
        email: auth.email,
      });
      dispatch(authActions.otpResent());
      return true;
    } catch (e: any) {
      dispatch(authActions.setError(e?.message ?? 'Could not resend OTP'));
      return false;
    }
  }, [dispatch, auth.method, auth.mobile, auth.email]);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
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
    await storageService.clearAuth();
    socketService.disconnect();
    dispatch(deviceActions.clearExpiredSession());
    dispatch(authActions.sessionCleared());
    dispatch(scannerActions.dismissFeedback());
  }, [dispatch]);

  return {auth, canSend, bootstrap, sendOtp, resendOtp, verify, signOut, forceSignOut};
}
