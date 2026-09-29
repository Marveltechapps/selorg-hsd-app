import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {ScannerActions, ScannerBand, ScannerViewport} from '../../components/scanner';
import {useScanner} from '../../hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppSelector} from '../../store/hooks';
import {selectModeLabel} from '../../store/selectors';
import {config} from '../../config/config';
import {SEED} from '../../constants/config';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const BagScanScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const modeLabel = useAppSelector(selectModeLabel);
  const {
    scanning,
    processing,
    pull,
    openManual,
    toggleTorch,
    torchOn,
    torchAvailable,
    cameraStatus,
    onCameraState,
    onCodeScanned,
    codeScannerActive,
  } = useScanner('bag');
  const {isLandscape, isCompactHeight, contentStyle} = useResponsiveLayout();
  useRequireActiveOrder('BagScan');

  const pickComplete = useAppSelector(s => s.pick.pickComplete);
  const titleBlock = (
    <View style={styles.titleBlock}>
      <AppText size={isCompactHeight || isLandscape ? 18 : 22} weight="800">
        {pickComplete ? 'Assign container' : 'Scan the bag'}
      </AppText>
      <AppText size={13} color={palette.inkSecondary} style={styles.sub}>
        {config.USE_DUMMY_QR
          ? `Dummy QR · ${SEED.bagCode} (any scan maps to this)`
          : pickComplete
            ? 'Scan the tote or bag that will carry this order to packing'
            : 'Scan the bag QR to link it to this order'}
      </AppText>
    </View>
  );

  const controls = (
    <View style={styles.controls}>
      <PrimaryButton
        label={pickComplete ? '◉ SCAN CONTAINER' : '◉ PULL TRIGGER — SCAN BAG'}
        size="lg"
        onPress={pull}
        testID="bag-scan-cta"
      />
      <ScannerActions
        torchOn={torchOn}
        torchAvailable={torchAvailable}
        cameraStatus={cameraStatus}
        onToggleTorch={toggleTorch}
        onManual={openManual}
        manualDisabled={processing}
        testIDPrefix="bag"
      />
    </View>
  );

  return (
    <Screen constrain={false}>
      <SubHeader
        onBack={() => navigation.goBack()}
        orderId={order.id}
        meta={`${order.units} units`}
        right={
          <AppText size={12} color={palette.inkSecondary}>
            📦 Zone A
          </AppText>
        }
      />
      {isLandscape ? (
        <View style={[styles.landscape, contentStyle]}>
          <View style={styles.landscapeViewport}>
            <ScannerBand rightText={`MODE · ${modeLabel}`} />
            <ScannerViewport
              scanning={scanning}
              onPress={pull}
              scanningLabel={pickComplete ? 'SCANNING CONTAINER…' : 'SCANNING BAG QR…'}
              idleLabel={pickComplete ? 'Point at container barcode · tap to scan' : 'Point at bag QR · tap to scan'}
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="bag-viewport"
            />
          </View>
          <View style={styles.landscapeSide}>
            {titleBlock}
            {controls}
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.body, contentStyle]}>
            {titleBlock}
            <ScannerBand rightText={`MODE · ${modeLabel}`} />
            <ScannerViewport
              scanning={scanning}
              onPress={pull}
              scanningLabel={pickComplete ? 'SCANNING CONTAINER…' : 'SCANNING BAG QR…'}
              idleLabel={pickComplete ? 'Point at container barcode · tap to scan' : 'Point at bag QR · tap to scan'}
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="bag-viewport"
            />
          </View>
          <StickyFooter>
            <View style={contentStyle}>{controls}</View>
          </StickyFooter>
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14, width: '100%'},
  titleBlock: {alignItems: 'center'},
  sub: {marginTop: 2, textAlign: 'center'},
  controls: {gap: 10},
  landscape: {
    flex: 1,
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    width: '100%',
  },
  landscapeViewport: {flex: 1.2, gap: 10, minWidth: 0},
  landscapeSide: {flex: 1, justifyContent: 'center', gap: 14, minWidth: 0},
});
