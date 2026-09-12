import React from 'react';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette} from '../../theme';

interface StickyFooterProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  bordered?: boolean;
}

/** Sticky screen footer with bottom safe-area inset. */
export const StickyFooter: React.FC<StickyFooterProps> = ({
  children,
  style,
  bordered = true,
}) => {
  const {footerPaddingBottom} = useResponsiveLayout();
  return (
    <View
      style={[
        styles.base,
        bordered && styles.bordered,
        {paddingBottom: footerPaddingBottom},
        style,
      ]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: palette.screen,
  },
  bordered: {
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
