import {useCallback, useEffect, useMemo, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useStore} from 'react-redux';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import type {RootState} from '../store';
import {scannerActions} from '../store/slices/scannerSlice';
import {DUMMY_QR_ENABLED, scanRunner} from '../services/scan/scanRunner';
import type {ScanScreenKind} from '../services/scan/scanRunner';
import type {CameraState} from '../components/camera/LiveCamera';
import {navigate} from '../navigation/navigationRef';
import {timings} from '../theme';
import {config} from '../config/config';
import type {ScanKind} from '../types';

const CAMERA_DEAD_STATES: ReadonlySet<CameraState['status']> = new Set([
  'denied',
  'no-device',
  'unavailable',
  'error',
]);

export function useScanner(screen: ScanScreenKind) {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();

  const scanMode = useAppSelector(s => s.scanner.scanMode);
  const scanning = useAppSelector(s => s.scanner.scanning);
  const processing = useAppSelector(s => s.scanner.processing);
  const feedback = useAppSelector(s => s.scanner.feedback);
  const manualOpen = useAppSelector(s => s.scanner.manualOpen);
  const torchIntent = useAppSelector(s => s.scanner.torchOn);
  const scannerAvailable = useAppSelector(s => s.device.scannerAvailable);
  const sessionExpired = useAppSelector(s => s.device.sessionExpired);
  const [camera, setCamera] = useState<CameraState>({status: 'requesting', hasTorch: false});

  const onCameraState = useCallback((next: CameraState) => {
    setCamera(prev =>
      prev.status === next.status && prev.hasTorch === next.hasTorch && prev.message === next.message
        ? prev
        : next,
    );
  }, []);

  const torchAvailable = camera.status === 'ready' && camera.hasTorch;
  /** What the device torch is actually doing, not just what was tapped. */
  const torchOn = torchIntent && torchAvailable;

  useEffect(() => {
    if (!torchIntent) {
      return;
    }
    if (CAMERA_DEAD_STATES.has(camera.status) || (camera.status === 'ready' && !camera.hasTorch)) {
      dispatch(scannerActions.setTorch(false));
    }
  }, [camera.status, camera.hasTorch, torchIntent, dispatch]);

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
        const sc = store.getState().scanner;
        if (sc.manualOpen && sc.manualScreen === screen) {
          dispatch(scannerActions.closeManual());
        }
      };
    }, [dispatch, scanMode, screen, store]),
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
        if (state.scanner.scanMode !== 'auto' || state.scanner.manualOpen) {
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
    if (DUMMY_QR_ENABLED) {
      scanRunner.run('success', screen);
      return;
    }
    dispatch(scannerActions.scanStart());
  }, [dispatch, feedback, screen]);

  const onCodeScanned = useCallback(
    (value: string, type?: string) => {
      const sc = store.getState().scanner;
      if (sc.manualOpen || sc.feedback || sc.processing) {
        return;
      }
      // Tap mode: only accept after the operator pulls the trigger / taps the viewport.
      // Auto mode: continuous real-time decode while focused.
      if (sc.scanMode === 'tap' && !sc.scanning) {
        return;
      }
      scanRunner.submitCode(value, screen, {source: 'camera', barcodeType: type});
    },
    [screen, store],
  );

  const runKind = useCallback(
    (kind: ScanKind) => scanRunner.run(kind, screen),
    [screen],
  );
  const notFound = useCallback(() => scanRunner.notFound(), []);
  const undoUnit = useCallback(() => scanRunner.undoUnit(), []);
  const submitManual = useCallback(
    (value: string) => scanRunner.submitManual(value, screen),
    [screen],
  );
  const openManual = useCallback(() => {
    if (store.getState().scanner.processing) {
      return;
    }
    dispatch(scannerActions.openManual(screen));
  }, [dispatch, screen, store]);
  const toggleTorch = useCallback(() => {
    if (!torchAvailable) {
      return;
    }
    dispatch(scannerActions.setTorch(!torchOn));
  }, [dispatch, torchAvailable, torchOn]);

  /** Decode is active whenever camera should listen for codes. */
  const codeScannerActive =
    !feedback && !manualOpen && !processing && (scanMode === 'auto' || scanning);

  return useMemo(
    () => ({
      scanning,
      processing,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      torchOn,
      torchAvailable,
      cameraStatus: camera.status,
      codeScannerActive,
      onCameraState,
      pull,
      runKind,
      notFound,
      undoUnit,
      submitManual,
      openManual,
      toggleTorch,
      onCodeScanned,
    }),
    [
      scanning,
      processing,
      feedback,
      scannerAvailable,
      sessionExpired,
      scanMode,
      torchOn,
      torchAvailable,
      camera.status,
      codeScannerActive,
      onCameraState,
      pull,
      runKind,
      notFound,
      undoUnit,
      submitManual,
      openManual,
      toggleTorch,
      onCodeScanned,
    ],
  );
}
