import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';
import type {CompletionItem} from '../../types';

export const CompletionRow: React.FC<{item: CompletionItem}> = ({item}) => (
  <View style={styles.row}>
    <AppText size={18}>{item.icon}</AppText>
    <View style={styles.mid}>
      <AppText size={14} weight="700">
        {item.name}
      </AppText>
      <AppText size={12} color={palette.inkSecondary}>
        {item.status}
      </AppText>
    </View>
    <AppText size={13} weight="800" color={palette.accent}>
      {item.tag}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  row: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mid: {flex: 1},
});
