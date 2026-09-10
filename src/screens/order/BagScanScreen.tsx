import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton, SecondaryButton} from '../../components/buttons';
import {ScannerBand, ScannerViewport} from '../../components/scanner';
import {useScanner} from '../../hooks';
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
  const {scanning, pull, openManual, toggleTorch, torchOn, onCodeScanned, codeScannerActive} =
    useScanner('bag');

  return (
    <Screen>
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
      <View style={styles.body}>
        <View style={styles.titleBlock}>
          <AppText size={22} weight="800">
            Step 1 · Scan the bag
          </AppText>
          <AppText size={13} color={palette.inkSecondary} style={styles.sub}>
            {config.USE_DUMMY_QR
              ? `Dummy QR · ${SEED.bagCode} (any scan maps to this)`
              : 'Grab a 25L Medium bag and scan its QR'}
          </AppText>
        </View>

        <ScannerBand rightText={`MODE · ${modeLabel}`} />

        <ScannerViewport
          scanning={scanning}
          onPress={pull}
          scanningLabel="SCANNING BAG QR…"
          idleLabel="Point at bag QR · tap to scan"
          onCodeScanned={onCodeScanned}
          codeScannerActive={codeScannerActive}
          torchOn={torchOn}
          testID="bag-viewport"
        />
      </View>

      <View style={styles.footer}>
        <PrimaryButton
          label="◉ PULL TRIGGER — SCAN BAG"
          size="lg"
          onPress={pull}
          testID="bag-scan-cta"
        />
        <View style={styles.row}>
          <SecondaryButton label="🔦 LIGHT" onPress={toggleTorch} active={torchOn} style={styles.flex} />
          <SecondaryButton
            label="⌨ MANUAL"
            onPress={openManual}
            style={styles.flex}
            testID="bag-manual"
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
