import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, AppState, Linking, Platform, StyleSheet, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {
  Camera,
  getCameraDevice,
  useCameraDevices,
  useCodeScanner,
  type CameraRuntimeError,
  type Code,
  type CodeType,
} from 'react-native-vision-camera';
import {AppText} from '../common/AppText';
import {SecondaryButton} from '../buttons/SecondaryButton';
import {palette, fontFamily} from '../../theme';
import {
  requestCameraPermission,
  type CameraPermissionResult,
} from '../../services/camera/cameraCapability';

export interface CameraHandle {
  takePhoto: () => Promise<{path: string}>;
}

export type CameraStatus =
  | 'requesting'
  | 'starting'
  | 'ready'
  | 'denied'
  | 'no-device'
  | 'unavailable'
  | 'error';

export interface CameraState {
  status: CameraStatus;
  /** The selected device has a flash unit usable as a torch. */
  hasTorch: boolean;
  message?: string;
}

const CODE_TYPES: CodeType[] = [
  'qr',
  'ean-13',
  'ean-8',
  'code-128',
  'code-39',
  'code-93',
  'upc-a',
  'upc-e',
  'itf',
  'data-matrix',
];

/** Same-value frames arrive many times per second; one decode per window is enough. */
const SAME_CODE_WINDOW_MS = 1600;

interface LiveCameraProps {
  torchOn: boolean;
  enableCodeScanner: boolean;
  /** When false, preview stays up but barcode decode is paused. */
  codeScannerActive?: boolean;
  enablePhoto?: boolean;
  onCodeScanned?: (value: string, type?: string) => void;
  /** Defaults to every symbology. Rack scans pass linear barcodes only. */
  codeTypes?: CodeType[];
  cameraRef?: React.MutableRefObject<CameraHandle | null>;
  onPermission?: (status: CameraPermissionResult) => void;
  onStateChange?: (state: CameraState) => void;
}

