import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Screen, AppText} from '../../components/common';
import {PrimaryButton} from '../../components/buttons';
import {StatsCard} from '../../components/cards';
import {PopIn} from '../../components/feedback';
import {usePickSession} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {mockCompleteStats} from '../../mock';
import {resetToMainTabs} from '../../navigation/navigationRef';
import {palette} from '../../theme';

export const OrderCompleteScreen: React.FC = () => {
  const order = useAppSelector(s => s.pick.order);
  const {readyForNext} = usePickSession();

  const onNext = () => {
    readyForNext();
    resetToMainTabs();
  };

  return (
    <Screen>
      <View style={styles.body}>
        <PopIn style={styles.badge}>
          <AppText size={52} color={palette.white}>
            ✓
          </AppText>
        </PopIn>
        <AppText preset="h2" style={styles.title}>
          Order Complete
        </AppText>
        <AppText size={14} color={palette.inkSecondary}>
          {order.id} handed to rack for pickup
        </AppText>
        <StatsCard
          style={styles.stats}
          stats={[
            {value: mockCompleteStats.pickTime, label: 'PICK TIME', color: palette.green700},
            {value: mockCompleteStats.rack, label: 'RACK'},
            {value: mockCompleteStats.vsTarget, label: 'VS TARGET', color: palette.accent},
          ]}
        />
        <PrimaryButton
          label="READY FOR NEXT ORDER"
          size="lg"
          onPress={onNext}
          style={styles.cta}
          testID="complete-next"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8},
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
  cta: {alignSelf: 'stretch', marginTop: 20},
});
