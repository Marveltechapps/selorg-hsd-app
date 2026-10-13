import React, {useCallback, useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {StatsCard} from '../../components/cards';
import {PopIn} from '../../components/feedback';
import {useLockHardwareBack, usePickSession} from '../../hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppSelector} from '../../store/hooks';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

function formatPickTime(seconds?: number): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) {
    return '—';
  }
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const OrderCompleteScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const {readyForNext} = usePickSession();
  const {contentStyle, isLandscape} = useResponsiveLayout();

  const finishToHome = useCallback(() => {
    readyForNext();
    navigation.reset({index: 0, routes: [{name: 'MainTabs'}]});
  }, [navigation, readyForNext]);

  // Auto-return to home after a short success beat so completed orders
  // never stick on the processing stack after force-close/reopen.
  useEffect(() => {
    const t = setTimeout(finishToHome, 2200);
    return () => clearTimeout(t);
  }, [finishToHome]);

  const {allowLeave} = useLockHardwareBack({onBlockedLeave: finishToHome});
  useRequireActiveOrder('OrderComplete');

  const onNext = () => {
    allowLeave();
    finishToHome();
  };

  return (
    <Screen>
      <SubHeader title="Order complete" onBack={onNext} />
      <View style={[styles.body, contentStyle, isLandscape && styles.bodyLandscape]}>
        <PopIn style={styles.badge}>
          <AppText size={52} color={palette.white}>
            ✓
          </AppText>
        </PopIn>
        <AppText preset="h2" style={styles.title}>
          Order Complete
        </AppText>
        <AppText size={14} color={palette.inkSecondary} numberOfLines={2}>
          {order.id} handed to rack for pickup
        </AppText>
        <StatsCard
          style={styles.stats}
          stats={[
            {
              value: formatPickTime(order.pickTimeSeconds),
              label: 'PICK TIME',
              color: palette.primaryText,
            },
            {value: String(order.units || 0), label: 'UNITS', color: palette.accent},
          ]}
        />
      </View>
      <StickyFooter bordered={false}>
        <View style={contentStyle}>
          <PrimaryButton
            label="READY FOR NEXT ORDER"
            size="lg"
            onPress={onNext}
            testID="complete-next"
          />
        </View>
      </StickyFooter>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 8,
    width: '100%',
  },
  bodyLandscape: {paddingVertical: 12},
  badge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {marginTop: 12},
  stats: {alignSelf: 'stretch', marginTop: 16},
});
