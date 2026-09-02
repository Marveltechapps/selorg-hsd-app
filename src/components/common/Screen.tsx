import React from 'react';
import {
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {palette} from '../../theme';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
  testID?: string;
}

export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = false,
  padded = false,
  style,
  contentStyle,
  background = palette.screen,
  testID,
}) => {
  const pad = padded ? styles.padded : undefined;

  if (scroll) {
    return (
      <View style={[styles.root, {backgroundColor: background}, style]} testID={testID}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, pad, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[styles.root, {backgroundColor: background}, pad, style, contentStyle]}
      testID={testID}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scrollContent: {flexGrow: 1},
  padded: {paddingHorizontal: 20, paddingVertical: 16},
});
