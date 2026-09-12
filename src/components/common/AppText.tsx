import React from 'react';
import {StyleSheet, Text, TextProps, TextStyle} from 'react-native';
import {textPresets, fontFamily, palette} from '../../theme';

type PresetName = keyof typeof textPresets;

interface AppTextProps extends TextProps {
  preset?: PresetName;
  color?: string;
  weight?: TextStyle['fontWeight'];
  size?: number;
  align?: TextStyle['textAlign'];
  mono?: boolean;
}

export const AppText: React.FC<AppTextProps> = ({
  preset = 'body',
  color,
  weight,
  size,
  align,
  mono,
  style,
  children,
  ...rest
}) => {
  return (
    <Text
      maxFontSizeMultiplier={1.35}
      {...rest}
      style={[
        styles.base,
        textPresets[preset],
        mono && {fontFamily: fontFamily.mono},
        color != null && {color},
        weight != null && {fontWeight: weight},
        size != null && {fontSize: size},
        align != null && {textAlign: align},
        style,
      ]}>
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  base: {fontFamily: fontFamily.sans, color: palette.ink},
});
