import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {authActions} from '../store/slices/authSlice';
import {formatOtpDest} from '../utils';

export function useOtp() {
  const dispatch = useAppDispatch();
  const {otp, method, mobile, email} = useAppSelector(s => s.auth);

  const append = useCallback(
    (digit: string) => dispatch(authActions.appendOtp(digit)),
    [dispatch],
  );
  const remove = useCallback(() => dispatch(authActions.deleteOtp()), [dispatch]);

  return {
    otp,
    digits: [otp[0] ?? '', otp[1] ?? '', otp[2] ?? '', otp[3] ?? ''],
    complete: /^\d{4}$/.test(otp),
    dest: formatOtpDest(method, mobile, email),
    append,
    remove,
  };
}
