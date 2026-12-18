import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {CameraCaptureView} from '../../components/camera/CameraCaptureView';
import {usePickSession} from '../../hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppSelector} from '../../store/hooks';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PhotoScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const orderId = useAppSelector(s => s.pick.order.id);
  const photoTaken = useAppSelector(s => s.pick.photoTaken);
  const photoUri = useAppSelector(s => s.pick.photoUri);
  const {capturePhoto, retakePhoto, verifyPhoto} = usePickSession();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {isLandscape, contentStyle} = useResponsiveLayout();
  useRequireActiveOrder('Photo');

  const onContinue = async () => {
    if (uploading) {
      return;
    }
    if (!photoTaken || !photoUri) {
      setError('Capture a photo before continuing.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      await verifyPhoto();
      navigation.navigate('RackScan', {orderId});
    } catch (e: any) {
      // Stay on screen with values preserved; never navigate on failure.
      // Shown once, under the photo. The camera preview must not repeat it.
      const offline = e?.code === 'network' || e?.code === 'timeout' || e?.status === 0;
      setError(
        offline
          ? 'Could not reach the server. Tap VERIFY & CONTINUE to try the upload again.'
          : e?.message ?? 'Photo upload or verification failed',
      );
    } finally {
      setUploading(false);
    }
  };

  const camera = (
    <CameraCaptureView
      previewUri={photoUri}
      uploading={uploading}
      error={error}
      onCaptured={uri => {
        if (uploading) {
          return;
        }
        setError(null);
        capturePhoto(uri);
      }}
      onRetake={() => {
        if (uploading) {
          return;
        }
        setError(null);
        retakePhoto();
      }}
    />
  );

  const continueLabel = uploading
    ? 'UPLOADING…'
    : photoTaken
      ? 'VERIFY & CONTINUE →'
      : 'CAPTURE PHOTO FIRST';

  return (
    <Screen constrain={false}>
      <SubHeader
        onBack={uploading ? undefined : () => navigation.goBack()}
        title="Photo verification"
      />
      {isLandscape ? (
        <View style={[styles.landscape, contentStyle]}>
          <View style={styles.landscapeCamera}>{camera}</View>
          <View style={styles.landscapeSide}>
            <AppText size={13} color={palette.inkSecondary} align="center">
              Photograph the items inside the bag before handoff
            </AppText>
            {error ? (
              <AppText size={12} color={palette.danger} align="center">
                {error}
              </AppText>
            ) : null}
            <PrimaryButton
              label={continueLabel}
              size="lg"
              disabled={!photoTaken || !photoUri || uploading}
              onPress={onContinue}
              testID="photo-continue"
            />
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.body, contentStyle]}>
            <AppText size={13} color={palette.inkSecondary} align="center">
              Photograph the items inside the bag before handoff
            </AppText>
            {camera}
            {error && photoUri ? (
              <AppText size={12} color={palette.danger} align="center">
                {error}
              </AppText>
            ) : null}
          </View>
          <StickyFooter>
            <View style={contentStyle}>
              <PrimaryButton
                label={continueLabel}
                size="lg"
                disabled={!photoTaken || !photoUri || uploading}
                onPress={onContinue}
                testID="photo-continue"
              />
            </View>
          </StickyFooter>
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14, width: '100%'},
  landscape: {flex: 1, flexDirection: 'row', padding: 12, gap: 12, width: '100%'},
  landscapeCamera: {flex: 1.3, minWidth: 0},
  landscapeSide: {flex: 1, justifyContent: 'center', gap: 16, minWidth: 0},
});
