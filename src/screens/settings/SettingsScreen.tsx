import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Screen, AppText} from '../../components/common';
import {SecondaryButton} from '../../components/buttons';
import {SubHeader} from '../../components/headers';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {scannerActions} from '../../store/slices/scannerSlice';
import {storageService} from '../../services/storage/storageService';
import {STORAGE_KEYS} from '../../constants/config';
import {palette} from '../../theme';
import {openLegalPage} from '../../constants/legal';

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const scanMode = useAppSelector(s => s.scanner.scanMode);
  const deviceId = useAppSelector(s => s.auth.operator?.deviceId);
  const darkstore = useAppSelector(s => s.auth.operator?.darkstore);
  const [saved, setSaved] = useState<string | null>(null);

  const choose = async (mode: 'auto' | 'tap') => {
    dispatch(scannerActions.setScanMode(mode));
    await storageService.setItem(STORAGE_KEYS.scanMode, mode);
    setSaved(mode === 'tap' ? 'Tap to scan is on' : 'Auto scan is on');
  };

  return (
    <Screen scroll padded>
      <SubHeader title="Settings" onBack={() => navigation.goBack()} />
      <AppText size={13} color={palette.inkSecondary}>
        Device {deviceId && deviceId !== 'N/A' ? deviceId : 'not assigned'} · Darkstore{' '}
        {darkstore && darkstore !== 'N/A' ? darkstore : 'not set'}
      </AppText>
      <AppText size={16} weight="800" style={styles.heading}>
        Scanner
      </AppText>
      <AppText size={13} color={palette.inkSecondary}>
        Auto keeps the camera decoder on. Tap waits until you press scan, which is the right mode
        when you type codes by hand.
      </AppText>
      <View style={styles.row}>
        <SecondaryButton
          label="TAP TO SCAN"
          onPress={() => void choose('tap')}
          active={scanMode === 'tap'}
          style={styles.flex}
          testID="settings-scan-tap"
        />
        <SecondaryButton
          label="AUTO SCAN"
          onPress={() => void choose('auto')}
          active={scanMode === 'auto'}
          style={styles.flex}
          testID="settings-scan-auto"
        />
      </View>
      {saved ? (
        <AppText size={12} color={palette.green700}>
          {saved}
        </AppText>
      ) : null}
      <SecondaryButton
        label="NOTIFICATIONS"
        onPress={() => navigation.navigate('Notifications' as never)}
        testID="settings-notifications"
      />
      <AppText size={13} style={styles.legal}>
        <AppText
          size={13}
          weight="700"
          color={palette.green700}
          onPress={() => {
            void openLegalPage('terms');
          }}>
          Terms of Service
        </AppText>
        {'  ·  '}
        <AppText
          size={13}
          weight="700"
          color={palette.green700}
          onPress={() => {
            void openLegalPage('privacy');
          }}>
          Privacy Policy
        </AppText>
      </AppText>
    </Screen>
  );
};

const styles = StyleSheet.create({
  heading: {marginTop: 18},
  row: {flexDirection: 'row', gap: 10, marginTop: 12},
  flex: {flex: 1},
  legal: {marginTop: 18, textAlign: 'center'},
});
