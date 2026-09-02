import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockTasks} from '../../mock';
import type {Task} from '../../types';

export const taskApi = {
  async list(): Promise<Task[]> {
    if (config.USE_MOCK) {
      await delay();
      return mockTasks;
    }
    return apiClient.get('/tasks');
  },

  async update(taskId: string, patch: {done: boolean}): Promise<{ok: true}> {
    if (config.USE_MOCK) {
      await delay(120);
      return {ok: true};
    }
    return apiClient.put(`/tasks/${taskId}`, patch);
  },
};
