import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {TextField} from '../../components/inputs';
import {useProfile} from '../../hooks/useProfile';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const ProfileEditScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {operator, profile, save, saving, error, setError} = useProfile();
  const [name, setName] = useState(operator.name);
  const [email, setEmail] = useState(operator.email ?? profile?.email ?? '');
  const [mobile, setMobile] = useState(operator.mobile ?? profile?.mobile ?? '');
  const [warehouse, setWarehouse] = useState(operator.warehouse ?? profile?.warehouse ?? '');
  const [darkstore, setDarkstore] = useState(operator.darkstore ?? profile?.darkstore ?? '');
  const [deviceId, setDeviceId] = useState(operator.deviceId);

  useEffect(() => {
    setName(operator.name);
    setEmail(operator.email ?? profile?.email ?? '');
    setMobile(operator.mobile ?? profile?.mobile ?? '');
    setWarehouse(operator.warehouse ?? profile?.warehouse ?? '');
    setDarkstore(operator.darkstore ?? profile?.darkstore ?? '');
    setDeviceId(operator.deviceId === 'N/A' ? '' : operator.deviceId);
  }, [operator, profile]);

  const onSave = async () => {
    const ok = await save({name, email, mobile, warehouse, darkstore, deviceId});
    if (ok) {
      navigation.goBack();
    }
  };

  return (
    <Screen>
      <SubHeader onBack={() => navigation.goBack()} title="Edit profile" />
      <View style={styles.body}>
        <TextField label="NAME" value={name} onChangeText={t => { setError(null); setName(t); }} testID="profile-name" />
        <TextField
          label="EMAIL"
          value={email}
          onChangeText={t => { setError(null); setEmail(t); }}
          keyboardType="email-address"
          autoCapitalize="none"
          testID="profile-email"
        />
        <TextField
          label="MOBILE"
          value={mobile}
          onChangeText={t => { setError(null); setMobile(t); }}
          keyboardType="number-pad"
          testID="profile-mobile"
        />
        <TextField
          label="WAREHOUSE"
          value={warehouse}
          onChangeText={t => { setError(null); setWarehouse(t); }}
          testID="profile-warehouse"
        />
        <TextField
          label="DARKSTORE"
          value={darkstore}
          onChangeText={t => { setError(null); setDarkstore(t); }}
          testID="profile-darkstore"
        />
        <TextField
          label="DEVICE ID"
          value={deviceId}
          onChangeText={t => { setError(null); setDeviceId(t); }}
          testID="profile-device"
        />
        {error ? (
          <AppText size={12} color={palette.danger}>
            {error}
          </AppText>
        ) : null}
      </View>
      <View style={styles.footer}>
        <PrimaryButton
          label={saving ? 'SAVING…' : 'SAVE PROFILE'}
          onPress={onSave}
          disabled={saving}
          size="lg"
          testID="profile-save"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 12},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
