import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockItems} from '../../mock';
import type {PickItem} from '../../types';

export const itemApi = {
  async listForOrder(orderId: string): Promise<PickItem[]> {
    if (config.USE_MOCK) {
      await delay();
      return mockItems;
    }
    return apiClient.get(`/items/order/${orderId}`);
  },

  async scan(params: {
    barcodeData: string;
    orderId?: string;
    deviceId?: string;
  }): Promise<{accepted: true}> {
    if (config.USE_MOCK) {
      await delay(120);
      return {accepted: true};
    }
    return apiClient.post('/scanned-items', params);
  },

  async markNotFound(
    itemId: string,
    params?: {notes?: string; substituteSku?: string},
  ): Promise<{status: 'not_found'}> {
    if (config.USE_MOCK) {
      await delay(150);
      return {status: 'not_found'};
    }
    return apiClient.put(`/items/${itemId}/not-found`, params ?? {});
  },

  async substitutes(params: {sku: string; orderId: string; limit?: number}): Promise<PickItem[]> {
    if (config.USE_MOCK) {
      await delay();
      return [];
    }
    const q = new URLSearchParams({
      sku: params.sku,
      orderId: params.orderId,
      limit: String(params.limit ?? 5),
    }).toString();
    return apiClient.get(`/items/substitutes?${q}`);
  },
};
