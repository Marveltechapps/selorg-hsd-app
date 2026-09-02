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

  async heartbeat(): Promise<{ok: true}> {
    if (config.USE_MOCK) {
      return {ok: true};
    }
    return apiClient.post('/users/heartbeat');
  },
};
