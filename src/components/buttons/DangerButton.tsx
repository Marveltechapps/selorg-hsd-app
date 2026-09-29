import React from 'react';
import {Pressable, StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface DangerButtonProps {
  label: string;
  onPress: () => void;
  size?: 'md' | 'lg';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const DangerButton: React.FC<DangerButtonProps> = ({
  label,
  onPress,
  size = 'lg',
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
    android_ripple={{color: palette.dangerTint08}}
    style={({pressed}) => [
      styles.base,
      size === 'lg' ? styles.lg : styles.md,
      disabled && styles.disabled,
      pressed && !disabled && styles.pressed,
      style,
    ]}>
    <AppText size={size === 'lg' ? 15 : 13} weight="800" color={palette.danger}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: palette.dangerBorder35,
    backgroundColor: palette.dangerTint08,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  md: {height: 56},
  lg: {height: 54},
  disabled: {opacity: 0.5},
  pressed: {opacity: 0.75},
});
