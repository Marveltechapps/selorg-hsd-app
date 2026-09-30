import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {IconTextButton} from '../buttons/IconTextButton';
import {palette} from '../../theme';

interface SuccessHeaderProps {
  title: string;
  subtitle?: string;
  compact?: boolean;
  onBack?: () => void;
}

export const SuccessHeader: React.FC<SuccessHeaderProps> = ({title, subtitle, compact, onBack}) => (
  <View style={[styles.wrap, compact && styles.compact]}>
    {onBack ? (
      <IconTextButton
        glyph="‹"
        onPress={onBack}
        color={palette.green600Text}
        glyphSize={26}
        testID="success-back"
      />
    ) : null}
    <View style={styles.text}>
      <AppText size={compact ? 15 : 20} weight="800" color={palette.green600Text}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText size={compact ? 12 : 13} color={palette.green600Text} style={styles.sub}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.accentTint10,
    borderBottomWidth: 2,
    borderBottomColor: palette.accentTint30,
    paddingVertical: 16,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compact: {paddingVertical: 12},
  text: {flex: 1, minWidth: 0, paddingRight: 8},
  sub: {marginTop: 2},
});
