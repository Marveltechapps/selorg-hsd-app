import React from 'react';
import {Pressable, StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette} from '../../theme';

interface IconTextButtonProps {
  glyph?: string;
  label?: string;
  onPress: () => void;
  color?: string;
  glyphSize?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const IconTextButton: React.FC<IconTextButtonProps> = ({
  glyph,
  label,
  onPress,
  color = palette.inkSecondary,
  glyphSize = 22,
  style,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={label ?? glyph}
    hitSlop={8}
    onPress={onPress}
    style={({pressed}) => [styles.base, pressed && styles.pressed, style]}>
    {glyph ? (
      <AppText size={glyphSize} color={color} weight="700">
        {glyph}
      </AppText>
    ) : null}
    {label ? (
      <AppText size={15} color={color}>
        {label}
      </AppText>
    ) : null}
  </Pressable>
);

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  pressed: {opacity: 0.5},
});
