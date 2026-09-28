import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export interface UserProfile {
  id: string;
  pickerId?: string | null;
  mobile: string | null;
  phone?: string | null;
  name?: string | null;
  email?: string | null;
  warehouse?: string | null;
  darkstore?: string | null;
  role: string;
  deviceId?: string | null;
  isActive: boolean;
  lastLogin?: string | null;
  shift?: {
    startTime?: string;
    endTime?: string;
    breakScheduled?: string;
    dailyTarget?: number;
    shiftTarget?: number;
  } | null;
}

export interface UserEmployment {
  [key: string]: unknown;
}

export interface UserContract {
  [key: string]: unknown;
}

export interface LinkedPickerProfile {
  linked: boolean;
  picker: {
    name?: string;
    email?: string;
    phone?: string;
    status?: string;
    photoUri?: string;
  } | null;
}

export const userApi = {
  /** Always the authenticated account — resolved from the Bearer session. */
  async getProfile(opts?: {sync?: boolean}): Promise<UserProfile> {
    const query = opts?.sync ? '?sync=1' : '';
    return apiClient.get<UserProfile>(`/users/profile${query}`);
  },

  /** Name / email / phone belong to the Picker account and are not sent. */
  async updateProfile(patch: {
    warehouse?: string;
    darkstore?: string;
    deviceId?: string;
    shift?: {
      startTime?: string;
      endTime?: string;
      breakScheduled?: string;
      dailyTarget?: number;
      shiftTarget?: number;
    };
  }): Promise<UserProfile> {
    return apiClient.put<UserProfile>('/users/profile', patch);
  },

  async getEmployment(): Promise<UserEmployment> {
    if (config.USE_MOCK) {
      await delay(120);
      return {};
    }
    return apiClient.get<UserEmployment>('/users/employment');
  },

  async getContract(): Promise<UserContract> {
    if (config.USE_MOCK) {
      await delay(120);
      return {};
    }
    return apiClient.get<UserContract>('/users/contract');
  },

  async getLinkedPickerProfile(): Promise<LinkedPickerProfile> {
    if (config.USE_MOCK) {
      await delay(120);
      return {linked: false, picker: null};
    }
    return apiClient.get<LinkedPickerProfile>('/users/linked-picker-profile');
  },

  async heartbeat(params: {deviceId?: string; batteryLevel?: number}): Promise<void> {
    if (config.USE_MOCK) {
      await delay(80);
      return;
    }
    await apiClient.post('/users/heartbeat', params);
  },
};
