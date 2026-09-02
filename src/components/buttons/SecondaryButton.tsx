import React from 'react';
import {Pressable, StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  label,
  onPress,
  active = false,
  style,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    onPress={onPress}
    android_ripple={{color: palette.inset}}
    style={({pressed}) => [
      styles.base,
      active && styles.active,
      pressed && styles.pressed,
      style,
    ]}>
    <AppText size={13} weight="800" color={active ? palette.green700 : palette.ink}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    flexDirection: 'row',
    gap: 6,
  },
  active: {borderColor: palette.green700, backgroundColor: palette.greenTint06},
  pressed: {opacity: 0.75},
});
