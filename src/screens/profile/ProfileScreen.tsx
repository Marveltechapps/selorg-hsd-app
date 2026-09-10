import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, FlexSpacer} from '../../components/common';
import {DangerButton, SecondaryButton} from '../../components/buttons';
import {InfoListCard} from '../../components/cards';
import {useAuth} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {palette, radius} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {operator, rows, loading, error} = useProfile();
  const {signOut} = useAuth();

  return (
    <Screen scroll padded contentStyle={styles.content}>
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <AppText size={26} weight="800" color={palette.white}>
            {operator.initials}
          </AppText>
        </View>
        <View style={styles.identityText}>
          <AppText size={20} weight="800">
            {operator.name}
          </AppText>
          <AppText size={13} color={palette.inkSecondary}>
            {operator.phone} · {operator.role}
          </AppText>
        </View>
      </View>

      {error ? (
        <AppText size={12} color={palette.danger}>
          {error}
        </AppText>
      ) : null}

      <InfoListCard rows={rows} />
      <SecondaryButton
        label={loading ? 'LOADING…' : 'EDIT PROFILE'}
        onPress={() => navigation.navigate('ProfileEdit')}
        testID="profile-edit"
      />

      <FlexSpacer />
      <DangerButton label="SIGN OUT" onPress={signOut} testID="profile-signout" />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {gap: 14, paddingVertical: 24},
  identity: {flexDirection: 'row', alignItems: 'center', gap: 14},
  identityText: {flex: 1},
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.xl3,
    backgroundColor: palette.green700,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
