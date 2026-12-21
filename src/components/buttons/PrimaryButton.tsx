import React from 'react';
import {Pressable, StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius, shadows} from '../../theme';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'dashed';
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  onPress,
  disabled = false,
  variant = 'solid',
  size = 'md',
  style,
  testID,
}) => {
  const dashed = variant === 'dashed';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      android_ripple={dashed ? undefined : {color: 'rgba(255,255,255,0.18)'}}
      style={({pressed}) => [
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        dashed ? styles.dashed : styles.solid,
        !dashed && shadows.button,
        disabled && (dashed ? styles.dashedDisabled : styles.solidDisabled),
        pressed && !disabled && styles.pressed,
        style,
      ]}>
      <AppText
        preset="buttonLabel"
        color={dashed ? palette.green700 : palette.onPrimaryFill}
        style={dashed && styles.dashedLabel}>
        {label}
      </AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  md: {height: 56},
  lg: {height: 58},
  solid: {backgroundColor: palette.primaryFill},
  solidDisabled: {backgroundColor: palette.borderDisabled},
  dashed: {
    backgroundColor: palette.greenTint06,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: palette.accentDashed,
  },
  dashedDisabled: {opacity: 0.5},
  dashedLabel: {fontSize: 15},
  pressed: {opacity: 0.9, transform: [{scale: 0.99}]},
});
