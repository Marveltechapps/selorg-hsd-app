import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
  type Code,
} from 'react-native-vision-camera';
import {AppText} from '../common/AppText';
import {palette, fontFamily} from '../../theme';
import {
  requestCameraPermission,
  type CameraPermissionResult,
} from '../../services/camera/cameraCapability';

export interface CameraHandle {
  takePhoto: () => Promise<{path: string}>;
}

interface LiveCameraProps {
  torchOn: boolean;
  enableCodeScanner: boolean;
  /** When false, preview stays up but barcode decode is paused. */
  codeScannerActive?: boolean;
  enablePhoto?: boolean;
  onCodeScanned?: (value: string, type?: string) => void;
  cameraRef?: React.MutableRefObject<CameraHandle | null>;
  onPermission?: (status: CameraPermissionResult) => void;
}

export const LiveCamera: React.FC<LiveCameraProps> = ({
  torchOn,
  enableCodeScanner,
  codeScannerActive = true,
  enablePhoto = false,
  onCodeScanned,
  cameraRef,
  onPermission,
}) => {
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const nativeRef = useRef<Camera>(null);
  const lastScan = useRef({value: '', at: 0});
  const [permission, setPermission] = useState<CameraPermissionResult>('unavailable');

  const scanningEnabled = enableCodeScanner && codeScannerActive && focused;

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
      if (code.value === lastScan.current.value && now - lastScan.current.at < 1600) {
        return;
      }
      lastScan.current = {value: code.value, at: now};
      onCodeScanned(code.value, code.type);
    },
    [scanningEnabled, onCodeScanned],
  );

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13', 'ean-8', 'code-128', 'code-39', 'upc-a', 'upc-e'],
    onCodeScanned: onScanned,
  });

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
    if (!cameraRef) {
      return;
    }
    cameraRef.current = {
      takePhoto: async () => {
        if (!nativeRef.current) {
          throw new Error('Camera is not ready');
        }
        const photo = await nativeRef.current.takePhoto({flash: 'off'});
        return {path: photo.path};
      },
    };
    return () => {
      cameraRef.current = null;
    };
  }, [cameraRef]);

  if (permission === 'denied') {
    return (
      <View style={styles.fallback}>
        <AppText size={13} color={palette.slate400} align="center">
          Camera permission denied. Enable it in system settings, or enter the code manually.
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
          No rear camera found on this device.
        </AppText>
      </View>
    );
  }

  return (
    <Camera
      ref={nativeRef}
      style={StyleSheet.absoluteFill}
      device={device}
      isActive={focused}
      photo={enablePhoto}
      torch={torchOn && device.hasTorch ? 'on' : 'off'}
      codeScanner={enableCodeScanner ? codeScanner : undefined}
    />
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
  wait: {marginTop: 8, fontFamily: fontFamily.mono},
});
