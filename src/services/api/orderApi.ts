import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockOrder} from '../../mock';
import type {HsdOrder, HsdOrderStatus} from '../../types';

export const orderApi = {
  async pending(): Promise<HsdOrder[]> {
    if (config.USE_MOCK) {
      await delay();
      return [mockOrder];
    }
    return apiClient.get('/orders/status/pending');
  },

  async accept(orderId: string): Promise<{accepted: true}> {
    if (config.USE_MOCK) {
      await delay();
      return {accepted: true};
    }
    return apiClient.put(`/orders/${orderId}/status`, {status: 'received'});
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
