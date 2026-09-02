import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette} from '../../theme';

interface SuccessHeaderProps {
  title: string;
  subtitle?: string;
  compact?: boolean;
}

export const SuccessHeader: React.FC<SuccessHeaderProps> = ({title, subtitle, compact}) => (
  <View style={[styles.wrap, compact && styles.compact]}>
    <AppText size={compact ? 15 : 20} weight="800" color={palette.green600Text}>
      {title}
    </AppText>
    {subtitle ? (
      <AppText size={compact ? 12 : 13} color={palette.green600Text} style={styles.sub}>
        {subtitle}
      </AppText>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.accentTint10,
    borderBottomWidth: 2,
    borderBottomColor: palette.accentTint30,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  compact: {paddingVertical: 12},
  sub: {marginTop: 2},
});
