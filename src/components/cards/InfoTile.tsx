import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface InfoTileProps {
  label: string;
  value: string;
  valueColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const InfoTile: React.FC<InfoTileProps> = ({label, value, valueColor, style}) => (
  <View style={[styles.tile, style]}>
    <AppText size={11} weight="700" color={palette.inkSecondary}>
      {label}
    </AppText>
    <AppText size={15} weight="800" color={valueColor} style={styles.value}>
      {value}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  tile: {flex: 1, backgroundColor: palette.inset, borderRadius: radius.lg, padding: 12},
  value: {marginTop: 2},
});
