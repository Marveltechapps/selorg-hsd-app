import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {IconTextButton} from '../buttons/IconTextButton';
import {palette, fontFamily} from '../../theme';

interface SubHeaderProps {
  onBack?: () => void;
  orderId?: string;
  meta?: string;
  right?: React.ReactNode;
  title?: string;
}

export const SubHeader: React.FC<SubHeaderProps> = ({
  onBack,
  orderId,
  meta,
  right,
  title,
}) => (
  <View style={styles.bar}>
    {onBack ? (
      <IconTextButton glyph="‹" onPress={onBack} color={palette.ink} glyphSize={22} testID="subheader-back" />
    ) : null}
    {title ? (
      <AppText size={16} weight="800">
        {title}
      </AppText>
    ) : null}
    {orderId ? (
      <AppText size={16} weight="800" color={palette.green700} style={styles.mono}>
        {orderId}
      </AppText>
    ) : null}
    {meta ? (
      <AppText size={12} color={palette.inkSecondary}>
        {meta}
      </AppText>
    ) : null}
    {right ? <View style={styles.right}>{right}</View> : null}
  </View>
);

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.card,
    borderBottomWidth: 2,
    borderBottomColor: palette.border,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mono: {fontFamily: fontFamily.mono},
  right: {marginLeft: 'auto'},
});
