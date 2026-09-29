import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';
import {formatClock} from '../../utils/dateUtils';
import type {CompletedOrder} from '../../types';

function formatDuration(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) {
    return '—';
  }
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

function formatDay(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  const d = new Date(iso);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
    .toString()
    .padStart(2, '0')} ${formatClock(d)}`;
}

export const CompletedOrderRow: React.FC<{order: CompletedOrder}> = ({order}) => (
  <View style={styles.row} testID={`completed-${order.id}`}>
    <View style={styles.head}>
      <AppText size={14} weight="800" color={palette.ink}>
        {order.id}
      </AppText>
      <AppText size={11} weight="800" color={palette.accent}>
        COMPLETED
      </AppText>
    </View>
    <AppText size={12} color={palette.inkSecondary}>
      {`Completed ${formatDay(order.completedAt)} · Pick time ${formatDuration(order.pickTimeSeconds ?? null)}`}
    </AppText>
    <AppText size={12} color={palette.inkSecondary}>
      {`${order.units} units · ${order.lines} lines`}
    </AppText>
    <AppText size={12} color={palette.inkSecondary}>
      {`Rack ${order.rackCode || '—'}${order.rider ? ` · Rider ${order.rider}` : ''}`}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  row: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 4,
  },
  head: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
});
