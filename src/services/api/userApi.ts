import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export interface UserProfile {
  id: string;
  mobile: string;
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
  async getProfile(opts?: {sync?: boolean}): Promise<UserProfile> {
    if (config.USE_MOCK) {
      await delay(120);
      return {id: 'mock-id', mobile: '9876543210', name: 'Ravi Kumar', role: 'picker', isActive: true};
    }
    const query = opts?.sync ? '?sync=1' : '';
    return apiClient.get<UserProfile>(`/users/profile${query}`);
  },

  async updateProfile(patch: {
    name?: string;
    email?: string;
    warehouse?: string;
    darkstore?: string;
    mobile?: string;
    deviceId?: string;
    shift?: {
      startTime?: string;
      endTime?: string;
      breakScheduled?: string;
      dailyTarget?: number;
      shiftTarget?: number;
    };
  }): Promise<UserProfile> {
    if (config.USE_MOCK) {
      await delay(150);
      return {id: 'mock-id', mobile: '9876543210', name: patch.name ?? 'Ravi Kumar', role: 'picker', isActive: true};
    }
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
