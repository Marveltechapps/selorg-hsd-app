import {config} from '../../config/config';
import {apiClient} from './client';
import {delay, mockTasks} from '../../mock';
import type {Task} from '../../types';

function mapTask(row: Record<string, unknown>): Task {
  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    sub: String(row.sub ?? ''),
    done: Boolean(row.done),
  };
}

export const taskApi = {
  /**
   * Load all pages of GET /tasks (backend default limit 20, max 100).
   */
  async list(): Promise<Task[]> {
    if (config.USE_MOCK) {
      await delay();
      return mockTasks;
    }

    const collected: Task[] = [];
    let page = 1;
    let hasNext = true;

    while (hasNext) {
      const {items, pagination} = await apiClient.getPaginated<
        Record<string, unknown>[] | {tasks?: Record<string, unknown>[]}
      >(`/tasks?page=${page}&limit=100`);

      const rows = Array.isArray(items)
        ? items
        : Array.isArray((items as {tasks?: Record<string, unknown>[]})?.tasks)
          ? (items as {tasks: Record<string, unknown>[]}).tasks
          : [];

      collected.push(...rows.map(mapTask));

      if (pagination?.hasNextPage) {
        page += 1;
        hasNext = page <= (pagination.pages || page + 1);
      } else {
        hasNext = false;
      }

      // Safety: avoid infinite loops if pagination meta is missing but we got a full page
      if (!pagination && rows.length < 100) {
        hasNext = false;
      } else if (!pagination && rows.length >= 100) {
        page += 1;
        hasNext = page <= 50;
      }
    }

    return collected;
  },

  async update(taskId: string, patch: {done: boolean}): Promise<{ok: true}> {
    if (config.USE_MOCK) {
      await delay(120);
      return {ok: true};
    }
    await apiClient.put(`/tasks/${taskId}`, patch);
    return {ok: true};
  },
};
