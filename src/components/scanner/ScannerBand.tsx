import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {PulsingDot} from '../feedback/PulsingDot';
import {useAppSelector} from '../../store/hooks';
import {selectScannerBand} from '../../store/selectors';
import {radius} from '../../theme';

interface ScannerBandProps {
  rightText: string;
  style?: StyleProp<ViewStyle>;
}

export const ScannerBand: React.FC<ScannerBandProps> = ({rightText, style}) => {
  const band = useAppSelector(selectScannerBand);
  return (
    <View style={[styles.band, {backgroundColor: band.bg}, style]}>
      <View style={styles.left}>
        <PulsingDot size={9} color={band.color} />
        <AppText size={13} weight="800" color={band.color} style={styles.label}>
          {band.label}
        </AppText>
      </View>
      <AppText size={10} color={band.color} style={styles.right} numberOfLines={1}>
        {rightText}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  band: {
    borderRadius: radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {flexDirection: 'row', alignItems: 'center', gap: 8},
  label: {letterSpacing: 0.4},
  right: {opacity: 0.85, letterSpacing: 0.3},
});
