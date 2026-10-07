import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export type HsdNotificationType = 'order_assigned' | 'order_reassigned' | 'task_assigned';

export interface HsdNotification {
  id: string;
  type: HsdNotificationType;
  title: string;
  body: string;
  orderId: string | null;
  taskId: string | null;
  read: boolean;
  at: string;
}

export interface NotificationPage {
  items: HsdNotification[];
  unreadCount: number;
  hasNextPage: boolean;
}

export const notificationApi = {
  async list(page = 1, limit = 20): Promise<NotificationPage> {
    if (config.USE_MOCK) {
      await delay(150);
      return {items: [], unreadCount: 0, hasNextPage: false};
    }
    const res = await apiClient.get<Partial<NotificationPage>>(
      `/notifications?page=${page}&limit=${limit}`,
    );
    return {
      items: Array.isArray(res?.items) ? res.items : [],
      unreadCount: Number(res?.unreadCount ?? 0),
      hasNextPage: Boolean(res?.hasNextPage),
    };
  },

  async markRead(id: string): Promise<void> {
    if (config.USE_MOCK) {
      return;
    }
    await apiClient.put(`/notifications/${id}/read`, {});
  },

  async markAllRead(): Promise<void> {
    if (config.USE_MOCK) {
      return;
    }
    await apiClient.put('/notifications/read-all', {});
  },
};
