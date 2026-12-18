import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import type {Rack} from '../../types';

function idemHeaders(key?: string): Record<string, string> | undefined {
  return key ? {'Idempotency-Key': key} : undefined;
}

export const rackApi = {
  async scan(
    params: {
      qrCode: string;
      orderId: string;
      riderId?: string;
      /** Elapsed pick time in seconds (optional; omitted by current callers). */
      pickTime?: number;
    },
    opts?: {idempotencyKey?: string},
  ): Promise<Rack> {
    if (config.USE_MOCK) {
      await delay();
      return mockOrder.rack;
    }
    return apiClient.post('/racks/scan', params, {headers: idemHeaders(opts?.idempotencyKey)});
  },
};
