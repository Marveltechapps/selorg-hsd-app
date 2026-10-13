import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Card} from './Card';
import {AppText} from '../common/AppText';
import {palette, fontFamily} from '../../theme';

interface QtyBinCardProps {
  qtyLabel: string;
  bin: string;
  onDecrement?: () => void;
  onIncrement?: () => void;
  canDecrement?: boolean;
  canIncrement?: boolean;
}

export const QtyBinCard: React.FC<QtyBinCardProps> = ({
  qtyLabel,
  bin,
  onDecrement,
  onIncrement,
  canDecrement = false,
  canIncrement = false,
}) => (
  <Card elevated style={styles.card}>
    <View style={styles.row}>
      <AppText size={13} weight="700" color={palette.inkSecondary}>
        QTY THIS ITEM
      </AppText>
      <View style={styles.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove one picked unit"
          onPress={onDecrement}
          disabled={!canDecrement}
          style={[styles.step, !canDecrement && styles.stepOff]}
          testID="qty-minus">
          <AppText size={20} weight="800" color={canDecrement ? palette.primaryText : palette.inkTertiary}>
            −
          </AppText>
        </Pressable>
        <AppText size={22} weight="800">
          {qtyLabel}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Confirm one more unit of this item"
          onPress={onIncrement}
          disabled={!canIncrement}
          style={[styles.step, !canIncrement && styles.stepOff]}
          testID="qty-plus">
          <AppText size={20} weight="800" color={canIncrement ? palette.primaryText : palette.inkTertiary}>
            +
          </AppText>
        </Pressable>
      </View>
    </View>
    <View style={styles.row}>
      <AppText size={13} weight="700" color={palette.inkSecondary}>
        BIN
      </AppText>
      <AppText size={22} weight="800" color={palette.primaryText} style={styles.mono}>
        {bin || '—'}
      </AppText>
    </View>
  </Card>
);

const styles = StyleSheet.create({
  card: {gap: 14},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  stepper: {flexDirection: 'row', alignItems: 'center', gap: 12},
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.greenTint06,
  },
  stepOff: {opacity: 0.4},
  mono: {fontFamily: fontFamily.mono, letterSpacing: 1},
});
