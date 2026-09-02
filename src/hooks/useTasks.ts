import {useCallback, useEffect, useState} from 'react';
import {taskApi} from '../services/api';
import {mockTasks} from '../mock';
import type {AsyncStatus, Task} from '../types';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>(mockTasks);
  const [status, setStatus] = useState<AsyncStatus>('idle');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const list = await taskApi.list();
      setTasks(list);
      setStatus('success');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = useCallback(
    (id: string) => {
      setTasks(prev =>
        prev.map(t => (t.id === id ? {...t, done: !t.done} : t)),
      );
      const target = tasks.find(t => t.id === id);
      if (target) {
        taskApi.update(id, {done: !target.done}).catch(() => {});
      }
    },
    [tasks],
  );

  return {tasks, status, load, toggle};
}
