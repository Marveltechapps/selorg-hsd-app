import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Screen, AppText} from '../../components/common';
import {SuccessHeader} from '../../components/headers';
import {PrimaryButton, SecondaryButton} from '../../components/buttons';
import {ScannerBand, ScannerViewport} from '../../components/scanner';
import {useScanner} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {selectModeLabel} from '../../store/selectors';
import {config} from '../../config/config';
import {palette} from '../../theme';

/** Same formula as scanRunner dummy rack — unique slot per order. */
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
  const {scanning, pull, openManual, torchOn, onCodeScanned, toggleTorch, codeScannerActive} =
    useScanner('rack');

  return (
    <Screen>
      <SuccessHeader
        compact
        title="✅ PHOTO VERIFIED"
        subtitle={`📦 ${order.id} · ${order.bag.code}`}
      />
      <View style={styles.body}>
        <View style={styles.titleBlock}>
          <AppText size={22} weight="800">
            Step 3 · Scan delivery rack
          </AppText>
          <AppText size={13} color={palette.inkSecondary} style={styles.sub}>
            {config.USE_DUMMY_QR
              ? `Dummy QR · ${dummyRackLabel(order.id)}`
              : `📍 ${order.rack.code || 'Assign rack'} (${order.rack.rider || 'rider'})`}
          </AppText>
        </View>

        <ScannerBand rightText={`MODE · ${modeLabel}`} />

        <ScannerViewport
          scanning={scanning}
          onPress={pull}
          scanningLabel="SCANNING RACK QR…"
          idleLabel="Align rack QR · tap to scan"
          onCodeScanned={onCodeScanned}
          codeScannerActive={codeScannerActive}
          torchOn={torchOn}
          testID="rack-viewport"
        />
      </View>

      <View style={styles.footer}>
        <PrimaryButton label="◉ SCAN RACK QR" onPress={pull} testID="rack-scan-cta" />
        <View style={styles.row}>
          <SecondaryButton label="🔦 LIGHT" onPress={toggleTorch} active={torchOn} style={styles.flex} />
          <SecondaryButton
            label="⌨ MANUAL"
            onPress={openManual}
            style={styles.flex}
            testID="rack-manual"
          />
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14},
  titleBlock: {alignItems: 'center'},
  sub: {marginTop: 2},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
    gap: 10,
  },
  row: {flexDirection: 'row', gap: 10},
  flex: {flex: 1},
});