export const LiveCamera: React.FC<LiveCameraProps> = ({
  torchOn,
  enableCodeScanner,
  codeScannerActive = true,
  enablePhoto = false,
  onCodeScanned,
  codeTypes,
  cameraRef,
  onPermission,
  onStateChange,
}) => {
  const focused = useIsFocused();
  // currentState can be 'unknown' at launch; only a known background state pauses the camera.
  const [appActive, setAppActive] = useState(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const devices = useCameraDevices();
  // Some Android devices expose several back lenses and only the main one has a flash.
  const device = useMemo(() => {
    const withTorch = devices.filter(d => d.position === 'back' && d.hasTorch);
    return getCameraDevice(withTorch.length ? withTorch : devices, 'back');
  }, [devices]);
  const nativeRef = useRef<Camera>(null);
  const lastScan = useRef({value: '', at: 0});
  const [permission, setPermission] = useState<CameraPermissionResult | 'requesting'>(
    'requesting',
  );
  const [started, setStarted] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [torchFailed, setTorchFailed] = useState(false);

  const isActive = focused && appActive && permission === 'granted' && !!device;
  const hasTorch = !!device?.hasTorch && !torchFailed;

  useEffect(() => {
    setTorchFailed(false);
  }, [device?.id]);
  const scanningEnabled = enableCodeScanner && codeScannerActive && isActive && started;

  const checkPermission = useCallback(async () => {
    const status = await requestCameraPermission();
    setPermission(status);
    onPermission?.(status);
    return status;
  }, [onPermission]);

  useEffect(() => {
    let cancelled = false;
    requestCameraPermission().then(status => {
      if (cancelled) {
        return;
      }
      setPermission(status);
      onPermission?.(status);
    });
    return () => {
      cancelled = true;
    };
  }, [onPermission]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      const active = next !== 'background' && next !== 'inactive';
      setAppActive(active);
      // Permission may have been granted from system settings while backgrounded.
      if (active && permission === 'denied') {
        checkPermission();
      }
    });
    return () => sub.remove();
  }, [checkPermission, permission]);

  useEffect(() => {
    if (!isActive) {
      setStarted(false);
    }
  }, [isActive]);

  const status: CameraStatus =
    permission === 'requesting'
      ? 'requesting'
      : permission === 'denied'
        ? 'denied'
        : permission === 'unavailable'
          ? 'unavailable'
          : !device
            ? 'no-device'
            : started
              ? 'ready'
              : runtimeError
                ? 'error'
                : 'starting';

  useEffect(() => {
    onStateChange?.({status, hasTorch, message: runtimeError ?? undefined});
  }, [onStateChange, status, hasTorch, runtimeError]);

  const onScanned = useCallback(
    (codes: Code[]) => {
      if (!scanningEnabled) {
        return;
      }
      const code = codes.find(c => c.value);
      if (!code?.value || !onCodeScanned) {
        return;
      }
      const now = Date.now();
      if (code.value === lastScan.current.value && now - lastScan.current.at < SAME_CODE_WINDOW_MS) {
        return;
      }
      lastScan.current = {value: code.value, at: now};
      onCodeScanned(code.value, code.type);
    },
    [scanningEnabled, onCodeScanned],
  );

  // Stable identity: toggling the codeScanner prop would rebuild the capture session.
  const codeScanner = useCodeScanner({
    codeTypes: codeTypes && codeTypes.length > 0 ? codeTypes : CODE_TYPES,
    onCodeScanned: onScanned,
  });

  const onStarted = useCallback(() => {
    setRuntimeError(null);
    setStarted(true);
  }, []);
  const onStopped = useCallback(() => setStarted(false), []);
  const onError = useCallback((error: CameraRuntimeError) => {
    const code = String(error.code);
    if (code === 'device/flash-not-available') {
      // Android-only code (not in the TS union): torch rejected, session keeps running.
      setTorchFailed(true);
      return;
    }
    if (
      code === 'device/camera-already-in-use' ||
      code === 'system/max-cameras-in-use' ||
      code === 'system/camera-is-restricted' ||
      code === 'device/fatal-error'
    ) {
      setStarted(false);
    }
    setRuntimeError(error.message || 'Camera error');
  }, []);

  useEffect(() => {
    if (!cameraRef) {
      return;
    }
    cameraRef.current = {
      takePhoto: async () => {
        if (!nativeRef.current) {
          throw new Error('Camera is not ready');
        }
        // Preview JPEG stays small enough to upload as JSON. A full-sensor
        // still was failing on Android as "Network unavailable" while online.
        const photo = await nativeRef.current.takeSnapshot({quality: 72});
        return {path: photo.path};
      },
    };
    return () => {
      cameraRef.current = null;
    };
  }, [cameraRef]);

  const retryPermission = async () => {
    const next = await checkPermission();
    if (next === 'denied') {
      Linking.openSettings().catch(() => undefined);
    }
  };

  if (permission === 'denied') {
    return (
      <View style={styles.fallback}>
        <AppText size={13} color={palette.slate400} align="center">
          Camera permission denied. Allow camera access, or enter the code manually.
        </AppText>
        <SecondaryButton
          label="ALLOW CAMERA"
          onPress={retryPermission}
          style={styles.fallbackAction}
          testID="camera-allow"
        />
      </View>
    );
  }

  if (permission === 'unavailable') {
    return (
      <View style={styles.fallback}>
        <AppText size={13} color={palette.slate400} align="center">
          Camera is unavailable on this device. Enter the code manually.
        </AppText>
      </View>
    );
  }

  if (permission !== 'granted') {
    return (
      <View style={styles.fallback}>
        <ActivityIndicator color={palette.accent} />
        <AppText size={12} color={palette.slate400} style={styles.wait}>
          Requesting camera…
        </AppText>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.fallback}>
        <AppText size={13} color={palette.slate400} align="center">
          No rear camera found on this device. Enter the code manually.
        </AppText>
      </View>
    );
  }

  return (
    <>
      <Camera
        ref={nativeRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        photo={enablePhoto}
        // iOS takeSnapshot() reads the latest video frame and fails without this output.
        video={enablePhoto && Platform.OS === 'ios'}
        // CameraX drops enableTorch() on a camera that is not open yet while vision-camera
        // still records the torch as on, so only request it once the session has started.
        torch={torchOn && hasTorch && isActive && started ? 'on' : 'off'}
        codeScanner={enableCodeScanner ? codeScanner : undefined}
        onStarted={onStarted}
        onStopped={onStopped}
        onError={onError}
      />
      {runtimeError && !started ? (
        <View style={styles.fallback} pointerEvents="none">
          <AppText size={13} color={palette.slate400} align="center">
            {runtimeError}
          </AppText>
        </View>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  fallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: palette.viewport,
  },
  fallbackAction: {marginTop: 12, paddingHorizontal: 20},
  wait: {marginTop: 8, fontFamily: fontFamily.mono},
});
