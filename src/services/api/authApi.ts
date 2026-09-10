import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOperator} from '../../mock';
import {mapOperatorFromProfile} from './mappers';
import {digitsOnly} from '../../utils';
import type {AuthSession, Operator, SendOtpPayload, VerifyOtpPayload} from '../../types';

interface BackendUser {
  _id?: string;
  id?: string;
  mobile?: string | null;
  phone?: string | null;
  name?: string | null;
  role: string;
  email?: string | null;
  warehouse?: string | null;
  darkstore?: string | null;
  deviceId?: string | null;
  shift?: {startTime?: string; endTime?: string} | null;
}

/** Same identity shape as PickerApp: phone + preferredChannel for SMS. */
function otpIdentity(payload: {method: SendOtpPayload['method']; mobile?: string; email?: string}) {
  if (payload.method === 'phone') {
    const phone = digitsOnly(payload.mobile ?? '');
    return {
      phone,
      mobile: phone,
      preferredChannel: 'sms' as const,
    };
  }
  return {email: (payload.email ?? '').trim().toLowerCase()};
}

function mapBackendUser(user: BackendUser): Operator {
  return mapOperatorFromProfile(user);
}

export const authApi = {
  async sendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    if (config.USE_MOCK) {
      await delay();
      return {sent: true};
    }
    await apiClient.post('/auth/send-otp', otpIdentity(payload));
    return {sent: true};
  },

  async resendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    if (config.USE_MOCK) {
      await delay();
      return {sent: true};
    }
    await apiClient.post('/auth/resend-otp', otpIdentity(payload));
    return {sent: true};
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSession> {
    if (config.USE_MOCK) {
      await delay();
      return {token: `mock-token-${Date.now()}`, operator: mockOperator};
    }
    const res = await apiClient.post<{token: string; user: BackendUser}>('/auth/verify-otp', {
      ...otpIdentity(payload),
      otp: payload.otp,
    });
    return {token: res.token, operator: mapBackendUser(res.user)};
  },

  async me(): Promise<Operator> {
    if (config.USE_MOCK) {
      await delay(120);
      return mockOperator;
    }
    const user = await apiClient.get<BackendUser>('/auth/me');
    return mapBackendUser(user);
  },

  async logout(): Promise<void> {
    if (config.USE_MOCK) {
      await delay(120);
      return;
    }
    await apiClient.post('/auth/logout');
  },
};
