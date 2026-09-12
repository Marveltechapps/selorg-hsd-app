import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {AuthStatus, LoginMethod, Operator} from '../../types';

interface AuthSliceState {
  method: LoginMethod;
  mobile: string;
  email: string;
  otp: string;
  status: AuthStatus;
  operator: Operator | null;
  token: string | null;
  verifying: boolean;
  sendingOtp: boolean;
  error: string | null;
}

const initialState: AuthSliceState = {
  method: 'phone',
  mobile: '',
  email: '',
  otp: '',
  status: 'bootstrapping',
  operator: null,
  token: null,
  verifying: false,
  sendingOtp: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setLoginMethod(state, action: PayloadAction<LoginMethod>) {
      state.method = action.payload;
      state.error = null;
    },
    setMobile(state, action: PayloadAction<string>) {
      state.mobile = action.payload.replace(/\D/g, '').slice(0, 10);
      state.error = null;
    },
    setEmail(state, action: PayloadAction<string>) {
      state.email = action.payload.slice(0, 60);
      state.error = null;
    },
    appendOtp(state, action: PayloadAction<string>) {
      if (state.otp.length < 4) {
        state.otp += action.payload;
        state.error = null;
      }
    },
    deleteOtp(state) {
      state.otp = state.otp.slice(0, -1);
      state.error = null;
    },
    clearOtp(state) {
      state.otp = '';
      state.error = null;
    },
    setSendingOtp(state, action: PayloadAction<boolean>) {
      state.sendingOtp = action.payload;
    },
    otpSent(state) {
      state.status = 'otpSent';
      state.otp = '';
      state.sendingOtp = false;
      state.error = null;
    },
    otpResent(state) {
      state.otp = '';
      state.sendingOtp = false;
      state.error = null;
    },
    setVerifying(state, action: PayloadAction<boolean>) {
      state.verifying = action.payload;
    },
    authenticated(state, action: PayloadAction<{token: string; operator: Operator}>) {
      state.status = 'authenticated';
      state.token = action.payload.token;
      state.operator = action.payload.operator;
      state.verifying = false;
      state.error = null;
    },
    hydrated(state, action: PayloadAction<{token: string; operator: Operator}>) {
      state.status = 'authenticated';
      state.token = action.payload.token;
      state.operator = action.payload.operator;
    },
    /** Cold-start finished with no valid session — show Login. */
    bootstrapDone(state) {
      if (state.status === 'bootstrapping') {
        state.status = 'idle';
      }
    },
    setOperator(state, action: PayloadAction<Operator>) {
      state.operator = action.payload;
    },
    signedOut() {
      return {...initialState, status: 'idle' as const};
    },
    /** session-expiry: drop credentials but keep form nothing; pick slice untouched elsewhere */
    sessionCleared(state) {
      state.status = 'idle';
      state.token = null;
      state.operator = null;
      state.otp = '';
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
      state.verifying = false;
      state.sendingOtp = false;
    },
  },
});

export const authActions = authSlice.actions;
export default authSlice.reducer;
