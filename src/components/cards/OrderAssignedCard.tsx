import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Card} from './Card';
import {InfoTile} from './InfoTile';
import {AppText} from '../common/AppText';
import {palette, fontFamily} from '../../theme';
import type {HsdOrder} from '../../types';

export const OrderAssignedCard: React.FC<{order: HsdOrder}> = ({order}) => (
  <Card elevated padding={20} style={styles.card}>
    <View style={styles.topRow}>
      <View>
        <AppText size={24} weight="800" color={palette.green700} style={styles.mono}>
          {order.id}
        </AppText>
        <AppText size={13} color={palette.inkSecondary} style={styles.assigned}>
          Assigned {order.assignedAt} · Priority {order.priority}
        </AppText>
      </View>
      <View style={styles.unitsBox}>
        <AppText size={30} weight="800">
          {order.units}
        </AppText>
        <AppText size={11} weight="600" color={palette.inkSecondary}>
          UNITS · {order.lines} LINES
        </AppText>
      </View>
    </View>
    <View style={styles.tiles}>
      <InfoTile label="ZONE" value={order.zone} />
      <InfoTile label="SLA" value={order.slaLabel} valueColor={palette.warning} />
    </View>
    <AppText size={13} color={palette.inkSecondary}>
      Recommended bag:{' '}
      <AppText size={13} weight="700" color={palette.accent}>
        {order.recommendedBag}
      </AppText>
    </AppText>
  </Card>
);

const styles = StyleSheet.create({
  card: {gap: 16},
  topRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  mono: {fontFamily: fontFamily.mono},
  assigned: {marginTop: 4},
  unitsBox: {alignItems: 'flex-end'},
  tiles: {flexDirection: 'row', gap: 10},
});
