import {useCallback, useRef} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {deviceActions} from '../store/slices/deviceSlice';
import {timings} from '../theme';

export function useDeviceStatus() {
  const dispatch = useAppDispatch();
  const device = useAppSelector(s => s.device);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Sync now — mirrors syncNow(): 1500ms → clear pending. No-op if nothing pending. */
  const syncNow = useCallback(() => {
    if (!device.pendingSync) {
      return;
    }
    dispatch(deviceActions.syncStart());
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
    }
    syncTimer.current = setTimeout(
      () => dispatch(deviceActions.syncDone()),
      timings.syncNowDuration,
    );
  }, [device.pendingSync, dispatch]);

  const failSync = useCallback(() => {
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
    }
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
