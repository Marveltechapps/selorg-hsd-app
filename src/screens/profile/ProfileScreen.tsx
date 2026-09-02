import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Screen, AppText, FlexSpacer} from '../../components/common';
import {DangerButton} from '../../components/buttons';
import {InfoListCard} from '../../components/cards';
import {useAuth} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {palette, radius} from '../../theme';

export const ProfileScreen: React.FC = () => {
  const {operator, rows} = useProfile();
  const {signOut} = useAuth();

  return (
    <Screen scroll padded contentStyle={styles.content}>
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <AppText size={26} weight="800" color={palette.white}>
            {operator.initials}
          </AppText>
        </View>
        <View>
          <AppText size={20} weight="800">
            {operator.name}
          </AppText>
          <AppText size={13} color={palette.inkSecondary}>
            {operator.phone} · {operator.role}
          </AppText>
        </View>
      </View>

      <InfoListCard rows={rows} />

      <FlexSpacer />
      <DangerButton label="SIGN OUT" onPress={signOut} testID="profile-signout" />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {gap: 14, paddingVertical: 24},
  identity: {flexDirection: 'row', alignItems: 'center', gap: 14},
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.xl3,
    backgroundColor: palette.green700,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
