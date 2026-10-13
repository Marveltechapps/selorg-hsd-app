import React, {useState} from 'react';
import {DimensionValue, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton, DangerButton, IconTextButton, SecondaryButton} from '../../components/buttons';
import {ScannerActions, ScannerBand, ScannerViewport} from '../../components/scanner';
import {ProductCard, QtyBinCard} from '../../components/cards';
import {ReportIssueSheet} from '../../components/modals';
import {BottomSheet} from '../../components/modals/BottomSheet';
import {useScanner} from '../../hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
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
  const scannedCount = useAppSelector(s => s.pick.scannedCount);
  const remainingLabel = useAppSelector(selectRemainingLabel);
  const progressPercent = useAppSelector(selectProgressPercent);
  const progressLabel = useAppSelector(selectProgressLabel);
  const positionLabel = useAppSelector(selectItemPositionLabel);
  const qtyLabel = useAppSelector(selectQtyLabel);
  const modeLabel = useAppSelector(selectModeLabel);
  const {
    scanning,
    processing,
    feedback,
    pull,
    notFound,
    undoUnit,
    onCodeScanned,
    onCameraState,
    torchOn,
    torchAvailable,
    cameraStatus,
    toggleTorch,
    openManual,
    codeScannerActive,
  } = useScanner('pick');
  const {isLandscape, isNarrow, contentStyle} = useResponsiveLayout();
  const [menuOpen, setMenuOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [notFoundPending, setNotFoundPending] = useState(false);
  useRequireActiveOrder('ActivePick');

  const onNotFound = async () => {
    if (notFoundPending || processing || feedback) {
      return;
    }
    setNotFoundPending(true);
    try {
      await notFound();
    } finally {
      setNotFoundPending(false);
    }
  };

  // `scanning` only means the decoder is armed (always on in auto mode), not busy.
  const busy = notFoundPending || processing || !!feedback;

  const qtyCard = (
    <QtyBinCard
      qtyLabel={qtyLabel}
      bin={item?.bin ?? ''}
      onDecrement={undoUnit}
      canDecrement={!busy && scannedCount > 0}
    />
  );

  const footerActions = (
    <View style={styles.footer}>
      <ScannerActions
        torchOn={torchOn}
        torchAvailable={torchAvailable}
        cameraStatus={cameraStatus}
        onToggleTorch={toggleTorch}
        onManual={openManual}
        manualDisabled={busy}
        testIDPrefix="pick"
      />
      <View style={[styles.footerRow, isNarrow && !isLandscape && styles.footerStack]}>
        <DangerButton
          label={notFoundPending ? 'MARKING…' : 'ITEM NOT FOUND'}
          size="md"
          onPress={onNotFound}
          disabled={busy}
          style={isNarrow && !isLandscape ? styles.full : styles.notFound}
          testID="pick-not-found"
        />
        <PrimaryButton
          label={`◉ SCAN BARCODE ${qtyLabel}`}
          onPress={pull}
          disabled={busy}
          style={styles.scanCta}
          testID="pick-scan-cta"
        />
      </View>
    </View>
  );

  return (
    <Screen constrain={false}>
      <SubHeader
        onBack={() => navigation.goBack()}
        orderId={orderId}
        meta={remainingLabel}
        right={
          <IconTextButton
            glyph="⋯"
            onPress={() => setMenuOpen(true)}
            color={palette.ink}
            glyphSize={20}
            testID="pick-menu"
          />
        }
      />

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, {width: progressPercent as DimensionValue}]} />
      </View>

      {isLandscape ? (
        <View style={[styles.landscape, contentStyle]}>
          <View style={styles.landscapeViewport}>
            <ScannerBand rightText={`${progressLabel} · MODE ${modeLabel}`} />
            <ScannerViewport
              scanning={scanning}
              onPress={pull}
              scanningLabel="SCANNING ITEM…"
              idleLabel="Point at item barcode · tap to scan"
              size="lg"
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="pick-viewport"
            />
          </View>
          <ScrollView
            style={styles.landscapeSide}
            contentContainerStyle={styles.landscapeSideContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.positionRow}>
              <AppText size={12} weight="700" color={palette.inkSecondary}>
                CRATE {item?.crate}
              </AppText>
              <AppText size={12} weight="700" color={palette.inkSecondary}>
                ITEM {positionLabel}
              </AppText>
            </View>
            {item ? <ProductCard item={item} /> : null}
            <View style={styles.location} testID="pick-location">
              <AppText size={12} weight="800" color={palette.inkSecondary}>
                LOCATION
              </AppText>
              <AppText size={28} weight="800" color={palette.primaryText}>
                {item?.bin || '—'}
              </AppText>
              <AppText size={16} weight="800">
                {`PICK ${item?.qty ?? 0} UNIT${(item?.qty ?? 0) === 1 ? '' : 'S'}`}
              </AppText>
            </View>
            {qtyCard}
            {footerActions}
          </ScrollView>
        </View>
      ) : (
        <>
          <ScannerBand
            rightText={`${progressLabel} · MODE ${modeLabel}`}
            style={[styles.band, contentStyle]}
          />
          <View style={[styles.viewportWrap, contentStyle]}>
            <ScannerViewport
              scanning={scanning}
              onPress={pull}
              scanningLabel="SCANNING ITEM…"
              idleLabel="Point at item barcode · tap to scan"
              size="sm"
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="pick-viewport"
            />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.body, contentStyle]}
            showsVerticalScrollIndicator={false}>
            <View style={styles.positionRow}>
              <AppText size={12} weight="700" color={palette.inkSecondary}>
                CRATE {item?.crate}
              </AppText>
              <AppText size={12} weight="700" color={palette.inkSecondary}>
                ITEM {positionLabel}
              </AppText>
            </View>
            {item ? <ProductCard item={item} /> : null}
            <View style={styles.location} testID="pick-location">
              <AppText size={12} weight="800" color={palette.inkSecondary}>
                LOCATION
              </AppText>
              <AppText size={28} weight="800" color={palette.primaryText}>
                {item?.bin || '—'}
              </AppText>
              <AppText size={16} weight="800">
                {`PICK ${item?.qty ?? 0} UNIT${(item?.qty ?? 0) === 1 ? '' : 'S'}`}
              </AppText>
            </View>
            {qtyCard}
          </ScrollView>
          <StickyFooter>
            <View style={contentStyle}>{footerActions}</View>
          </StickyFooter>
        </>
      )}

      <BottomSheet visible={menuOpen} onDismiss={() => setMenuOpen(false)}>
        <AppText size={18} weight="800" style={styles.menuTitle}>
          Pick actions
        </AppText>
        <View style={styles.menuActions}>
          <SecondaryButton
            label="⚠ REPORT PICK ISSUE"
            onPress={() => {
              setMenuOpen(false);
              setIssueOpen(true);
            }}
            testID="pick-report-issue"
          />
        </View>
      </BottomSheet>
      <ReportIssueSheet visible={issueOpen} onDismiss={() => setIssueOpen(false)} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  progressTrack: {height: 6, backgroundColor: palette.border},
  progressFill: {height: 6, backgroundColor: palette.accent},
  band: {marginHorizontal: 20, marginTop: 12, alignSelf: 'stretch'},
  viewportWrap: {paddingHorizontal: 20, paddingTop: 14, width: '100%'},
  scroll: {flex: 1},
  body: {padding: 20, paddingTop: 12, gap: 12},
  positionRow: {flexDirection: 'row', justifyContent: 'space-between', gap: 8},
  footer: {gap: 10},
  footerRow: {flexDirection: 'row', gap: 10},
  footerStack: {flexDirection: 'column'},
  notFound: {flexBasis: '40%'},
  scanCta: {flex: 1},
  full: {alignSelf: 'stretch'},
  location: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: palette.greenTint06,
    gap: 4,
  },
  menuTitle: {marginBottom: 12},
  menuActions: {gap: 10},
  landscape: {flex: 1, flexDirection: 'row', padding: 12, gap: 12, width: '100%'},
  landscapeViewport: {flex: 1, gap: 10, minWidth: 0},
  landscapeSide: {flex: 1, minWidth: 0},
  landscapeSideContent: {gap: 12, paddingBottom: 8},
});
