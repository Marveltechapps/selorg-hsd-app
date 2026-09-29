import {useCallback, useEffect, useState} from 'react';
import {taskApi} from '../services/api';
import {config} from '../config/config';
import {mockTasks} from '../mock';
import type {AsyncStatus, Task} from '../types';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>(config.USE_MOCK ? mockTasks : []);
  const [status, setStatus] = useState<AsyncStatus>('idle');
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [failedToggleId, setFailedToggleId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setToggleError(null);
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
    async (id: string) => {
      const target = tasks.find(t => t.id === id);
      if (!target || pendingIds[id]) {
        return;
      }
      const nextDone = !target.done;
      setPendingIds(prev => ({...prev, [id]: true}));
      setToggleError(null);
      setFailedToggleId(null);
      // Optimistic UI while PENDING — roll back on FAILED.
      setTasks(prev => prev.map(t => (t.id === id ? {...t, done: nextDone} : t)));
      try {
        await taskApi.update(id, {done: nextDone});
        // SUCCESS: keep optimistic value (matches API intent).
      } catch (e: unknown) {
        setTasks(prev => prev.map(t => (t.id === id ? {...t, done: target.done} : t)));
        const message =
          e && typeof e === 'object' && 'message' in e
            ? String((e as {message?: string}).message)
            : 'Could not update task';
        setToggleError(message);
        setFailedToggleId(id);
      } finally {
        setPendingIds(prev => {
          const next = {...prev};
          delete next[id];
          return next;
        });
      }
    },
    [tasks, pendingIds],
  );

  const retryFailedToggle = useCallback(async () => {
    if (!failedToggleId) {
      return;
    }
    await toggle(failedToggleId);
  }, [failedToggleId, toggle]);

  return {
    tasks,
    status,
    load,
    toggle,
    pendingIds,
    toggleError,
    failedToggleId,
    retryFailedToggle,
  };
}
