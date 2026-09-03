import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen} from '../../components/common';
import {PrimaryButton} from '../../components/buttons';
import {OperatorCard} from '../../components/cards';
import {EmptyState} from '../../components/feedback';
import {usePickSession} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {dashboardApi} from '../../services/api/dashboardApi';
import type {MainStackParamList} from '../../types';
import type {Operator} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {operator} = useProfile();
  const {accept} = usePickSession();
  const [displayOperator, setDisplayOperator] = useState<Operator>(operator);

  useEffect(() => {
    let cancelled = false;
    dashboardApi.get().then(data => {
      if (cancelled) return;
      const stats = dashboardApi.formatStats(data.statistics);
      setDisplayOperator(prev => ({
        ...prev,
        todayComplete: stats.todayComplete,
        accuracy: stats.accuracy,
        avgTime: stats.avgTime,
        deviceId: data.user.deviceId || prev.deviceId,
        shift: `${data.shift.startTime} — ${data.shift.endTime}`,
      }));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const viewPending = async () => {
    await accept();
    navigation.navigate('OrderReceived');
  };

  return (
    <Screen padded>
      <OperatorCard operator={displayOperator} />
      <View style={styles.middle}>
        <EmptyState title={'WAITING FOR\nORDER…'} subtitle="LIVE · Auto-assigned" live />
      </View>
      <PrimaryButton
        label="View 1 pending order →"
        variant="dashed"
        onPress={viewPending}
        testID="home-view-pending"
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  middle: {flex: 1},
});
