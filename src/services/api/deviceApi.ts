import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';
import {SEED} from '../../constants/config';
import type {DeviceInfo} from '../../types';

export const deviceApi = {
  async current(): Promise<DeviceInfo> {
    if (config.USE_MOCK) {
      await delay(120);
      return {deviceId: SEED.deviceId, darkstore: SEED.darkstore, shift: '09:00 — 18:00'};
    }
    return apiClient.get('/devices/current');
  },

  async heartbeat(params?: {
    deviceId?: string;
    batteryLevel?: number;
  }): Promise<{ok: true}> {
    if (config.USE_MOCK) {
      return {ok: true};
    }
    const body: {deviceId?: string; batteryLevel?: number} = {};
    if (params?.deviceId && params.deviceId !== 'N/A') {
      body.deviceId = params.deviceId;
    }
    if (
      typeof params?.batteryLevel === 'number' &&
      params.batteryLevel >= 0 &&
      params.batteryLevel <= 100
    ) {
      body.batteryLevel = Math.round(params.batteryLevel);
    }
    await apiClient.post('/users/heartbeat', body);
    return {ok: true};
  },
};
