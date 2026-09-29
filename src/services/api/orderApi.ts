import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import {mapCompletedOrder, mapCurrentOrderPayload, mapHsdOrder, mapOrderQueue} from './mappers';
import type {
  AssignmentStep,
  CompletedOrder,
  HsdOrder,
  HsdOrderStatus,
  OrderQueue,
  PickItem,
} from '../../types';

export const orderApi = {
  /** Orders the backend has assigned to this Picker (in-progress first). */
  async queue(): Promise<OrderQueue> {
    if (config.USE_MOCK) {
      await delay();
      return {
        orders: [mockOrder],
        inProgressOrderId: null,
        activeCount: 1,
        maxActive: 10,
        assignmentTtlMinutes: 20,
        recentlyExpired: [],
        availability: null,
      };
    }
    const payload = await apiClient.get<Record<string, unknown>>('/orders/queue');
    return mapOrderQueue(payload);
  },

  /** One owned order with its lines, as persisted on the backend. */
  async get(orderId: string): Promise<{order: HsdOrder | null; items: PickItem[]}> {
    if (config.USE_MOCK) {
      await delay();
      return {order: mockOrder, items: []};
    }
    const payload = await apiClient.get<{
      order: Record<string, unknown> | null;
      items?: Record<string, unknown>[];
    }>(`/orders/${encodeURIComponent(orderId)}`);
    return mapCurrentOrderPayload(payload);
  },

  async completed(page = 1, limit = 20): Promise<{orders: CompletedOrder[]; hasNextPage: boolean}> {
    if (config.USE_MOCK) {
      await delay();
      return {orders: [], hasNextPage: false};
    }
    const {items, pagination} = await apiClient.getPaginated<Record<string, unknown>[]>(
      `/orders/completed?page=${page}&limit=${limit}`,
    );
    const rows = Array.isArray(items) ? items : [];
    return {orders: rows.map(mapCompletedOrder), hasNextPage: !!pagination?.hasNextPage};
  },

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

  /**
   * Confirms every line is picked. The order stays open (next step: photo);
   * only the rack scan completes it.
   */
  async completePick(orderId: string): Promise<{status: string; currentStep: AssignmentStep | null}> {
    if (config.USE_MOCK) {
      await delay();
      return {status: 'picking', currentStep: 'photo'};
    }
    return apiClient.put(`/orders/assignorders/${orderId}/status`, {status: 'completed'});
  },
};
