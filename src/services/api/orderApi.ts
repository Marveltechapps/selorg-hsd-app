import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import {mapCurrentOrderPayload, mapHsdOrder} from './mappers';
import type {HsdOrder, HsdOrderStatus, PickItem} from '../../types';

export const orderApi = {
  async pending(): Promise<HsdOrder[]> {
    if (config.USE_MOCK) {
      await delay();
      return [mockOrder];
    }
    return apiClient.get('/orders/status/pending');
  },

  async getCurrent(): Promise<{order: HsdOrder | null; items: PickItem[]}> {
    if (config.USE_MOCK) {
      await delay();
      return {order: mockOrder, items: []};
    }
    const payload = await apiClient.get<{
      order: Record<string, unknown> | null;
      items?: Record<string, unknown>[];
    }>('/orders/current');
    return mapCurrentOrderPayload(payload);
  },

  async listAvailable(): Promise<HsdOrder[]> {
    if (config.USE_MOCK) {
      await delay();
      return [mockOrder];
    }
    const payload = await apiClient.get<{orders?: Record<string, unknown>[]} | Record<string, unknown>[]>(
      '/orders/available',
    );
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.orders)
        ? payload.orders
        : [];
    return rows.map(row => mapHsdOrder(row));
  },

  async accept(orderId: string): Promise<{order: HsdOrder | null; items: PickItem[]}> {
    if (config.USE_MOCK) {
      await delay();
      return {order: mockOrder, items: []};
    }
    const payload = await apiClient.put<{
      accepted?: boolean;
      order?: Record<string, unknown>;
      items?: Record<string, unknown>[];
    }>(`/orders/${orderId}/accept`);
    return mapCurrentOrderPayload({
      order: payload?.order ?? null,
      items: payload?.items,
    });
  },

  async setStatus(orderId: string, status: HsdOrderStatus): Promise<{status: HsdOrderStatus}> {
    if (config.USE_MOCK) {
      await delay(150);
      return {status};
    }
    return apiClient.put(`/orders/${orderId}/status`, {status});
  },

  async completePick(orderId: string): Promise<{status: 'completed'}> {
    if (config.USE_MOCK) {
      await delay();
      return {status: 'completed'};
    }
    return apiClient.put(`/orders/assignorders/${orderId}/status`, {status: 'completed'});
  },
};
