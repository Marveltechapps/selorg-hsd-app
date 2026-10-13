import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Card} from './Card';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';
import type {Operator} from '../../types';

export const OperatorCard: React.FC<{operator: Operator}> = ({operator}) => (
  <Card style={styles.card}>
    <View style={styles.row}>
      <AppText size={16} weight="700">
        {operator.name}
      </AppText>
      <View style={styles.badge}>
        <AppText size={12} weight="700" color={palette.primaryText}>
          {operator.role} · {operator.zone}
        </AppText>
      </View>
    </View>
    <View style={styles.stats}>
      <AppText size={12} weight="600" color={palette.inkSecondary}>
        TODAY: {operator.todayComplete} complete
      </AppText>
      <AppText size={12} color={palette.borderDisabled}>
        |
      </AppText>
      <AppText size={12} weight="600" color={palette.inkSecondary}>
        {operator.accuracy}
      </AppText>
      <AppText size={12} color={palette.borderDisabled}>
        |
      </AppText>
      <AppText size={12} weight="600" color={palette.inkSecondary}>
        {operator.avgTime}
      </AppText>
    </View>
  </Card>
);

const styles = StyleSheet.create({
  card: {gap: 10},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  badge: {
    backgroundColor: palette.greenTint10,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  stats: {flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap'},
});
