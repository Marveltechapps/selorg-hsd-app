import {useCallback, useEffect, useMemo} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useStore} from 'react-redux';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import type {RootState} from '../store';
import {scannerActions} from '../store/slices/scannerSlice';
import {scanRunner} from '../services/scan/scanRunner';
import type {ScanScreenKind} from '../services/scan/scanRunner';
import {navigate} from '../navigation/navigationRef';
import {timings} from '../theme';
import {config} from '../config/config';
import type {ScanKind} from '../types';

export function useScanner(screen: ScanScreenKind) {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();

  const scanMode = useAppSelector(s => s.scanner.scanMode);
  const scanning = useAppSelector(s => s.scanner.scanning);
  const feedback = useAppSelector(s => s.scanner.feedback);
  const torchOn = useAppSelector(s => s.scanner.torchOn);
  const scannerAvailable = useAppSelector(s => s.device.scannerAvailable);
  const sessionExpired = useAppSelector(s => s.device.sessionExpired);

  useEffect(() => {
    scanRunner.bind({
      dispatch,
      getState: store.getState,
      navigate,
    });
  }, [dispatch, store]);

  useFocusEffect(
    useCallback(() => {
      // Live preview is always on; auto mode stays armed for continuous decode.
      if (scanMode === 'auto') {
        dispatch(scannerActions.scanStart());
      } else {
        dispatch(scannerActions.scanStop());
      }
      return () => {
        scanRunner.clearTimers();
        dispatch(scannerActions.setTorch(false));
        dispatch(scannerActions.scanStop());
      };
    }, [dispatch, scanMode, screen]),
  );

  // After feedback clears, re-arm for continuous pick in auto mode.
  useEffect(() => {
    if (feedback || scanMode !== 'auto') {
      return;
    }
    dispatch(scannerActions.scanStart());
  }, [feedback, scanMode, dispatch]);

  // Auto-cycle fake scans stay behind the mock flag. Live builds wait for camera/manual entry.
  useFocusEffect(
    useCallback(() => {
      if (!config.USE_MOCK || !__DEV__ || scanMode !== 'auto') {
        return undefined;
      }
      const iv = setInterval(() => {
        const state = store.getState();
        if (state.scanner.scanMode !== 'auto') {
          return;
        }
        if (state.scanner.feedback || !state.device.scannerAvailable || state.device.sessionExpired) {
          return;
        }
        scanRunner.run('success', screen);
      }, timings.autoCycleInterval);
      return () => clearInterval(iv);
    }, [scanMode, screen, store]),
  );

  const pull = useCallback(() => {
    if (feedback) {
      return;
    }
    if (config.USE_DUMMY_QR) {
      scanRunner.run('success', screen);
      return;
    }
    dispatch(scannerActions.scanStart());
  }, [dispatch, feedback, screen]);

  const onCodeScanned = useCallback(
    (value: string, type?: string) => {
      const state = store.getState();
      // Tap mode: only accept after the operator pulls the trigger / taps the viewport.
      // Auto mode: continuous real-time decode while focused.
      if (state.scanner.scanMode === 'tap' && !state.scanner.scanning) {
        return;
      }
      if (state.scanner.feedback) {
        return;
      }
      scanRunner.submitCode(value, screen, type);
    },
    [screen, store],
  );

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
  const toggleTorch = useCallback(() => dispatch(scannerActions.toggleTorch()), [dispatch]);

  /** Decode is active whenever camera should listen for codes. */
  const codeScannerActive = !feedback && (scanMode === 'auto' || scanning);

  return useMemo(
    () => ({
      scanning,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      torchOn,
      codeScannerActive,
      pull,
      runKind,
      notFound,
      submitManual,
      openManual,
      toggleTorch,
      onCodeScanned,
    }),
    [
      scanning,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      torchOn,
      codeScannerActive,
      pull,
      runKind,
      notFound,
      submitManual,
      openManual,
      toggleTorch,
      onCodeScanned,
    ],
  );
}
