import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOperator} from '../../mock';
import type {AuthSession, Operator, SendOtpPayload, VerifyOtpPayload} from '../../types';

interface BackendUser {
  _id?: string;
  id?: string;
  mobile: string;
  name?: string | null;
  role: string;
  email?: string | null;
  warehouse?: string | null;
  deviceId?: string | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase())
    .join('')
    .slice(0, 2);
}

function formatMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return mobile;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function mapBackendUser(user: BackendUser): Operator {
  const name = user.name?.trim() || 'Operator';
  return {
    name,
    initials: initials(name),
    phone: formatMobile(user.mobile),
    role: capitalize(user.role),
    zone: user.warehouse ?? 'N/A',
    deviceId: user.deviceId ?? 'N/A',
    darkstore: user.warehouse ?? 'N/A',
    shift: 'N/A',
    todayComplete: 0,
    accuracy: 'N/A',
    avgTime: 'N/A',
  };
}

export const authApi = {
  async sendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    if (config.USE_MOCK) {
      await delay();
      return {sent: true};
    }
    await apiClient.post('/auth/send-otp', {
      mobile: payload.mobile,
      email: payload.email,
    });
    return {sent: true};
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSession> {
    if (config.USE_MOCK) {
      await delay();
      return {token: `mock-token-${Date.now()}`, operator: mockOperator};
    }
    const res = await apiClient.post<{token: string; user: BackendUser}>(
      '/auth/verify-otp',
      {
        mobile: payload.mobile,
        email: payload.email,
        otp: payload.otp,
      },
    );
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
