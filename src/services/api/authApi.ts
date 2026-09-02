import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOperator} from '../../mock';
import type {AuthSession, Operator, SendOtpPayload, VerifyOtpPayload} from '../../types';

export const authApi = {
  async sendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    if (config.USE_MOCK) {
      await delay();
      return {sent: true};
    }
    return apiClient.post('/auth/send-otp', {
      mobile: payload.mobile,
      email: payload.email,
    });
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSession> {
    if (config.USE_MOCK) {
      await delay();
      return {token: `mock-token-${Date.now()}`, operator: mockOperator};
    }
    return apiClient.post('/auth/verify-otp', {
      mobile: payload.mobile,
      email: payload.email,
      otp: payload.otp,
    });
  },

  async me(): Promise<Operator> {
    if (config.USE_MOCK) {
      await delay(120);
      return mockOperator;
    }
    return apiClient.get('/auth/me');
  },

  async logout(): Promise<void> {
    if (config.USE_MOCK) {
      await delay(120);
      return;
    }
    await apiClient.post('/auth/logout');
  },
};
