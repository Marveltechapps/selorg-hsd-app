import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockItems} from '../../mock';
import {mapPickItem} from './mappers';
import type {PickItem} from '../../types';

export const itemApi = {
  async listForOrder(orderId: string): Promise<PickItem[]> {
    if (config.USE_MOCK) {
      await delay();
      return mockItems;
    }
    const rows = await apiClient.get<Record<string, unknown>[] | {items?: Record<string, unknown>[]}>(
      `/items/order/${orderId}`,
    );
    const list = Array.isArray(rows) ? rows : rows?.items ?? [];
    return list.map(mapPickItem);
  },

  async scan(
    params: {
      barcodeData: string;
      orderId?: string;
      deviceId?: string;
      barcodeType?: string;
      expectedItemId?: string;
    },
    opts?: {idempotencyKey?: string},
  ): Promise<{
    accepted?: true;
    verdict?: string;
    message?: string;
    item?: {id?: string; name?: string; qty?: number; scannedQty?: number} | null;
  }> {
    if (config.USE_MOCK) {
      await delay(120);
      return {accepted: true, verdict: 'success'};
    }
    return apiClient.post('/scanned-items', params, {
      headers: opts?.idempotencyKey ? {'Idempotency-Key': opts.idempotencyKey} : undefined,
    });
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

  async unscan(itemId: string): Promise<{id?: string; scannedQty?: number}> {
    if (config.USE_MOCK) {
      await delay(120);
      return {id: itemId};
    }
    return apiClient.put(`/items/${itemId}/unscan`, {});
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
