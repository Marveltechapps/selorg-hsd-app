import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SuccessHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {ScannerActions, ScannerBand, ScannerViewport} from '../../components/scanner';
import {useScanner} from '../../hooks';
import {useLockHardwareBack} from '../../hooks/useLockHardwareBack';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppSelector} from '../../store/hooks';
import {selectModeLabel} from '../../store/selectors';
import {config} from '../../config/config';
import {palette} from '../../theme';

function dummyRackLabel(orderId: string): string {
  let hash = 0;
  const id = String(orderId || 'ORD');
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return `Rack-D1-Slot${(hash % 48) + 1} (Ravi Kumar)`;
}

export const RackScanScreen: React.FC = () => {
  const order = useAppSelector(s => s.pick.order);
  const modeLabel = useAppSelector(selectModeLabel);
  const {
    scanning,
    processing,
    pull,
    openManual,
    torchOn,
    torchAvailable,
    cameraStatus,
    onCameraState,
    onCodeScanned,
    toggleTorch,
    codeScannerActive,
  } = useScanner('rack');
  const {isLandscape, isCompactHeight, contentStyle} = useResponsiveLayout();
  useLockHardwareBack();
  useRequireActiveOrder('RackScan');

  const titleBlock = (
    <View style={styles.titleBlock}>
      <AppText size={isCompactHeight || isLandscape ? 18 : 22} weight="800">
        Handover to packing
      </AppText>
      <AppText size={13} color={palette.inkSecondary} style={styles.sub}>
        {config.USE_DUMMY_QR
          ? `Dummy QR · ${
              order.rack.code
                ? `${order.rack.code} (${order.rack.rider || 'Ravi Kumar'})`
                : dummyRackLabel(order.id)
            }`
          : `Scan the packing station · ${order.rack.code || order.bag.code || order.id}`}
      </AppText>
    </View>
  );

  const controls = (
    <View style={styles.controls}>
      <PrimaryButton label="◉ SCAN PACKING STATION" onPress={pull} testID="rack-scan-cta" />
      <ScannerActions
        torchOn={torchOn}
        torchAvailable={torchAvailable}
        cameraStatus={cameraStatus}
        onToggleTorch={toggleTorch}
        onManual={openManual}
        manualDisabled={processing}
        testIDPrefix="rack"
      />
    </View>
  );

  return (
    <Screen constrain={false}>
      <SuccessHeader
        compact
        title="✅ READY TO HAND OVER"
        subtitle={`📦 ${order.id} · ${order.bag.code || 'container linked'}`}
      />
      {isLandscape ? (
        <View style={[styles.landscape, contentStyle]}>
          <View style={styles.landscapeViewport}>
            <ScannerBand rightText={`MODE · ${modeLabel}`} />
            <ScannerViewport
              scanning={scanning}
              onPress={pull}
              scanningLabel="SCANNING RACK QR…"
              idleLabel="Align rack QR · tap to scan"
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="rack-viewport"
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
              scanningLabel="SCANNING RACK QR…"
              idleLabel="Align rack QR · tap to scan"
              onCodeScanned={onCodeScanned}
              onCameraState={onCameraState}
              codeScannerActive={codeScannerActive}
              torchOn={torchOn}
              testID="rack-viewport"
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
