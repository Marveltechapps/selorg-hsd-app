import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {CameraCaptureView} from '../../components/camera/CameraCaptureView';
import {usePickSession} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PhotoScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const photoTaken = useAppSelector(s => s.pick.photoTaken);
  const photoUri = useAppSelector(s => s.pick.photoUri);
  const {capturePhoto, retakePhoto, verifyPhoto} = usePickSession();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onContinue = async () => {
    if (!photoTaken || !photoUri || uploading) {
      return;
    }
    setUploading(true);
    setError(null);
    try {
      await verifyPhoto();
      navigation.navigate('RackScan');
    } catch (e: any) {
      setError(e?.message ?? 'Photo upload or verification failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Screen>
      <SubHeader onBack={() => navigation.goBack()} title="Photo verification" />
      <View style={styles.body}>
        <AppText size={13} color={palette.inkSecondary} align="center">
          Photograph the items inside the bag before handoff
        </AppText>
        <CameraCaptureView
          previewUri={photoUri}
          uploading={uploading}
          error={error}
          onCaptured={uri => {
            setError(null);
            capturePhoto(uri);
          }}
          onRetake={() => {
            setError(null);
            retakePhoto();
          }}
        />
      </View>
      <View style={styles.footer}>
        <PrimaryButton
          label={
            uploading
              ? 'UPLOADING…'
              : photoTaken
                ? 'VERIFY & CONTINUE →'
                : 'CAPTURE PHOTO FIRST'
          }
          size="lg"
          disabled={!photoTaken || uploading}
          onPress={onContinue}
          testID="photo-continue"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
