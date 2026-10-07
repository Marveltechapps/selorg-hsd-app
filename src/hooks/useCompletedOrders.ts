import {useCallback, useRef, useState} from 'react';
import {orderApi} from '../services/api/orderApi';
import type {CompletedOrder} from '../types';

type Status = 'idle' | 'loading' | 'ready' | 'error';

/** This Picker's completed orders from the backend history (newest first, paged). */
export function useCompletedOrders(pageSize = 20) {
  const [orders, setOrders] = useState<CompletedOrder[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [hasMore, setHasMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const page = useRef(1);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setStatus('loading');
    setLoadMoreError(false);
    try {
      const res = await orderApi.completed(1, pageSize);
      page.current = 1;
      setOrders(res.orders);
      setHasMore(res.hasNextPage);
      setStatus('ready');
    } catch {
      setStatus('error');
    } finally {
      inFlight.current = false;
    }
  }, [pageSize]);

  const loadMore = useCallback(async () => {
    if (inFlight.current || !hasMore) {
      return;
    }
    inFlight.current = true;
    setLoadMoreError(false);
    try {
      const next = page.current + 1;
      const res = await orderApi.completed(next, pageSize);
      page.current = next;
      setOrders(prev => {
        const seen = new Set(prev.map(o => o.id));
        return [...prev, ...res.orders.filter(o => !seen.has(o.id))];
      });
      setHasMore(res.hasNextPage);
    } catch {
      setLoadMoreError(true);
    } finally {
      inFlight.current = false;
    }
  }, [hasMore, pageSize]);

  return {orders, status, hasMore, load, loadMore, loadMoreError};
}
