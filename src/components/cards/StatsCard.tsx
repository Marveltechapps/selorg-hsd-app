import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {Card} from './Card';
import {AppText} from '../common/AppText';
import {palette} from '../../theme';

export interface Stat {
  value: string;
  label: string;
  color?: string;
}

export const StatsCard: React.FC<{stats: Stat[]; style?: StyleProp<ViewStyle>}> = ({
  stats,
  style,
}) => (
  <Card style={[styles.card, style]}>
    {stats.map((s, i) => (
      <View key={s.label} style={[styles.stat, i > 0 && styles.divided]}>
        <AppText size={20} weight="800" color={s.color}>
          {s.value}
        </AppText>
        <AppText size={11} color={palette.inkSecondary}>
          {s.label}
        </AppText>
      </View>
    ))}
  </Card>
);

const styles = StyleSheet.create({
  card: {flexDirection: 'row', justifyContent: 'space-around'},
  stat: {alignItems: 'center', flex: 1},
  divided: {borderLeftWidth: 2, borderLeftColor: palette.border},
});
