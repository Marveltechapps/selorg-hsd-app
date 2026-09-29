import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {palette, radius, shadows} from '../../theme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  padding?: number;
}

export const Card: React.FC<CardProps> = ({children, style, elevated = false, padding = 16}) => (
  <View style={[styles.card, {padding}, elevated && shadows.card, style]}>{children}</View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.xl2,
  },
});
