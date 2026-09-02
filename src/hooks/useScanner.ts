import {useCallback, useEffect, useMemo, useRef} from 'react';
import {useStore} from 'react-redux';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import type {RootState} from '../store';
import {scannerActions} from '../store/slices/scannerSlice';
import {scanRunner} from '../services/scan/scanRunner';
import type {ScanScreenKind} from '../services/scan/scanRunner';
import {navigate} from '../navigation/navigationRef';
import {timings} from '../theme';
import type {ScanKind} from '../types';

export function useScanner(screen: ScanScreenKind) {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();

  const scanMode = useAppSelector(s => s.scanner.scanMode);
  const scanning = useAppSelector(s => s.scanner.scanning);
  const feedback = useAppSelector(s => s.scanner.feedback);
  const scannerAvailable = useAppSelector(s => s.device.scannerAvailable);
  const sessionExpired = useAppSelector(s => s.device.sessionExpired);
  const torchRef = useRef(false);

  useEffect(() => {
    scanRunner.bind({
      dispatch,
      getState: store.getState,
      navigate,
    });
  }, [dispatch, store]);

  // cleanup timers when leaving a scan screen
  useEffect(() => {
    return () => scanRunner.clearTimers();
  }, [screen]);

  const pull = useCallback(() => scanRunner.run('success', screen), [screen]);
  const runKind = useCallback(
    (kind: ScanKind) => scanRunner.run(kind, screen),
    [screen],
  );
  const notFound = useCallback(() => scanRunner.notFound(), []);
  const submitManual = useCallback(
    (value: string) => scanRunner.submitManual(value, screen),
    [screen],
  );
  const openManual = useCallback(() => dispatch(scannerActions.openManual()), [dispatch]);
  const toggleTorch = useCallback(() => {
    torchRef.current = !torchRef.current;
  }, []);

  // auto-cycle — mirrors componentDidMount interval (pick screen only)
  useEffect(() => {
    if (screen !== 'pick' || scanMode !== 'auto') {
      return;
    }
    const iv = setInterval(() => {
      const s = store.getState();
      if (
        !s.scanner.scanning &&
        !s.scanner.feedback &&
        !s.device.sessionExpired &&
        s.device.scannerAvailable
      ) {
        scanRunner.run('success', 'pick');
      }
    }, timings.autoCycleInterval);
    return () => clearInterval(iv);
  }, [screen, scanMode, store]);

  return useMemo(
    () => ({
      scanning,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      pull,
      runKind,
      notFound,
      submitManual,
      openManual,
      toggleTorch,
      torchOn: torchRef.current,
    }),
    [
      scanning,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      pull,
      runKind,
      notFound,
      submitManual,
      openManual,
      toggleTorch,
    ],
  );
}
