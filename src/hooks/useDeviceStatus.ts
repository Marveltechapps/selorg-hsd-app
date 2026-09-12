import {useCallback, useRef} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {deviceActions} from '../store/slices/deviceSlice';
import {replayPendingScans} from '../services/scan/offlineQueue';

export function useDeviceStatus() {
  const dispatch = useAppDispatch();
  const device = useAppSelector(s => s.device);
  const syncingRef = useRef(false);

  /** Replay offline scan queue against live APIs, then update pending count. */
  const syncNow = useCallback(() => {
    if (syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    dispatch(deviceActions.syncStart());
    replayPendingScans()
      .then(({remaining}) => {
        dispatch(deviceActions.setPendingCount(remaining));
        if (remaining === 0) {
          dispatch(deviceActions.syncDone());
        } else {
          dispatch(deviceActions.setSyncing(false));
          dispatch(deviceActions.failSync());
        }
      })
      .catch(() => {
        dispatch(deviceActions.failSync());
      })
      .finally(() => {
        syncingRef.current = false;
      });
  }, [dispatch]);

  const failSync = useCallback(() => {
    dispatch(deviceActions.failSync());
  }, [dispatch]);

  const toggleNetwork = useCallback(
    () => dispatch(deviceActions.toggleNetwork()),
    [dispatch],
  );
  const addPending = useCallback(() => dispatch(deviceActions.addPending()), [dispatch]);
  const toggleLowBattery = useCallback(
    () => dispatch(deviceActions.toggleLowBattery()),
    [dispatch],
  );
  const toggleScanner = useCallback(
    () => dispatch(deviceActions.toggleScanner()),
    [dispatch],
  );
  const expireSession = useCallback(
    () => dispatch(deviceActions.expireSession()),
    [dispatch],
  );

  return {
    device,
    syncNow,
    failSync,
    toggleNetwork,
    addPending,
    toggleLowBattery,
    toggleScanner,
    expireSession,
  };
}
