import React from 'react';
import {Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

export const SimGroup: React.FC<{title: string; children: React.ReactNode}> = ({
  title,
  children,
}) => (
  <View style={styles.group}>
    <AppText size={10} weight="800" color={palette.slate500} style={styles.groupTitle}>
      {title}
    </AppText>
    {children}
  </View>
);

interface SimButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'default' | 'good' | 'invalid' | 'duplicate' | 'reject' | 'active';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TONE_BG: Record<NonNullable<SimButtonProps['tone']>, string> = {
  default: palette.simButton,
  good: palette.accent,
  invalid: palette.danger,
  duplicate: palette.warning,
  reject: palette.dangerDark,
  active: palette.green700,
};

export const SimButton: React.FC<SimButtonProps> = ({
  label,
  onPress,
  tone = 'default',
  style,
  testID,
}) => {
  const solid = tone !== 'default';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({pressed}) => [
        styles.button,
        {backgroundColor: TONE_BG[tone]},
        !solid && styles.buttonOutline,
        pressed && styles.pressed,
        style,
      ]}>
      <AppText
        size={12}
        weight={solid ? '800' : '700'}
        color={solid ? palette.white : palette.simTextDim}>
        {label}
      </AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  group: {marginTop: 18},
  groupTitle: {letterSpacing: 1, marginBottom: 8},
  button: {
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOutline: {borderWidth: 1, borderColor: palette.simBorder},
  pressed: {opacity: 0.7},
});
