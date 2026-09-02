import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Screen, AppText} from '../../components/common';
import {SuccessHeader} from '../../components/headers';
import {PrimaryButton, SecondaryButton} from '../../components/buttons';
import {ScannerBand, ScannerViewport} from '../../components/scanner';
import {useScanner} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {selectModeLabel} from '../../store/selectors';
import {palette} from '../../theme';

export const RackScanScreen: React.FC = () => {
  const order = useAppSelector(s => s.pick.order);
  const modeLabel = useAppSelector(selectModeLabel);
  const {scanning, pull, openManual} = useScanner('rack');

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
            📍 {order.rack.code} ({order.rack.rider})
          </AppText>
        </View>

        <ScannerBand rightText={`MODE · ${modeLabel}`} />

        <ScannerViewport
          scanning={scanning}
          onPress={pull}
          scanningLabel="SCANNING RACK QR…"
          idleLabel="Align rack QR · tap to scan"
          testID="rack-viewport"
        />
      </View>

      <View style={styles.footer}>
        <PrimaryButton label="◉ SCAN RACK QR" onPress={pull} testID="rack-scan-cta" />
        <SecondaryButton
          label="⌨ ENTER RACK CODE MANUALLY"
          onPress={openManual}
          testID="rack-manual"
        />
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
});
