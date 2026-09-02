import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import type {Rack} from '../../types';

export const rackApi = {
  async scan(params: {
    qrCode: string;
    orderId: string;
    riderId?: string;
    pickTime?: string;
  }): Promise<Rack> {
    if (config.USE_MOCK) {
      await delay();
      return mockOrder.rack;
    }
    return apiClient.post('/racks/scan', params);
  },
};
