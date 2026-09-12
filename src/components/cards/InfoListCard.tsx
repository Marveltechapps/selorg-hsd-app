import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface Row {
  label: string;
  value: string;
}

export const InfoListCard: React.FC<{rows: Row[]}> = ({rows}) => (
  <View style={styles.card}>
    {rows.map((r, i) => (
      <View key={r.label} style={[styles.row, i < rows.length - 1 && styles.divided]}>
        <AppText size={14} color={palette.inkSecondary} style={styles.label}>
          {r.label}
        </AppText>
        <AppText size={14} weight="700" style={styles.value}>
          {r.value}
        </AppText>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.xl2,
    overflow: 'hidden',
  },
  row: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  divided: {borderBottomWidth: 1, borderBottomColor: palette.border},
  label: {flexShrink: 0, maxWidth: '42%'},
  value: {flex: 1, flexShrink: 1, textAlign: 'right'},
});
