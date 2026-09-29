import {apiClient} from './client';
import {assertPickerProfile, mapOperatorFromProfile, type BackendHsdProfile} from './mappers';
import {digitsOnly} from '../../utils';
import type {AuthSession, Operator, SendOtpPayload, VerifyOtpPayload} from '../../types';

interface VerifyOtpResponse {
  token: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  user: BackendHsdProfile;
}

interface RefreshResponse {
  token: string;
  refreshToken: string;
  expiresInSeconds?: number;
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

function mapBackendUser(user: BackendHsdProfile): Operator {
  assertPickerProfile(user);
  return mapOperatorFromProfile(user);
}

/**
 * HSD auth always talks to the live backend: the authenticated Picker account
 * is the only source of identity, so there is no mock session path here.
 */
export const authApi = {
  async sendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    await apiClient.post('/auth/send-otp', otpIdentity(payload), {retry: false});
    return {sent: true};
  },

  async resendOtp(payload: SendOtpPayload): Promise<{sent: true}> {
    await apiClient.post('/auth/resend-otp', otpIdentity(payload), {retry: false});
    return {sent: true};
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSession> {
    const res = await apiClient.post<VerifyOtpResponse>(
      '/auth/verify-otp',
      {
        ...otpIdentity(payload),
        otp: payload.otp,
      },
      {skipAuth: true, retry: false},
    );
    return {
      token: res.token,
      refreshToken: res.refreshToken ?? null,
      expiresInSeconds: res.expiresInSeconds,
      operator: mapBackendUser(res.user),
    };
  },

  /**
   * Rotate access + refresh tokens. Public endpoint — do not send Bearer.
   * Called from apiClient on 401; also usable from bootstrap.
   */
  async refresh(refreshToken: string, deviceId?: string): Promise<RefreshResponse> {
    return apiClient.post<RefreshResponse>(
      '/auth/refresh',
      {refreshToken, ...(deviceId ? {deviceId} : {})},
      {skipAuth: true, skipRefresh: true, retry: false},
    );
  },

  async me(): Promise<Operator> {
    const user = await apiClient.get<BackendHsdProfile>('/auth/me');
    return mapBackendUser(user);
  },

  async logout(refreshToken?: string | null): Promise<void> {
    await apiClient.post(
      '/auth/logout',
      refreshToken ? {refreshToken} : {},
      {retry: false, skipRefresh: true},
    );
  },
};
