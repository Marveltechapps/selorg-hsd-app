import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {HatchThumbnail} from '../scanner/HatchThumbnail';
import {palette, radius, fontFamily} from '../../theme';

interface PickListRowProps {
  name: string;
  meta: string;
  bin: string;
  qty: number;
}

export const PickListRow: React.FC<PickListRowProps> = ({name, meta, bin, qty}) => (
  <View style={styles.row}>
    <HatchThumbnail size={44} />
    <View style={styles.mid}>
      <AppText size={14} weight="700" numberOfLines={1}>
        {name}
      </AppText>
      <AppText size={12} color={palette.inkSecondary} style={styles.meta}>
        {meta}
      </AppText>
    </View>
    <View style={styles.end}>
      <AppText size={12} weight="800" style={styles.mono}>
        {bin}
      </AppText>
      <AppText size={12} color={palette.inkSecondary}>
        ×{qty}
      </AppText>
    </View>
  </View>
);

const styles = StyleSheet.create({
  row: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mid: {flex: 1, minWidth: 0},
  meta: {marginTop: 2},
  end: {alignItems: 'flex-end'},
  mono: {fontFamily: fontFamily.mono},
});
