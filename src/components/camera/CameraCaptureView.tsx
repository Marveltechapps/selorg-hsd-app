import React, {useCallback, useRef, useState} from 'react';
import {ActivityIndicator, Image, Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {SecondaryButton} from '../buttons';
import {LiveCamera, type CameraHandle} from './LiveCamera';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius, fontFamily} from '../../theme';
import type {CameraPermissionResult} from '../../services/camera/cameraCapability';

interface CameraCaptureViewProps {
  uploading?: boolean;
  error?: string | null;
  onCaptured: (uri: string) => void;
  onRetake: () => void;
  previewUri: string | null;
}

export const CameraCaptureView: React.FC<CameraCaptureViewProps> = ({
  uploading = false,
  error,
  onCaptured,
  onRetake,
  previewUri,
}) => {
  const cameraRef = useRef<CameraHandle | null>(null);
  const [busy, setBusy] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [permission, setPermission] = useState<CameraPermissionResult>('unavailable');
  const {insets} = useResponsiveLayout();

  const capture = useCallback(async () => {
    if (busy || uploading) {
      return;
    }
    setBusy(true);
    setCaptureError(null);
    try {
      if (!cameraRef.current) {
        throw new Error('Camera is not ready');
      }
      const photo = await cameraRef.current.takePhoto();
      const uri = photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`;
      onCaptured(uri);
    } catch (e: any) {
      setCaptureError(e?.message ?? 'Could not capture photo');
    } finally {
      setBusy(false);
    }
  }, [busy, onCaptured, uploading]);

  if (previewUri) {
    return (
      <View style={styles.root}>
        <Image source={{uri: previewUri}} style={styles.preview} resizeMode="cover" />
        {uploading ? (
          <View style={styles.uploading}>
            <ActivityIndicator color={palette.white} />
            <AppText size={13} weight="800" color={palette.white} style={styles.uploadingText}>
              UPLOADING PHOTO…
            </AppText>
          </View>
        ) : null}
        {error ? (
          <AppText size={12} color={palette.danger} align="center" style={styles.previewError}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.previewBar}>
          <SecondaryButton
            label="↺ RETAKE"
            onPress={onRetake}
            disabled={uploading}
            style={styles.flex}
            testID="photo-retake"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LiveCamera
        torchOn={false}
        enableCodeScanner={false}
        enablePhoto
        cameraRef={cameraRef}
        onPermission={setPermission}
      />
      <View style={[styles.captureBar, {bottom: Math.max(16, insets.bottom)}]}>
        {permission === 'denied' ? (
          <AppText size={12} color={palette.danger} align="center">
            Camera permission denied. Enable camera access to photograph the bag.
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Capture photo"
            onPress={capture}
            disabled={busy || permission !== 'granted'}
            style={styles.shutter}
            testID="photo-capture">
            {busy ? (
              <ActivityIndicator color={palette.white} />
            ) : (
              <View style={styles.shutterInner} />
            )}
          </Pressable>
        )}
        {captureError || error ? (
          <AppText size={12} color={palette.danger} align="center">
            {captureError || error}
          </AppText>
        ) : (
          <AppText size={12} color={palette.slate400} align="center">
            Tap to capture a real photo of the packed bag
          </AppText>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    borderRadius: radius.xl4,
    backgroundColor: palette.viewport,
    overflow: 'hidden',
  },
  preview: {flex: 1, width: '100%'},
  uploading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11,15,25,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingText: {marginTop: 8, fontFamily: fontFamily.mono},
  previewBar: {padding: 12},
  previewError: {paddingHorizontal: 12, paddingTop: 8},
  captureBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 16,
    alignItems: 'center',
    gap: 10,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: palette.white,
  },
  flex: {flex: 1},
});
