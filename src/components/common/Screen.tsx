import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette} from '../../theme';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  /** Center content with maxWidth on tablet / wide layouts. Default true. */
  constrain?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
  /** Wrap in KeyboardAvoidingView (forms). */
  keyboard?: boolean;
  testID?: string;
}

export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = false,
  padded = false,
  constrain = true,
  style,
  contentStyle,
  background = palette.screen,
  keyboard = false,
  testID,
}) => {
  const {contentStyle: constrainStyle} = useResponsiveLayout();
  const pad = padded ? styles.padded : undefined;
  const column = constrain ? constrainStyle : undefined;

  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, pad, column, contentStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, pad, column, contentStyle]}>{children}</View>
  );

  if (keyboard) {
    return (
      <KeyboardAvoidingView
        style={[styles.root, {backgroundColor: background}, style]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        testID={testID}>
        {inner}
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={[styles.root, {backgroundColor: background}, style]} testID={testID}>
      {inner}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scrollContent: {flexGrow: 1},
  padded: {paddingHorizontal: 20, paddingVertical: 16},
});
