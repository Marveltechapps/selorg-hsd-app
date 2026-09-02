import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Card} from './Card';
import {AppText} from '../common/AppText';
import {palette, fontFamily} from '../../theme';

interface QtyBinCardProps {
  qtyLabel: string;
  bin: string;
}

export const QtyBinCard: React.FC<QtyBinCardProps> = ({qtyLabel, bin}) => (
  <Card elevated style={styles.card}>
    <View style={styles.row}>
      <AppText size={13} weight="700" color={palette.inkSecondary}>
        QTY THIS ITEM
      </AppText>
      <AppText size={22} weight="800">
        {qtyLabel}
      </AppText>
    </View>
    <View style={styles.row}>
      <AppText size={13} weight="700" color={palette.inkSecondary}>
        BIN
      </AppText>
      <AppText size={22} weight="800" color={palette.green700} style={styles.mono}>
        {bin}
      </AppText>
    </View>
  </Card>
);

const styles = StyleSheet.create({
  card: {gap: 14},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  mono: {fontFamily: fontFamily.mono, letterSpacing: 1},
});
