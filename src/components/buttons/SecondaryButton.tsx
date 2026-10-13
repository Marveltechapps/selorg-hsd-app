import React from 'react';
import {Pressable, StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  label,
  onPress,
  active = false,
  disabled = false,
  style,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityState={{disabled}}
    disabled={disabled}
    onPress={onPress}
    android_ripple={{color: palette.inset}}
    style={({pressed}) => [
      styles.base,
      active && styles.active,
      disabled && styles.disabled,
      pressed && !disabled && styles.pressed,
      style,
    ]}>
    <AppText size={13} weight="800" color={active ? palette.primaryText : palette.ink}>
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
  disabled: {opacity: 0.5},
  pressed: {opacity: 0.75},
});
