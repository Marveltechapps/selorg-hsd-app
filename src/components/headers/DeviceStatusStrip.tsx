import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {useAppSelector} from '../../store/hooks';
import {
  selectSyncChip,
  selectNetChip,
  selectBatteryColor,
  selectBatteryLabel,
} from '../../store/selectors';
import {palette, radius, fontFamily} from '../../theme';
import {brandAssets} from '../../brands';

const logo = brandAssets.logo;

const Chip: React.FC<{label: string; bg: string; color: string; dot?: boolean}> = ({
  label,
  bg,
  color,
  dot,
}) => (
  <View style={[styles.chip, {backgroundColor: bg}]}>
    {dot ? <View style={[styles.chipDot, {backgroundColor: color}]} /> : null}
    <AppText size={10} weight="800" color={color} style={styles.chipText}>
      {label}
    </AppText>
  </View>
);

export const DeviceStatusStrip: React.FC = () => {
  const deviceId = useAppSelector(s => s.auth.operator?.deviceId || '—');
  const sync = useAppSelector(selectSyncChip);
  const net = useAppSelector(selectNetChip);
  const batteryColor = useAppSelector(selectBatteryColor);
  const batteryLabel = useAppSelector(selectBatteryLabel);

  return (
    <View style={styles.strip}>
      <View style={styles.left}>
        <Image source={logo} style={styles.logo} />
        <AppText
          size={13}
          weight="700"
          color={palette.white}
          style={styles.device}
          numberOfLines={1}>
          {deviceId}
        </AppText>
        <AppText
          size={11}
          weight="700"
          color={batteryColor}
          style={styles.battery}
          numberOfLines={1}>
          {batteryLabel}
        </AppText>
      </View>
      <View style={styles.right}>
        <Chip label={sync.label} bg={sync.bg} color={sync.color} />
        <Chip label={net.label} bg={net.bg} color={net.color} dot />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    backgroundColor: palette.statusStrip,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  left: {flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0},
  logo: {width: 20, height: 20, borderRadius: radius.xs, flexShrink: 0},
  device: {letterSpacing: 0.3, flexShrink: 1},
  battery: {fontFamily: fontFamily.mono, flexShrink: 0},
  right: {flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    flexShrink: 0,
  },
  chipDot: {width: 6, height: 6, borderRadius: 3},
  chipText: {letterSpacing: 0.5},
});
