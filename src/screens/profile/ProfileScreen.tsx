import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {CompositeNavigationProp} from '@react-navigation/native';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, FlexSpacer} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {DangerButton, PrimaryButton, SecondaryButton} from '../../components/buttons';
import {InfoListCard} from '../../components/cards';
import {useAuth} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius} from '../../theme';
import {SUPPORT_PHONE, callSupport} from '../../constants/support';
import type {MainStackParamList, MainTabsParamList} from '../../types';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabsParamList, 'Profile'>,
  NativeStackNavigationProp<MainStackParamList>
>;

/**
 * Profile VIEW (saved/confirmed state).
 * Editing only starts via explicit EDIT → ProfileEditScreen.
 */
export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const layout = useResponsiveLayout();
  const wide = layout.columns >= 2;
  const {operator, viewRows, loading, error, refresh} = useProfile();
  const {signOut} = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const onSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
    <SubHeader title="Profile" />
    <Screen scroll padded contentStyle={styles.content}>
      <View style={wide ? styles.split : undefined}>
      <View style={wide ? styles.splitCol : styles.stack}>
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <AppText size={26} weight="800" color={palette.white}>
            {operator.initials}
          </AppText>
        </View>
        <View style={styles.identityText}>
          <AppText size={20} weight="800" numberOfLines={2}>
            {operator.name || operator.email || 'HSD Operator'}
          </AppText>
          <AppText size={13} color={palette.inkSecondary} numberOfLines={2}>
            {[operator.phone || (operator.name ? operator.email : null), operator.role]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          <AppText size={12} color={palette.green700} weight="700" style={styles.savedTag}>
            SAVED PROFILE
          </AppText>
        </View>
      </View>

      {loading ? (
        <AppText size={12} color={palette.inkSecondary}>
          Refreshing saved profile…
        </AppText>
      ) : null}

      {error ? (
        <View style={styles.loadFail}>
          <AppText size={12} color={palette.danger}>
            {error}
          </AppText>
          <SecondaryButton
            label="RETRY"
            onPress={refresh}
            disabled={loading || signingOut}
            testID="profile-load-retry"
          />
        </View>
      ) : null}

      <InfoListCard rows={viewRows} />
      </View>
      <View style={wide ? styles.splitCol : styles.stack}>

      <SecondaryButton
        label="NOTIFICATIONS"
        onPress={() => navigation.navigate('Notifications')}
        disabled={signingOut}
        testID="profile-notifications"
      />
      <SecondaryButton
        label="SETTINGS"
        onPress={() => navigation.navigate('Settings')}
        disabled={signingOut}
        testID="profile-settings"
      />
      <SecondaryButton
        label={SUPPORT_PHONE ? `CALL SUPPORT · ${SUPPORT_PHONE}` : 'CALL SUPPORT'}
        onPress={callSupport}
        disabled={signingOut}
        testID="profile-call-support"
      />
      <PrimaryButton
        label="EDIT"
        onPress={() => navigation.navigate('ProfileEdit')}
        disabled={loading || signingOut}
        size="lg"
        testID="profile-edit"
      />

      <FlexSpacer />
      <DangerButton
        label={signingOut ? 'SIGNING OUT…' : 'SIGN OUT'}
        onPress={onSignOut}
        disabled={signingOut}
        testID="profile-signout"
      />
      </View>
      </View>
    </Screen>
    </>
  );
};

const styles = StyleSheet.create({
  content: {gap: 14, paddingVertical: 24},
  stack: {gap: 14},
  split: {flexDirection: 'row', alignItems: 'flex-start', gap: 20},
  splitCol: {flex: 1, minWidth: 0, gap: 14},
  identity: {flexDirection: 'row', alignItems: 'center', gap: 14},
  identityText: {flex: 1, minWidth: 0},
  savedTag: {marginTop: 4},
  loadFail: {gap: 8},
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.xl3,
    backgroundColor: palette.green700,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
