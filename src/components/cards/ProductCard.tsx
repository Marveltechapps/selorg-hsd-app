import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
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
      {item.imageUrl ? (
        <Image source={{uri: item.imageUrl}} style={styles.photo} resizeMode="cover" />
      ) : (
        <HatchThumbnail size={76} rounded={14} />
      )}
      <View style={styles.nameBlock}>
        <AppText size={22} weight="800" style={styles.name}>
          {item.name}
        </AppText>
        <AppText size={12} weight="700" color={palette.inkSecondary}>
          {item.barcode ? `BARCODE ${item.barcode}` : item.sku ? `SKU ${item.sku}` : 'Scan the product barcode'}
        </AppText>
      </View>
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
  photo: {width: 76, height: 76, borderRadius: 14, backgroundColor: palette.hatchLight},
  nameBlock: {flex: 1, gap: 4},
  name: {lineHeight: 26},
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
