import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Card} from './Card';
import {AppText} from '../common/AppText';
import {HatchThumbnail} from '../scanner/HatchThumbnail';
import {palette} from '../../theme';
import type {PickItem} from '../../types';

const Cell: React.FC<{value: string; label: string; bordered?: boolean}> = ({
  value,
  label,
  bordered,
}) => (
  <View style={[styles.cell, bordered && styles.cellBordered]}>
    <AppText size={15} weight="800">
      {value}
    </AppText>
    <AppText size={10} color={palette.inkSecondary}>
      {label}
    </AppText>
  </View>
);

export const ProductCard: React.FC<{item: PickItem}> = ({item}) => (
  <Card elevated style={styles.card}>
    <View style={styles.head}>
      <HatchThumbnail size={76} rounded={14} />
      <AppText size={22} weight="800" style={styles.name}>
        {item.name}
      </AppText>
    </View>
    <View style={styles.stats}>
      <Cell value={item.gram} label="GRAMMAGE" />
      <Cell value={item.mrp} label="MRP" bordered />
      <Cell value={item.expiry} label="EXPIRY" bordered />
    </View>
  </Card>
);

const styles = StyleSheet.create({
  card: {},
  head: {flexDirection: 'row', alignItems: 'center', gap: 14},
  name: {flex: 1, lineHeight: 26},
  stats: {
    flexDirection: 'row',
    borderTopWidth: 2,
    borderTopColor: palette.border,
    marginTop: 14,
    paddingTop: 14,
  },
  cell: {flex: 1, alignItems: 'center'},
  cellBordered: {borderLeftWidth: 2, borderLeftColor: palette.border},
});
