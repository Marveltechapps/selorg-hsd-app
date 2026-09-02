import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import type {Bag} from '../../types';

export const bagApi = {
  async scan(params: {qrCode: string; orderId: string}): Promise<Bag> {
    if (config.USE_MOCK) {
      await delay();
      return mockOrder.bag;
    }
    return apiClient.post('/bags/scan', params);
  },

  async update(bagId: string, patch: {status?: string; photoUrl?: string}): Promise<{ok: true}> {
    if (config.USE_MOCK) {
      await delay(150);
      return {ok: true};
    }
    return apiClient.put(`/bags/${bagId}`, patch);
  },
};
