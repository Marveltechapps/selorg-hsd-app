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
      <IconTextButton
        glyph="‹"
        onPress={onBack}
        color={palette.ink}
        glyphSize={22}
        testID="subheader-back"
      />
    ) : null}
    <View style={styles.mid}>
      {title ? (
        <AppText size={16} weight="800" numberOfLines={1}>
          {title}
        </AppText>
      ) : null}
      {orderId ? (
        <AppText
          size={16}
          weight="800"
          color={palette.primaryText}
          style={styles.mono}
          numberOfLines={1}>
          {orderId}
        </AppText>
      ) : null}
      {meta ? (
        <AppText size={12} color={palette.inkSecondary} numberOfLines={1} style={styles.meta}>
          {meta}
        </AppText>
      ) : null}
    </View>
    {right ? <View style={styles.right}>{right}</View> : null}
  </View>
);

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.card,
    borderBottomWidth: 2,
    borderBottomColor: palette.border,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mid: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0},
  mono: {fontFamily: fontFamily.mono, flexShrink: 1},
  meta: {flexShrink: 1},
  right: {flexShrink: 0},
});
