import React from 'react';
import {DimensionValue, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton, DangerButton, IconTextButton} from '../../components/buttons';
import {ScannerBand, ScannerViewport} from '../../components/scanner';
import {ProductCard, QtyBinCard} from '../../components/cards';
import {useScanner} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {
  selectCurrentItem,
  selectRemainingLabel,
  selectProgressPercent,
  selectProgressLabel,
  selectItemPositionLabel,
  selectQtyLabel,
  selectModeLabel,
} from '../../store/selectors';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const ActivePickScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const item = useAppSelector(selectCurrentItem);
  const orderId = useAppSelector(s => s.pick.order.id);
  const remainingLabel = useAppSelector(selectRemainingLabel);
  const progressPercent = useAppSelector(selectProgressPercent);
  const progressLabel = useAppSelector(selectProgressLabel);
  const positionLabel = useAppSelector(selectItemPositionLabel);
  const qtyLabel = useAppSelector(selectQtyLabel);
  const modeLabel = useAppSelector(selectModeLabel);
  const {scanning, pull, notFound} = useScanner('pick');

  return (
    <Screen>
      <SubHeader
        onBack={() => navigation.goBack()}
        orderId={orderId}
        meta={remainingLabel}
        right={<IconTextButton glyph="⋯" onPress={() => {}} color={palette.ink} glyphSize={20} />}
      />

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, {width: progressPercent as DimensionValue}]} />
      </View>

      <ScannerBand rightText={`${progressLabel} · MODE ${modeLabel}`} style={styles.band} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}>
        <ScannerViewport
          scanning={scanning}
          onPress={pull}
          scanningLabel="SCANNING ITEM…"
          idleLabel="Point at item barcode · tap to scan"
          size="sm"
          testID="pick-viewport"
        />

        <View style={styles.positionRow}>
          <AppText size={12} weight="700" color={palette.inkSecondary}>
            CRATE {item?.crate}
          </AppText>
          <AppText size={12} weight="700" color={palette.inkSecondary}>
            ITEM {positionLabel}
          </AppText>
        </View>

        {item ? <ProductCard item={item} /> : null}
        <QtyBinCard qtyLabel={qtyLabel} bin={item?.bin ?? ''} />
      </ScrollView>

      <View style={styles.footer}>
        <DangerButton
          label="✕ NOT FOUND"
          size="md"
          onPress={notFound}
          style={styles.notFound}
          testID="pick-not-found"
        />
        <PrimaryButton
          label={`◉ SCAN ITEM ${qtyLabel}`}
          onPress={pull}
          style={styles.scanCta}
          testID="pick-scan-cta"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  progressTrack: {height: 6, backgroundColor: palette.border},
  progressFill: {height: 6, backgroundColor: palette.accent},
  band: {marginHorizontal: 20, marginTop: 12},
  scroll: {flex: 1},
  body: {padding: 20, paddingTop: 14, gap: 12},
  positionRow: {flexDirection: 'row', justifyContent: 'space-between'},
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
  notFound: {flexBasis: '40%'},
  scanCta: {flex: 1},
});
