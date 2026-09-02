import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {usePickSession} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {palette, radius, fontFamily} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PhotoScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const photoTaken = useAppSelector(s => s.pick.photoTaken);
  const {capturePhoto, verifyPhoto} = usePickSession();

  const onContinue = async () => {
    if (!photoTaken) {
      return;
    }
    await verifyPhoto();
    navigation.navigate('RackScan');
  };

  return (
    <Screen>
      <SubHeader onBack={() => navigation.goBack()} title="Photo verification" />
      <View style={styles.body}>
        <AppText size={13} color={palette.inkSecondary} align="center">
          Photograph the items inside the bag before handoff
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capture photo"
          onPress={capturePhoto}
          style={styles.capture}
          testID="photo-capture">
          {photoTaken ? (
            <View style={styles.center}>
              <AppText size={56} color={palette.accent}>
                ✓
              </AppText>
              <AppText size={14} weight="800" color={palette.accent} style={styles.mono}>
                PHOTO CAPTURED
              </AppText>
            </View>
          ) : (
            <View style={styles.center}>
              <AppText size={52} color={palette.slate500}>
                ◎
              </AppText>
              <AppText size={13} color={palette.slate500} style={styles.tapHint}>
                Tap to capture
              </AppText>
            </View>
          )}
        </Pressable>
      </View>
      <View style={styles.footer}>
        <PrimaryButton
          label={photoTaken ? 'VERIFY & CONTINUE →' : 'CAPTURE PHOTO FIRST'}
          size="lg"
          disabled={!photoTaken}
          onPress={onContinue}
          testID="photo-continue"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14},
  capture: {
    flex: 1,
    borderRadius: radius.xl4,
    backgroundColor: palette.viewport,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {alignItems: 'center'},
  mono: {fontFamily: fontFamily.mono, marginTop: 6},
  tapHint: {marginTop: 6},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
