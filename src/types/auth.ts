export type LoginMethod = 'phone' | 'email';

export type AuthStatus = 'bootstrapping' | 'idle' | 'otpSent' | 'authenticated';

export interface Operator {
  name: string;
  initials: string;
  phone: string;
  role: string;
  zone: string;
  deviceId: string;
  darkstore: string;
  shift: string;
  todayComplete: number;
  accuracy: string;
  avgTime: string;
  email?: string;
  warehouse?: string;
  mobile?: string;
}

export interface SendOtpPayload {
  method: LoginMethod;
  mobile?: string;
  email?: string;
}

export interface VerifyOtpPayload {
  method: LoginMethod;
  mobile?: string;
  email?: string;
  otp: string;
}

export interface AuthSession {
  token: string;
  refreshToken?: string | null;
  expiresInSeconds?: number;
  operator: Operator;
}
