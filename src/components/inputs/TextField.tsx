import React, {useState} from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius, fontFamily} from '../../theme';

interface TextFieldProps extends TextInputProps {
  label?: string;
  prefix?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  mono?: boolean;
  focusedBorder?: boolean;
  /** Field-level validation / helper error under the input. */
  error?: string | null;
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  prefix,
  containerStyle,
  mono = true,
  focusedBorder = false,
  error,
  style,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const showFocus = focusedBorder || focused;

  return (
    <View style={containerStyle}>
      {label ? (
        <AppText preset="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.box,
          showFocus && styles.boxFocused,
          error ? styles.boxError : null,
        ]}>
        {prefix}
        <TextInput
          placeholderTextColor={palette.inkTertiary}
          style={[styles.input, mono && {fontFamily: fontFamily.mono}, style]}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
      </View>
      {error ? (
        <AppText size={12} color={palette.danger} style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  label: {marginBottom: 8, marginTop: 4},
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: palette.border,
    backgroundColor: palette.card,
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    height: 56,
  },
  boxFocused: {borderColor: palette.green700},
  boxError: {borderColor: palette.danger},
  input: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: 1,
    color: palette.ink,
    padding: 0,
  },
  error: {marginTop: 6},
});
