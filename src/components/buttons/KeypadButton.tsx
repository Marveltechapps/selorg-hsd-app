import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface KeypadButtonProps {
  label: string;
  onPress: () => void;
  muted?: boolean;
  testID?: string;
}

export const KeypadButton: React.FC<KeypadButtonProps> = ({
  label,
  onPress,
  muted = false,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    onPress={onPress}
    android_ripple={{color: palette.inset}}
    style={({pressed}) => [
      styles.base,
      muted && styles.muted,
      pressed && styles.pressed,
    ]}>
    <AppText size={muted ? 20 : 22} weight="800" color={muted ? palette.inkSecondary : palette.ink}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muted: {backgroundColor: palette.screen},
  pressed: {opacity: 0.6},
});
